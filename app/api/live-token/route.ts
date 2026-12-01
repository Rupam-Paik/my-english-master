import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { LEVELS, COMMON, type LevelId } from "@/lib/levels";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LIVE_MODEL = "gemini-3.1-flash-live-preview";
const DAILY_LIMIT = 25;
const todayIST = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);

/** Hands the browser a short-lived, single-use token for one live lesson. The API key never leaves the server. */
export async function POST(req: NextRequest) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "The teacher isn't set up yet." }, { status: 503 });

  const jar = await cookies();
  const [day, n] = (jar.get("em_calls")?.value ?? "").split(".");
  const count = day === todayIST() ? parseInt(n, 10) || 0 : 0;
  if (count >= DAILY_LIMIT) return NextResponse.json({ error: "Aajker class sesh! Kal abar dekha hobe 🌙" }, { status: 429 });

  let level: LevelId = "beginner", topic = "", name = "", memory = "";
  try {
    const b = await req.json();
    if (b?.level === "ielts") level = "ielts";
    topic = String(b?.topic ?? "").slice(0, 120);
    name = String(b?.name ?? "").slice(0, 40);
    memory = String(b?.memory ?? "").slice(0, 2500);
  } catch { /* defaults */ }

  const L = LEVELS[level];
  const t = L.topics.find((x) => x.id === topic) ?? L.topics[0];
  const system = `${L.prompt}\n${COMMON}\n\nLearner's name: ${name || (level === "beginner" ? "Maa" : "Rupam")}.\nToday's topic: ${t.en} (${t.bn}).` +
    (memory ? `\n\nWhat this learner already learned in earlier classes (build on it, revise a little, don't repeat everything):\n${memory}` : "");

  const now = Date.now();
  const r = await fetch("https://generativelanguage.googleapis.com/v1alpha/auth_tokens", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ uses: 1, expireTime: new Date(now + 30 * 60_000).toISOString(), newSessionExpireTime: new Date(now + 2 * 60_000).toISOString() }),
  }).catch(() => null);
  if (!r || !r.ok) return NextResponse.json({ error: "Teacher is busy. Ek minute pore abar try koro." }, { status: 502 });
  const tok = (await r.json()) as { name?: string };
  if (!tok.name) return NextResponse.json({ error: "Teacher is busy." }, { status: 502 });

  const res = NextResponse.json({ token: tok.name, model: process.env.GEMINI_LIVE_MODEL || LIVE_MODEL, system }, { headers: { "Cache-Control": "no-store" } });
  res.cookies.set("em_calls", `${todayIST()}.${count + 1}`, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 36 });
  return res;
}
