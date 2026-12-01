import { NextResponse, type NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MODELS = ["gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash"];

/** Turns a lesson's transcript into a notebook page: what was learned, in Bangla, with the English words. */
export async function POST(req: NextRequest) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "Not set up." }, { status: 503 });
  let transcript = "", level = "beginner", topic = "";
  try { const b = await req.json(); transcript = String(b?.transcript ?? "").slice(-24000); level = b?.level === "ielts" ? "ielts" : "beginner"; topic = String(b?.topic ?? "").slice(0, 120); } catch { /* ignore */ }
  if (transcript.trim().length < 20) return NextResponse.json({ error: "Class ta khub chhoto chhilo, notebook e lekhar moto kichu nei." }, { status: 400 });

  const prompt = `Below is the transcript of an English lesson (topic: ${topic}) for a ${level === "ielts" ? "student preparing for IELTS" : "complete beginner Bengali mother"}.
Write the learner's notebook page. Return JSON only:
{"title": short Bangla title, "summary_bn": 2-4 sentence summary in simple Bangla (Bengali script) of what was learned today,
 "words": [{"en": English word or phrase, "bn": Bangla meaning in Bengali script, "say": how to pronounce it written in Bengali script, "example": one short English example sentence}],
 "tips": [up to 4 short tips or corrections, in Bangla, keeping English words in English],
 ${level === "ielts" ? '"band": estimated IELTS speaking band like "6.0" or "" if unclear,' : ""}
 "next": one Bangla sentence: what to practise next time}
Include every English word/phrase/sentence that was actually taught (up to 20). Only use what is in the transcript.

TRANSCRIPT:
${transcript}`;

  for (const model of MODELS) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.3, maxOutputTokens: 6000 } }),
      signal: AbortSignal.timeout(40_000),
    }).catch(() => null);
    if (!r?.ok) continue;
    const d = await r.json().catch(() => null);
    const out = d?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
    try { return NextResponse.json(JSON.parse(out.replace(/^```json\s*|```$/g, ""))); } catch { continue; }
  }
  return NextResponse.json({ error: "Notebook lekha gelo na, abar try koro." }, { status: 502 });
}
