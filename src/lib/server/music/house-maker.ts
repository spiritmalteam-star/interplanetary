import type { SongAsk } from "./house-maker-core";

/* THE HOUSE'S OWN SONG MAKER — the call (services/songs/app.py on Modal). It is on only when all three values are set in Vercel;
   without them every song goes to Lyria, as before. MODAL_SONGS_URL · MODAL_SONGS_KEY · MODAL_SONGS_SECRET (a Modal proxy token). */

const PATIENCE_MS = 215_000; // inside the route's 300 s, with room for the lyrics before and the saving after
const EVERY_MS = 3_000;

function door() {
  const url = process.env.MODAL_SONGS_URL?.trim().replace(/\/+$/, "");
  const key = process.env.MODAL_SONGS_KEY?.trim();
  const secret = process.env.MODAL_SONGS_SECRET?.trim();
  return url && /^https:\/\//.test(url) && key && secret ? { url, headers: { "Modal-Key": key, "Modal-Secret": secret } } : null;
}

export const houseMakerOn = (): boolean => door() !== null;

/** one song as MP3 bytes; throws when it could not be made */
export async function houseSong(ask: SongAsk, patience = PATIENCE_MS, every = EVERY_MS): Promise<Buffer<ArrayBuffer>> {
  const d = door();
  if (!d) throw new Error("song maker: not set");
  const until = Date.now() + patience;
  const asked = await fetch(`${d.url}/songs`, {
    method: "POST",
    headers: { ...d.headers, "content-type": "application/json" },
    body: JSON.stringify(ask),
    signal: AbortSignal.timeout(45_000),
  });
  if (!asked.ok) throw new Error(`song maker: ${asked.status}`);
  const { id } = (await asked.json()) as { id?: string };
  if (!id) throw new Error("song maker: no song was started");
  while (Date.now() < until) {
    await new Promise((r) => setTimeout(r, every));
    const got = await fetch(`${d.url}/songs/${encodeURIComponent(id)}`, { headers: d.headers, signal: AbortSignal.timeout(45_000) }).catch(() => null);
    if (!got || got.status === 202) continue; // a dropped line is asked again; the song goes on being made
    if (!got.ok) throw new Error(`song maker: ${got.status}`);
    const sound = Buffer.from(await got.arrayBuffer());
    if (sound.length < 10_000) throw new Error("song maker: an empty song");
    return sound;
  }
  throw new Error("The song is taking longer than usual. Nothing was charged. Continue the set to try again.");
}
