"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LEVELS, type LevelId } from "@/lib/levels";
import { LiveLesson, type LiveState } from "@/lib/live";

/* ---------- saved data (lives in this browser only) ---------- */

type Word = { en: string; bn: string; say?: string; example?: string };
type Entry = { id: string; date: string; topic: string; title: string; summary_bn: string; words: Word[]; tips: string[]; band?: string; next?: string; minutes: number };
type Learner = { id: string; name: string; level: LevelId; avatar: string; entries: Entry[] };
type Store = { learners: Learner[] };

const KEY = "my-english-master-v1";
const DEFAULT: Store = {
  learners: [
    { id: "maa", name: "Maa", level: "beginner", avatar: "🌸", entries: [] },
    { id: "rupam", name: "Rupam", level: "ielts", avatar: "🚀", entries: [] },
  ],
};
function load(): Store {
  try { const s = JSON.parse(localStorage.getItem(KEY) || ""); if (Array.isArray(s?.learners)) return s; } catch { /* first visit */ }
  return DEFAULT;
}

function speak(text: string) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-IN"; u.rate = 0.8;
  const v = window.speechSynthesis.getVoices().find((x) => x.lang === "en-IN") ?? window.speechSynthesis.getVoices().find((x) => x.lang.startsWith("en"));
  if (v) u.voice = v;
  window.speechSynthesis.speak(u);
}

function memoryOf(l: Learner) {
  return l.entries.slice(0, 6).map((e) => `- ${e.date.slice(0, 10)} ${e.topic}: ${e.words.map((w) => w.en).slice(0, 15).join(", ")}`).join("\n");
}

/* ---------- page ---------- */

export default function Home() {
  const [store, setStore] = useState<Store>(DEFAULT);
  const [who, setWho] = useState<string | null>(null);
  const [tab, setTab] = useState<"lessons" | "notebook">("lessons");
  const [topic, setTopic] = useState<string>("");
  const [inCall, setInCall] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => { setStore(load()); }, []);
  const save = useCallback((s: Store) => { setStore(s); localStorage.setItem(KEY, JSON.stringify(s)); }, []);

  const learner = store.learners.find((l) => l.id === who) ?? null;
  const L = learner ? LEVELS[learner.level] : null;

  function addEntry(e: Entry) {
    if (!learner) return;
    save({ learners: store.learners.map((l) => (l.id === learner.id ? { ...l, entries: [e, ...l.entries] } : l)) });
    setTab("notebook"); setOpen(e.id);
  }

  if (inCall && learner && L) {
    const t = L.topics.find((x) => x.id === topic) ?? L.topics[0];
    return <CallRoom learner={learner} topicId={t.id} topicEn={t.en} topicBn={t.bn} onDone={(e) => { setInCall(false); if (e) addEntry(e); }} />;
  }

  return (
    <main className="em">
      <style>{css}</style>
      <div className="em-blob b1" /><div className="em-blob b2" /><div className="em-blob b3" />

      {!learner ? (
        <section className="em-wrap">
          <header className="em-hero">
            <Teacher size={150} mood="idle" />
            <p className="em-eyebrow">আপনার নিজের ইংরেজি শিক্ষক</p>
            <h1>My English <em>Master</em></h1>
            <p className="em-lead bn">ভিডিও কলে শিখুন, বাংলায় বুঝে। যা শিখবেন, সব খাতায় লেখা থাকবে।</p>
          </header>
          <h2 className="em-h2">কে শিখবে আজ?</h2>
          <div className="em-people">
            {store.learners.map((l, i) => {
              const words = l.entries.reduce((n, e) => n + e.words.length, 0);
              return (
                <button key={l.id} className="em-person" style={{ animationDelay: `${0.1 * i}s` }} onClick={() => { setWho(l.id); setTopic(LEVELS[l.level].topics[0].id); setTab("lessons"); }}>
                  <span className="em-ava">{l.avatar}</span>
                  <span className="em-pname serif">{l.name}</span>
                  <span className="em-plevel bn">{LEVELS[l.level].bnLabel}</span>
                  <span className="em-pstats"><b>{l.entries.length}</b> classes · <b>{words}</b> words</span>
                  <span className="em-go">Shuru kori →</span>
                </button>
              );
            })}
          </div>
          <footer className="em-foot bn">সম্পূর্ণ ফ্রি · আপনার শেখা শুধু এই ফোন/কম্পিউটারে থাকে</footer>
        </section>
      ) : (
        <section className="em-wrap">
          <div className="em-bar">
            <button className="em-back" onClick={() => setWho(null)}>← Back</button>
            <span className="em-chip">{learner.avatar} {learner.name} · {L!.label}</span>
          </div>

          <div className="em-call-card">
            <div>
              <p className="em-eyebrow">{L!.tagline}</p>
              <h2 className="serif">Ready for class, {learner.name}?</h2>
              <p className="bn em-sel">আজকের বিষয়: <b>{L!.topics.find((x) => x.id === topic)?.emoji} {L!.topics.find((x) => x.id === topic)?.bn}</b></p>
              <button className="em-start" onClick={() => setInCall(true)}><span className="em-dot" /> Start video class</button>
              <p className="em-small bn">ক্যামেরা আর মাইক্রোফোনের অনুমতি চাইবে, "Allow" দিন।</p>
            </div>
            <Teacher size={140} mood="talk" />
          </div>

          <div className="em-tabs">
            <button className={tab === "lessons" ? "on" : ""} onClick={() => setTab("lessons")}>📘 Lessons</button>
            <button className={tab === "notebook" ? "on" : ""} onClick={() => setTab("notebook")}>📒 <span className="bn">কী কী শিখলাম</span> ({learner.entries.length})</button>
          </div>

          {tab === "lessons" ? (
            <div className="em-topics">
              {L!.topics.map((t, i) => {
                const done = learner.entries.filter((e) => e.topic === t.en).length;
                return (
                  <button key={t.id} className={`em-topic ${topic === t.id ? "on" : ""}`} style={{ animationDelay: `${0.04 * i}s` }} onClick={() => setTopic(t.id)}>
                    <span className="em-temoji">{t.emoji}</span>
                    <span className="bn em-tbn">{t.bn}</span>
                    <span className="em-ten">{t.en}</span>
                    {done > 0 && <span className="em-done">✓ {done}</span>}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="em-notes">
              {learner.entries.length === 0 && <p className="em-empty bn">এখনো কোনো ক্লাস হয়নি। প্রথম ক্লাস শুরু করুন, শেখা সব এখানে লেখা থাকবে ✨</p>}
              {learner.entries.map((e) => (
                <article key={e.id} className={`em-note ${open === e.id ? "open" : ""}`}>
                  <button className="em-nhead" onClick={() => setOpen(open === e.id ? null : e.id)}>
                    <span><b className="bn">{e.title}</b><small>{new Date(e.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · {e.topic} · {e.minutes} min{e.band ? ` · Band ~${e.band}` : ""}</small></span>
                    <i>{open === e.id ? "−" : "+"}</i>
                  </button>
                  {open === e.id && (
                    <div className="em-nbody">
                      <p className="bn">{e.summary_bn}</p>
                      {e.words.length > 0 && (
                        <div className="em-words">
                          {e.words.map((w, k) => (
                            <div key={k} className="em-word">
                              <button aria-label={`Hear ${w.en}`} onClick={() => speak(w.en)}>🔊</button>
                              <div><b>{w.en}</b><span className="bn"> = {w.bn}</span>{w.say && <small className="bn">উচ্চারণ: {w.say}</small>}{w.example && <em>“{w.example}”</em>}</div>
                            </div>
                          ))}
                        </div>
                      )}
                      {e.tips?.length > 0 && <ul className="em-tips bn">{e.tips.map((t, k) => <li key={k}>{t}</li>)}</ul>}
                      {e.next && <p className="em-next bn">👉 পরের বার: {e.next}</p>}
                      <button className="em-del" onClick={() => { if (confirm("Ei page ta muchhe debo?")) save({ learners: store.learners.map((l) => (l.id === learner.id ? { ...l, entries: l.entries.filter((x) => x.id !== e.id) } : l)) }); }}>Delete</button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}

/* ---------- the teacher (an animated face) ---------- */

function Teacher({ size, mood, level = 0 }: { size: number; mood: "idle" | "talk" | "listen" | "think"; level?: number }) {
  const s = 1 + Math.min(0.12, level * 0.4);
  return (
    <div className={`em-teacher ${mood}`} style={{ width: size, height: size, transform: `scale(${s})` }} aria-hidden>
      <div className="em-ring" />
      <div className="em-face">
        <span className="em-eye l" /><span className="em-eye r" />
        <span className="em-cheek l" /><span className="em-cheek r" />
        <span className="em-mouth" />
        <span className="em-cap" style={{ fontSize: size * 0.32 }}>🎓</span>
      </div>
    </div>
  );
}

/* ---------- the live video class ---------- */

function CallRoom({ learner, topicId, topicEn, topicBn, onDone }: { learner: Learner; topicId: string; topicEn: string; topicBn: string; onDone: (e: Entry | null) => void }) {
  const [state, setState] = useState<LiveState>("connecting");
  const [err, setErr] = useState("");
  const [caption, setCaption] = useState<{ who: "teacher" | "you"; text: string } | null>(null);
  const [muted, setMuted] = useState(false);
  const [heard, setHeard] = useState("");
  const [camOff, setCamOff] = useState(false);
  const [lvl, setLvl] = useState(0);
  const [writing, setWriting] = useState(false);
  const [secs, setSecs] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const live = useRef<LiveLesson | null>(null);
  const cam = useRef<MediaStream | null>(null);
  const log = useRef<{ who: string; text: string }[]>([]);
  const started = useRef(Date.now());

  useEffect(() => {
    let cancelled = false;
    const lesson = new LiveLesson({
      onState: (s, d) => { setState(s); if (d) setErr(d); },
      onCaption: (who, text) => {
        const last = log.current[log.current.length - 1];
        if (last && last.who === who) last.text += text; else log.current.push({ who, text });
        const cur = log.current[log.current.length - 1];
        setCaption({ who, text: cur.text.slice(-220) });
        if (who === "you") setHeard(cur.text.trim().slice(-160));
      },
      onLevel: (v) => setLvl(v < 0 ? 0 : v),
    });
    live.current = lesson;
    (async () => {
      try {
        let stream: MediaStream;
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 }, video: { facingMode: "user", width: 640, height: 480 } }); }
        catch { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } }); }
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        cam.current = stream;
        if (video.current && stream.getVideoTracks().length) { video.current.srcObject = stream; await video.current.play().catch(() => {}); } else setCamOff(true);
        await lesson.start({ level: learner.level, topic: topicId, name: learner.name, memory: memoryOf(learner) }, new MediaStream(stream.getAudioTracks()));
        if (video.current && stream.getVideoTracks().length) lesson.watchCamera(video.current);
      } catch (e) {
        setState("error");
        setErr(e instanceof Error && e.name === "NotAllowedError" ? "Microphone er permission dao, tarpor abar try koro." : e instanceof Error ? e.message : "Class shuru kora gelo na.");
      }
    })();
    const tm = window.setInterval(() => setSecs(Math.round((Date.now() - started.current) / 1000)), 1000);
    return () => { cancelled = true; window.clearInterval(tm); lesson.stop(); cam.current?.getTracks().forEach((t) => t.stop()); };
  }, [learner, topicId]);

  async function end() {
    live.current?.stop();
    cam.current?.getTracks().forEach((t) => t.stop());
    const transcript = log.current.map((l) => `${l.who === "you" ? learner.name : "Teacher"}: ${l.text}`).join("\n");
    if (transcript.length < 40) { onDone(null); return; }
    setWriting(true);
    try {
      const r = await fetch("/api/summary", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ transcript, level: learner.level, topic: topicEn }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      onDone({
        id: String(Date.now()), date: new Date().toISOString(), topic: topicEn,
        title: j.title || topicBn, summary_bn: j.summary_bn || "", words: Array.isArray(j.words) ? j.words : [], tips: Array.isArray(j.tips) ? j.tips : [],
        band: j.band || undefined, next: j.next || undefined, minutes: Math.max(1, Math.round((Date.now() - started.current) / 60000)),
      });
    } catch {
      onDone({ id: String(Date.now()), date: new Date().toISOString(), topic: topicEn, title: topicBn, summary_bn: "এই ক্লাসের কথোপকথন নিচে রাখা হলো।", words: [], tips: log.current.slice(-12).map((l) => `${l.who === "you" ? learner.name : "Teacher"}: ${l.text}`), minutes: Math.max(1, Math.round((Date.now() - started.current) / 60000)) });
    }
  }

  const mood = state === "speaking" ? "talk" : state === "connecting" ? "think" : "listen";
  const status = { connecting: "Teacher is joining…", listening: "Listening to you…", speaking: "Teacher is speaking", ended: "Class ended", error: "Problem" }[state];

  return (
    <main className="cr">
      <style>{css}</style>
      <div className="cr-top"><span className="cr-live"><i /> LIVE · {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}</span><span className="bn">{topicBn}</span></div>
      <div className="cr-stage">
        <Teacher size={220} mood={mood} level={state === "speaking" ? 0.15 : 0} />
        <p className="cr-status">{status}</p>
        {heard && <p className="cr-heard"><span>🎧 Teacher heard:</span> “{heard}”</p>}
        {err && <p className="cr-err bn">{err}</p>}
      </div>
      <div className={`cr-me ${camOff ? "off" : ""}`}>
        <video ref={video} muted playsInline data-off={camOff ? "1" : "0"} />
        {camOff && <span>{learner.avatar}</span>}
        <div className="cr-vu" style={{ transform: `scaleX(${Math.min(1, lvl * 3)})` }} />
        <small>{learner.name}</small>
      </div>
      {caption && <p className={`cr-cap ${caption.who}`}><b>{caption.who === "you" ? learner.name : "Teacher"}:</b> {caption.text}</p>}
      <div className="cr-ctrl">
        <button className={muted ? "off" : ""} onClick={() => { const m = !muted; setMuted(m); if (live.current) live.current.muted = m; }}>{muted ? "🔇" : "🎙️"}<small>{muted ? "Unmute" : "Mute"}</small></button>
        <button className={camOff ? "off" : ""} onClick={() => { const o = !camOff; setCamOff(o); cam.current?.getVideoTracks().forEach((t) => (t.enabled = !o)); if (video.current) video.current.dataset.off = o ? "1" : "0"; }}>{camOff ? "🚫" : "📷"}<small>Camera</small></button>
        <button className="end" onClick={() => void end()} disabled={writing}>{writing ? "✍️" : "📞"}<small>{writing ? "Writing notes…" : "End class"}</small></button>
      </div>
      {writing && <div className="cr-writing"><Teacher size={120} mood="think" /><p className="bn">খাতায় লিখছি, কী কী শিখলেন…</p></div>}
    </main>
  );
}

/* ---------- styles ---------- */

const css = `
.em{position:relative;min-height:100vh;overflow:hidden}
.em-blob{position:fixed;border-radius:50%;filter:blur(70px);opacity:.55;pointer-events:none;z-index:0;animation:emDrift 18s ease-in-out infinite alternate}
.em-blob.b1{width:420px;height:420px;background:#ffd2bd;top:-120px;right:-80px}
.em-blob.b2{width:360px;height:360px;background:#c9efe4;bottom:-120px;left:-100px;animation-delay:-6s}
.em-blob.b3{width:260px;height:260px;background:#e5dcff;top:40%;left:55%;animation-delay:-11s}
.em-wrap{position:relative;z-index:1;max-width:980px;margin:0 auto;padding:28px 20px 70px}
.em-hero{text-align:center;padding:30px 0 10px;display:flex;flex-direction:column;align-items:center;animation:emUp .7s cubic-bezier(.2,.8,.2,1) both}
.em-eyebrow{margin:18px 0 0;font-family:"Hind Siliguri",Inter,sans-serif;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--coral);font-weight:600}
.em h1{margin:6px 0 8px;font-size:clamp(44px,8vw,78px);line-height:1;font-weight:700;color:var(--plum)}
.em h1 em{font-style:italic;background:linear-gradient(100deg,var(--coral),#ff9a5a 50%,var(--teal));-webkit-background-clip:text;background-clip:text;color:transparent}
.em-lead{max-width:520px;margin:0 auto;font-size:18px;color:var(--soft)}
.em-h2{text-align:center;margin:44px 0 18px;font-family:"Hind Siliguri",sans-serif;font-size:22px;font-weight:600}
.em-people{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px;max-width:720px;margin:0 auto}
.em-person{display:flex;flex-direction:column;align-items:center;gap:4px;padding:30px 22px 24px;border:1px solid var(--line);border-radius:30px;background:rgba(255,253,249,.8);backdrop-filter:blur(12px);box-shadow:var(--shadow);color:var(--ink);transition:transform .35s cubic-bezier(.2,.8,.2,1),box-shadow .35s;animation:emUp .7s cubic-bezier(.2,.8,.2,1) both}
.em-person:hover{transform:translateY(-6px) rotate(-.5deg);box-shadow:0 30px 60px -24px rgba(255,107,74,.45)}
.em-ava{width:84px;height:84px;display:grid;place-items:center;font-size:42px;border-radius:50%;background:linear-gradient(135deg,#ffe3d6,#e3f6ef);margin-bottom:8px}
.em-pname{font-size:30px;font-weight:700;color:var(--plum)}
.em-plevel{font-size:15px;color:var(--teal);font-weight:600}
.em-pstats{font-size:13px;color:var(--soft);margin-top:4px}.em-pstats b{color:var(--ink)}
.em-go{margin-top:14px;padding:10px 20px;border-radius:999px;background:var(--ink);color:#fff;font-weight:600;font-size:14px}
.em-foot{text-align:center;margin-top:40px;font-size:13px;color:var(--soft)}
.em-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:22px}
.em-back{border:0;background:none;color:var(--soft);font-size:15px;padding:6px 0}
.em-chip{padding:7px 14px;border-radius:999px;background:rgba(255,253,249,.8);border:1px solid var(--line);font-size:14px;font-weight:500}
.em-call-card{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:34px 36px;border-radius:32px;color:#fff;background:linear-gradient(130deg,#3b2a5c 0%,#5b3a7a 45%,#ff6b4a 130%);box-shadow:0 30px 70px -30px rgba(59,42,92,.8);overflow:hidden;animation:emUp .6s cubic-bezier(.2,.8,.2,1) both}
.em-call-card .em-eyebrow{color:#ffcdb8;margin:0}
.em-call-card h2{margin:6px 0 8px;font-size:clamp(28px,4vw,40px);line-height:1.1}
.em-sel{margin:0 0 20px;color:rgba(255,255,255,.85)}.em-sel b{color:#fff}
.em-start{display:inline-flex;align-items:center;gap:10px;padding:15px 28px;border:0;border-radius:18px;background:#fff;color:var(--plum);font-weight:700;font-size:17px;box-shadow:0 12px 30px -10px rgba(0,0,0,.4);transition:transform .2s}
.em-start:hover{transform:translateY(-2px) scale(1.02)}
.em-dot{width:10px;height:10px;border-radius:50%;background:#ff3b3b;box-shadow:0 0 0 0 rgba(255,59,59,.6);animation:emPing 1.6s infinite}
.em-small{margin:12px 0 0;font-size:13px;color:rgba(255,255,255,.7)}
.em-tabs{display:flex;gap:8px;margin:34px 0 18px;padding:5px;border-radius:999px;background:rgba(29,27,47,.05);width:max-content;max-width:100%}
.em-tabs button{border:0;background:none;padding:10px 18px;border-radius:999px;color:var(--soft);font-weight:600;font-size:14px;white-space:nowrap}
.em-tabs button.on{background:#fff;color:var(--ink);box-shadow:0 6px 16px -8px rgba(0,0,0,.25)}
.em-topics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.em-topic{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;padding:20px;border-radius:24px;border:2px solid transparent;background:rgba(255,253,249,.85);box-shadow:0 12px 30px -20px rgba(59,42,92,.4);color:var(--ink);transition:transform .25s,border-color .25s;animation:emUp .5s cubic-bezier(.2,.8,.2,1) both}
.em-topic:hover{transform:translateY(-3px)}
.em-topic.on{border-color:var(--coral);background:#fff6f1}
.em-temoji{font-size:30px;margin-bottom:6px}
.em-tbn{font-weight:600;font-size:16px;line-height:1.35}
.em-ten{font-size:13px;color:var(--soft)}
.em-done{position:absolute;top:14px;right:14px;font-size:12px;padding:2px 8px;border-radius:999px;background:var(--mint);color:var(--teal);font-weight:600}
.em-notes{display:grid;gap:14px}
.em-empty{text-align:center;padding:40px 20px;color:var(--soft);background:rgba(255,253,249,.7);border-radius:24px;border:1px dashed rgba(29,27,47,.15)}
.em-note{border-radius:24px;background:rgba(255,253,249,.9);box-shadow:0 12px 30px -20px rgba(59,42,92,.4);overflow:hidden;animation:emUp .4s both}
.em-note.open{box-shadow:0 20px 50px -24px rgba(255,107,74,.45)}
.em-nhead{width:100%;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:18px 22px;border:0;background:none;text-align:left;color:var(--ink)}
.em-nhead b{display:block;font-size:17px}.em-nhead small{color:var(--soft);font-size:12px}
.em-nhead i{font-style:normal;width:32px;height:32px;display:grid;place-items:center;border-radius:50%;background:rgba(29,27,47,.06);font-size:18px;flex:none}
.em-nbody{padding:0 22px 22px}
.em-nbody>p{margin:0 0 14px}
.em-words{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.em-word{display:flex;gap:10px;align-items:flex-start;padding:12px;border-radius:16px;background:linear-gradient(135deg,#fff3ec,#eefaf6)}
.em-word button{border:0;width:36px;height:36px;flex:none;border-radius:50%;background:#fff;box-shadow:0 4px 10px -4px rgba(0,0,0,.2)}
.em-word b{font-size:16px}.em-word small{display:block;color:var(--soft);font-size:12px}.em-word em{display:block;font-size:13px;color:var(--plum)}
.em-tips{margin:16px 0 0;padding-left:20px}.em-tips li{margin:4px 0}
.em-next{margin:14px 0 0;padding:12px 14px;border-radius:14px;background:var(--mint);color:#145e5e;font-weight:500}
.em-del{margin-top:14px;border:0;background:none;color:#b0475a;font-size:13px}
.em-teacher{position:relative;flex:none;transition:transform .12s}
.em-ring{position:absolute;inset:-8%;border-radius:50%;background:conic-gradient(from 0deg,var(--coral),#ffb38a,var(--teal),#a68bff,var(--coral));filter:blur(14px);opacity:.55;animation:emSpin 8s linear infinite}
.em-face{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff7f0,#ffd9c4 55%,#ffb896);box-shadow:inset -10px -14px 30px rgba(255,107,74,.25),0 18px 40px -16px rgba(59,42,92,.5)}
.em-eye{position:absolute;top:40%;width:9%;height:12%;border-radius:50%;background:#2b2140;animation:emBlink 5s infinite}
.em-eye.l{left:32%}.em-eye.r{right:32%}
.em-cheek{position:absolute;top:56%;width:13%;height:8%;border-radius:50%;background:#ff8f78;opacity:.45}.em-cheek.l{left:20%}.em-cheek.r{right:20%}
.em-mouth{position:absolute;left:50%;top:62%;width:22%;height:9%;transform:translateX(-50%);border-radius:0 0 999px 999px;background:#7a2e3a}
.em-teacher.talk .em-mouth{animation:emTalk .28s ease-in-out infinite alternate}
.em-teacher.think .em-eye{transform:translateY(-30%)}
.em-teacher.think .em-mouth{width:12%;height:4%;border-radius:999px}
.em-teacher.listen .em-face{animation:emNod 2.4s ease-in-out infinite}
.em-teacher.idle{animation:emFloat 4s ease-in-out infinite}
.em-cap{position:absolute;top:-22%;left:50%;transform:translateX(-50%) rotate(-8deg);line-height:1}
.cr{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;background:radial-gradient(circle at 50% 30%,#4a3470,#1f1733 60%,#120d1f);color:#fff;overflow:hidden}
.cr-top{width:100%;display:flex;justify-content:space-between;align-items:center;padding:16px 20px;font-size:14px;color:rgba(255,255,255,.8)}
.cr-live{display:flex;align-items:center;gap:8px;font-weight:600;letter-spacing:.05em}.cr-live i{width:9px;height:9px;border-radius:50%;background:#ff4d4d;animation:emPing 1.6s infinite}
.cr-stage{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px}
.cr-status{margin:0;font-size:15px;color:rgba(255,255,255,.75)}
.cr-err{margin:0;max-width:360px;text-align:center;padding:10px 14px;border-radius:14px;background:rgba(255,77,77,.15);color:#ffc2c2}
.cr-me{position:absolute;right:18px;bottom:130px;width:clamp(120px,22vw,220px);aspect-ratio:3/4;border-radius:22px;overflow:hidden;background:#2a2140;border:2px solid rgba(255,255,255,.18);box-shadow:0 20px 40px rgba(0,0,0,.45);display:grid;place-items:center}
.cr-me video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scaleX(-1)}
.cr-me.off video{opacity:0}.cr-me span{font-size:48px}
.cr-me small{position:absolute;left:10px;bottom:8px;font-size:12px;padding:2px 8px;border-radius:999px;background:rgba(0,0,0,.45)}
.cr-vu{position:absolute;left:0;right:0;bottom:0;height:4px;background:linear-gradient(90deg,#7dffb0,#ffd27d);transform-origin:left;transition:transform .08s}
.cr-cap{position:absolute;left:50%;bottom:118px;transform:translateX(-50%);width:min(640px,calc(100% - 40px));margin:0;padding:12px 16px;border-radius:16px;background:rgba(0,0,0,.45);backdrop-filter:blur(8px);font-size:15px;line-height:1.5;text-align:center}
.cr-cap.you{color:#c9efe4}.cr-cap b{color:#ffcdb8}
.cr-heard{margin:6px auto 0;max-width:min(520px,calc(100vw - 40px));padding:6px 12px;border-radius:12px;background:rgba(201,239,228,.14);color:#c9efe4;font-size:13px;line-height:1.4;text-align:center}
.cr-heard span{opacity:.75;margin-right:4px}
.cr-ctrl{display:flex;gap:16px;padding:18px 0 28px}
.cr-ctrl button{display:flex;flex-direction:column;align-items:center;gap:4px;width:74px;height:74px;justify-content:center;border:0;border-radius:24px;background:rgba(255,255,255,.12);color:#fff;font-size:24px;transition:transform .2s,background .2s}
.cr-ctrl button:hover{transform:translateY(-2px);background:rgba(255,255,255,.2)}
.cr-ctrl button.off{background:rgba(255,255,255,.9);color:#1f1733}
.cr-ctrl button.end{background:#ff4d4d;width:110px}
.cr-ctrl small{font-size:11px;font-family:Inter,sans-serif}
.cr-writing{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;background:rgba(18,13,31,.85);backdrop-filter:blur(10px);font-size:18px}
@keyframes emUp{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@keyframes emDrift{to{transform:translate(40px,30px) scale(1.1)}}
@keyframes emPing{0%{box-shadow:0 0 0 0 rgba(255,59,59,.6)}100%{box-shadow:0 0 0 12px rgba(255,59,59,0)}}
@keyframes emSpin{to{transform:rotate(360deg)}}
@keyframes emBlink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
@keyframes emTalk{from{height:5%}to{height:14%}}
@keyframes emNod{0%,100%{transform:rotate(0)}50%{transform:rotate(-3deg) translateY(2px)}}
@keyframes emFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
@media(max-width:720px){.em-people{grid-template-columns:1fr}.em-topics{grid-template-columns:repeat(2,minmax(0,1fr))}.em-call-card{flex-direction:column-reverse;text-align:center;padding:26px 22px}.em-words{grid-template-columns:1fr}.cr-me{bottom:auto;top:60px;right:14px;width:110px}.cr-cap{bottom:120px}}
`;
