/* M.E. STUDIO — the Aether's songs for films (founder, 2026-12-24: "real music with the Aether, not just Hz").
   Pure helpers, tested alone: how a finished song is carried through the connector in pieces. */

/** the mark of a song made for the Studio */
export const STUDIO_SONG_MODE = "studio-film";
/** a person's ordinary songs: everything but the Studio's (older songs carry no mode, and SQL's "not equal" would drop them) */
export const NOT_STUDIO_SONG = { OR: [{ mode: null }, { mode: { not: STUDIO_SONG_MODE } }] };

/** the Aether's prompt-only brief keeps the first 400 letters of the words */
export const SONG_WORDS = 400;
/** raw bytes per piece: base64 of the largest stays under the host's 4.5 MB answer */
export const SONG_PIECE = { min: 100_000, max: 3_000_000, usual: 700_000 };

export function songPieceSize(kb: unknown): number {
  const n = Number(kb) * 1000;
  return Number.isFinite(n) && n > 0 ? Math.min(SONG_PIECE.max, Math.max(SONG_PIECE.min, Math.round(n))) : SONG_PIECE.usual;
}

/** one piece of a song (part counts from 1), or null past its end */
export function songPiece(bytes: Uint8Array, part: number, size: number): { part: number; of: number; data: string } | null {
  const of = Math.max(1, Math.ceil(bytes.length / size));
  if (!Number.isInteger(part) || part < 1 || part > of || bytes.length === 0) return null;
  return { part, of, data: Buffer.from(bytes.subarray((part - 1) * size, part * size)).toString("base64") };
}

/** what the sound truly is, read from its first bytes (the engine's own label is not kept) */
export function soundMime(bytes: Uint8Array): string {
  const head = Buffer.from(bytes.subarray(0, 4)).toString("latin1");
  if (head === "RIFF") return "audio/wav";
  if (head === "OggS") return "audio/ogg";
  if (head === "fLaC") return "audio/flac";
  return "audio/mpeg";
}
