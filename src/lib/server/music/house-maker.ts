import type { SongAsk } from "./house-maker-core";

/* THE HOUSE'S OWN SONG MAKER — the call to services/songs/app.py on Modal, with the account's own token. It is on only when
   MODAL_SONGS is "on" and MODAL_TOKEN_ID and MODAL_TOKEN_SECRET are in Vercel; otherwise every song goes to Lyria, as before. */

const PATIENCE_MS = 215_000; // inside the route's 300 s, with room for the lyrics before and the saving after
const START_MS = 30_000;

/** the two steps of one song: start it, then wait for it (tests bring their own) */
export interface SongLine {
  start(ask: SongAsk): Promise<{ wait(ms: number): Promise<unknown>; stop(): Promise<unknown> }>;
}

async function theMaker() {
  const { ModalClient } = await import("modal");
  const client = new ModalClient({ tokenId: process.env.MODAL_TOKEN_ID?.trim(), tokenSecret: process.env.MODAL_TOKEN_SECRET?.trim(), timeoutMs: 15_000, maxRetries: 1 });
  return (await client.cls.fromName("reflectme-songs", "Songs")).instance();
}

/** opens a card while the song's words are still being written, so the two waits happen together. Never fails a song. */
export async function wakeMaker(): Promise<void> {
  try {
    await (await theMaker()).method("ready").spawn([]);
  } catch {
    /* the song itself will say what is wrong */
  }
}

const modalLine: SongLine = {
  async start(ask) {
    const maker = await theMaker();
    const call = await maker.method("make").spawn([ask]);
    return { wait: (timeoutMs) => call.get({ timeoutMs }), stop: () => call.cancel() };
  },
};

export const houseMakerOn = (): boolean =>
  process.env.MODAL_SONGS?.trim().toLowerCase() === "on" && !!process.env.MODAL_TOKEN_ID?.trim() && !!process.env.MODAL_TOKEN_SECRET?.trim();

/** one song as MP3 bytes; throws when it could not be made */
export async function houseSong(ask: SongAsk, line: SongLine = modalLine, patience = PATIENCE_MS): Promise<Buffer<ArrayBuffer>> {
  const until = Date.now() + patience;
  let song: Awaited<ReturnType<SongLine["start"]>> | null = null;
  try {
    /* a Modal that cannot be reached is given up early, while there is still time for Lyria */
    let bell: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, no) => (bell = setTimeout(() => no(new Error("Modal did not answer")), START_MS)));
    song = await Promise.race([line.start(ask), late]).finally(() => clearTimeout(bell));
    const sound = await song.wait(Math.max(1, until - Date.now()));
    if (!(sound instanceof Uint8Array) || sound.length < 10_000) throw new Error("an empty song");
    return Buffer.from(sound);
  } catch (err) {
    if (song && Date.now() >= until - 50) {
      await song.stop().catch(() => undefined); // nobody waits for it any more, so nobody pays for it
      throw new Error("The song is taking longer than usual. Nothing was charged. Continue the set to try again.");
    }
    throw new Error(`song maker: ${err instanceof Error ? `${err.name} ${err.message}`.slice(0, 200) : "unknown"}`);
  }
}
