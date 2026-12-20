import { NextResponse, type NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/server/admin";

/* GET /api/mirror-live/diag — PREVIEW ONLY (404 everywhere else). Opens real live sessions the way the browser does (a one-use key,
   then the live socket) and says where each one stops, with a few variants of the session's settings — so a broken live line can
   be found without a phone. Nothing secret is returned: only the stage reached and the engine's own error text. */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Variant = { name: string; voice: string; hints: boolean; resume: boolean };

async function attempt(key: string, model: string, v: Variant): Promise<Record<string, unknown>> {
  const { GoogleGenAI, Modality } = await import("@google/genai");
  const out: Record<string, unknown> = { variant: v.name, model, voice: v.voice };
  try {
    const ai = new GoogleGenAI({ apiKey: key, httpOptions: { apiVersion: "v1alpha" } });
    const now = Date.now();
    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        newSessionExpireTime: new Date(now + 60_000).toISOString(),
        expireTime: new Date(now + 5 * 60_000).toISOString(),
        liveConnectConstraints: {
          model,
          config: {
            responseModalities: [Modality.AUDIO],
            systemInstruction: { parts: [{ text: "Say hello in one short sentence." }] },
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: v.voice } } },
            inputAudioTranscription: v.hints ? { languageCodes: ["en-US"], customVocabulary: ["ReflectMe"] } : {},
            outputAudioTranscription: {},
            ...(v.resume ? { sessionResumption: {}, contextWindowCompression: { slidingWindow: {} } } : {}),
          },
        },
        httpOptions: { apiVersion: "v1alpha" },
      },
    });
    out.token = token?.name ? "ok" : "none";
    if (!token?.name) return out;
    const live = new GoogleGenAI({ apiKey: token.name, httpOptions: { apiVersion: "v1alpha" } });
    const result = await new Promise<Record<string, unknown>>((resolve) => {
      let done = false;
      const finish = (r: Record<string, unknown>) => {
        if (!done) {
          done = true;
          resolve(r);
        }
      };
      const timer = setTimeout(() => finish({ stage: "timeout" }), 15000);
      let session: { close: () => void; sendClientContent?: (a: unknown) => void } | null = null;
      live.live
        .connect({
          model,
          config: { responseModalities: [Modality.AUDIO], inputAudioTranscription: {}, outputAudioTranscription: {} },
          callbacks: {
            onopen: () => undefined,
            onmessage: (m: { setupComplete?: unknown; serverContent?: { modelTurn?: unknown } }) => {
              if (m.setupComplete) {
                try {
                  session?.sendClientContent?.({ turns: [{ role: "user", parts: [{ text: "Hello" }] }], turnComplete: true });
                } catch {
                  /* the reply below tells */
                }
              }
              if (m.serverContent?.modelTurn) {
                clearTimeout(timer);
                finish({ stage: "answered" });
                try {
                  session?.close();
                } catch {
                  /* closed */
                }
              }
            },
            onerror: (e: unknown) => {
              clearTimeout(timer);
              finish({ stage: "error", error: e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e).slice(0, 300) });
            },
            onclose: (e: unknown) => {
              clearTimeout(timer);
              const ev = e as { code?: number; reason?: string };
              finish({ stage: "closed", code: ev?.code, reason: String(ev?.reason ?? "").slice(0, 300) });
            },
          },
        })
        .then((s) => {
          session = s as never;
          out.connected = true;
        })
        .catch((e: unknown) => {
          clearTimeout(timer);
          finish({ stage: "connect-failed", error: e instanceof Error ? e.message.slice(0, 300) : String(e).slice(0, 300) });
        });
    });
    return { ...out, ...result };
  } catch (e) {
    return { ...out, stage: "token-failed", error: e instanceof Error ? e.message.slice(0, 300) : String(e).slice(0, 300) };
  }
}

export async function GET(req: NextRequest) {
  /* previews for everyone with access to them; production for the founder alone (signed in) */
  if (process.env.VERCEL_ENV !== "preview" && !(await isAdminRequest(req).catch(() => false))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "no key in this environment" }, { status: 501 });
  const model = process.env.MIRROR_LIVE_MODEL || "gemini-3.8-live";
  const voice = process.env.MIRROR_LIVE_VOICE || process.env.MIRROR_VOICE || "Sulafat";
  const variants: Variant[] = [
    { name: "as-production", voice, hints: true, resume: true },
    { name: "no-language-hints", voice, hints: false, resume: true },
    { name: "no-resume", voice, hints: true, resume: false },
    { name: "plain", voice: "Puck", hints: false, resume: false },
    { name: "akashic-voice", voice: "Algenib", hints: true, resume: true },
  ];
  const results: Record<string, unknown>[] = [];
  for (const v of variants) results.push(await attempt(key, model, v));
  return NextResponse.json({ model, modelFromEnv: Boolean(process.env.MIRROR_LIVE_MODEL), results }, { headers: { "cache-control": "no-store" } });
}
