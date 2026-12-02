"use client";

/**
 * A live video lesson with Gemini Live, straight from the browser.
 * The server only hands out a short-lived, single-use token, so the API key never reaches the learner.
 * Mic audio is captured at the device's own rate, resampled here to 16 kHz 16-bit PCM and streamed the whole time
 * (also while the teacher talks, so the learner can interrupt). The teacher's voice comes back as 24 kHz PCM,
 * and the camera is sent as one small JPEG frame per second so the teacher can see what you show.
 */

export type LiveState = "connecting" | "listening" | "speaking" | "ended" | "error";

type Handlers = {
  onState: (s: LiveState, detail?: string) => void;
  onCaption: (who: "teacher" | "you", text: string) => void;
  onLevel?: (v: number) => void;
};

const WS_URL = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained";

function b64FromBytes(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function bytesFromB64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export class LiveLesson {
  private ws: WebSocket | null = null;
  private mic: MediaStream | null = null;
  private micCtx: AudioContext | null = null;
  private proc: ScriptProcessorNode | null = null;
  private outCtx: AudioContext | null = null;
  private playAt = 0;
  private sources: AudioBufferSourceNode[] = [];
  private screenTimer = 0;
  private ready = false;
  private closed = false;
  private _muted = false;
  private pending: number[] = [];
  private resumeOnTap = () => { void this.micCtx?.resume().catch(() => {}); void this.outCtx?.resume().catch(() => {}); };

  get muted() { return this._muted; }
  set muted(m: boolean) {
    if (m && !this._muted) { this.pending = []; this.send({ realtimeInput: { audioStreamEnd: true } }); }
    this._muted = m;
  }

  constructor(private h: Handlers) {}

  async start(body: Record<string, unknown>, mic: MediaStream) {
    this.h.onState("connecting");
    const r = await fetch("/api/live-token", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Teacher can't join right now.");

    this.mic = mic;
    this.outCtx = new AudioContext({ sampleRate: 24000 });
    // Audio contexts made after an await can start "suspended" (Safari / iPhone especially): nothing is heard and nothing is sent.
    void this.outCtx.resume().catch(() => {});
    document.addEventListener("pointerdown", this.resumeOnTap);
    document.addEventListener("keydown", this.resumeOnTap);

    const ws = new WebSocket(`${WS_URL}?access_token=${encodeURIComponent(j.token)}`);
    this.ws = ws;
    ws.onopen = () => {
      ws.send(JSON.stringify({
        setup: {
          model: `models/${j.model}`,
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Aoede" } } },
          },
          // Turn-taking: catch a soft voice quickly, but wait ~1.4 s of silence before deciding a slow speaker is done.
          // When the learner starts talking, the teacher stops (barge-in).
          realtimeInputConfig: {
            automaticActivityDetection: {
              disabled: false,
              startOfSpeechSensitivity: "START_SENSITIVITY_HIGH",
              endOfSpeechSensitivity: "END_SENSITIVITY_LOW",
              prefixPaddingMs: 300,
              silenceDurationMs: 1400,
            },
            activityHandling: "START_OF_ACTIVITY_INTERRUPTS",
          },
          systemInstruction: { parts: [{ text: j.system }] },
          outputAudioTranscription: {},
          inputAudioTranscription: {},
        },
      }));
    };
    ws.onmessage = async (ev) => {
      const text = typeof ev.data === "string" ? ev.data : await (ev.data as Blob).text();
      let m: Record<string, unknown>;
      try { m = JSON.parse(text); } catch { return; }
      if (m.setupComplete) {
        this.ready = true;
        this.startMic();
        this.h.onState("listening");
        this.sendText("The class is starting now. Greet me in one or two short sentences, tell me today's topic, ask me one simple first question, and then stop and wait for my answer.");
        return;
      }
      const sc = m.serverContent as {
        modelTurn?: { parts?: { inlineData?: { data: string } }[] };
        interrupted?: boolean; turnComplete?: boolean;
        outputTranscription?: { text?: string }; inputTranscription?: { text?: string };
      } | undefined;
      if (!sc) return;
      if (sc.interrupted) this.stopPlayback();
      for (const p of sc.modelTurn?.parts ?? []) if (p.inlineData?.data) this.play(p.inlineData.data);
      if (sc.outputTranscription?.text) this.h.onCaption("teacher", sc.outputTranscription.text);
      if (sc.inputTranscription?.text) this.h.onCaption("you", sc.inputTranscription.text);
    };
    ws.onerror = () => { if (!this.closed) this.h.onState("error", "Connection problem. Please try again."); };
    ws.onclose = (ev) => {
      if (this.closed) return;
      this.h.onState(this.ready ? "ended" : "error", this.ready ? undefined : (ev.reason || "Astra couldn't connect."));
      this.stop();
    };
  }

  private send(obj: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(obj));
  }

  sendText(text: string) {
    this.send({ realtimeInput: { text } });
  }

  private startMic() {
    if (!this.mic) return;
    // Use the device's native rate: forcing 16 kHz here throws in Firefox and is ignored by some Safari builds,
    // which left the teacher hearing nothing at all. We resample to 16 kHz ourselves below.
    let ctx: AudioContext;
    try { ctx = new AudioContext(); } catch { this.h.onState("error", "Microphone could not start."); return; }
    this.micCtx = ctx;
    void ctx.resume().catch(() => {});
    const src = ctx.createMediaStreamSource(this.mic);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    this.proc = proc;
    const ratio = ctx.sampleRate / 16000;
    const CHUNK = 1600; // 100 ms of 16 kHz audio per message
    let carry = 0; // fractional read position carried between callbacks
    proc.onaudioprocess = (e) => {
      const f = e.inputBuffer.getChannelData(0);
      if (this.h.onLevel) { let m = 0; for (let i = 0; i < f.length; i += 16) m = Math.max(m, Math.abs(f[i])); this.h.onLevel(this._muted ? 0 : m); }
      if (!this.ready || this._muted) return;
      // Downsample by averaging each window of input samples into one 16 kHz sample.
      let pos = carry;
      while (pos + ratio <= f.length) {
        const a = Math.floor(pos), b = Math.max(a + 1, Math.floor(pos + ratio));
        let sum = 0; for (let i = a; i < b; i++) sum += f[i];
        this.pending.push(sum / (b - a));
        pos += ratio;
      }
      carry = pos - f.length;
      while (this.pending.length >= CHUNK) this.sendPcm(this.pending.splice(0, CHUNK));
    };
    src.connect(proc);
    // A ScriptProcessor only runs while connected to an output; route it through a silent gain so nothing is heard.
    const sink = ctx.createGain();
    sink.gain.value = 0;
    proc.connect(sink);
    sink.connect(ctx.destination);
  }

  private sendPcm(samples: number[]) {
    const pcm = new Int16Array(samples.length);
    for (let i = 0; i < samples.length; i++) pcm[i] = Math.max(-1, Math.min(1, samples[i])) * 0x7fff;
    this.send({ realtimeInput: { audio: { data: b64FromBytes(new Uint8Array(pcm.buffer)), mimeType: "audio/pcm;rate=16000" } } });
  }

  private play(b64: string) {
    const ctx = this.outCtx;
    if (!ctx) return;
    const bytes = bytesFromB64(b64);
    const pcm = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
    const buf = ctx.createBuffer(1, pcm.length, 24000);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 0x8000;
    const node = ctx.createBufferSource();
    node.buffer = buf;
    node.connect(ctx.destination);
    const at = Math.max(ctx.currentTime + 0.02, this.playAt);
    node.start(at);
    this.playAt = at + buf.duration;
    this.sources.push(node);
    this.h.onState("speaking");
    this.h.onLevel?.(-1);
    node.onended = () => {
      this.sources = this.sources.filter((s) => s !== node);
      if (this.sources.length === 0 && !this.closed) this.h.onState("listening");
    };
  }

  private stopPlayback() {
    this.sources.forEach((s) => { try { s.stop(); } catch { /* ignore */ } });
    this.sources = [];
    this.playAt = 0;
    if (!this.closed) this.h.onState("listening");
  }

  /** Send the camera picture to the teacher, one small frame per second. */
  watchCamera(video: HTMLVideoElement) {
    const canvas = document.createElement("canvas");
    window.clearInterval(this.screenTimer);
    this.screenTimer = window.setInterval(() => {
      if (!this.ready || !video.videoWidth || video.dataset.off === "1") return;
      const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.55).split(",")[1];
      this.send({ realtimeInput: { video: { data, mimeType: "image/jpeg" } } });
    }, 1000);
  }

  stopScreen() {
    window.clearInterval(this.screenTimer);
  }

  stop() {
    this.closed = true;
    document.removeEventListener("pointerdown", this.resumeOnTap);
    document.removeEventListener("keydown", this.resumeOnTap);
    this.stopScreen();
    this.stopPlayback();
    try { this.proc?.disconnect(); } catch { /* ignore */ }
    this.mic?.getTracks().forEach((t) => t.stop());
    void this.micCtx?.close().catch(() => {});
    void this.outCtx?.close().catch(() => {});
    try { this.ws?.close(); } catch { /* ignore */ }
    this.ws = null;
  }
}
