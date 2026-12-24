import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { SONG_PIECE, songPiece, songPieceSize, soundMime } from "../../src/lib/server/studio/song.ts";

const mcp = fs.readFileSync("src/app/api/studio/mcp/route.ts", "utf8");

test("a song crosses in pieces and is whole again on the other side", () => {
  const bytes = Buffer.from(Array.from({ length: 250_123 }, (_, i) => (i * 7) % 256));
  const size = songPieceSize(100);
  const first = songPiece(bytes, 1, size);
  assert.equal(first.of, 3);
  const joined = Buffer.concat(Array.from({ length: first.of }, (_, i) => Buffer.from(songPiece(bytes, i + 1, size).data, "base64")));
  assert.ok(joined.equals(bytes));
  for (const p of [0, 4, 1.5, NaN]) assert.equal(songPiece(bytes, p, size), null);
  assert.equal(songPiece(Buffer.alloc(0), 1, size), null);
});

test("no piece outgrows the host's answer", () => {
  assert.equal(songPieceSize(undefined), SONG_PIECE.usual);
  assert.equal(songPieceSize(99_999), SONG_PIECE.max);
  assert.equal(songPieceSize(1), SONG_PIECE.min);
  assert.ok((SONG_PIECE.max * 4) / 3 < 4_400_000);
});

test("the sound is named by its own first bytes", () => {
  assert.equal(soundMime(Buffer.from("RIFFxxxx")), "audio/wav");
  assert.equal(soundMime(Buffer.from("ID3xxxx")), "audio/mpeg");
});

test("Studio songs are private: own songs only, hidden before their sound exists", () => {
  assert.match(mcp, /const mine = \{ visitorId: user\.id, mode: STUDIO_SONG_MODE \}/);
  assert.match(mcp, /where: \{ id, \.\.\.mine \}/);
  for (const p of ["src/app/api/music-library/route.ts", "src/app/api/discover/route.ts"]) assert.match(fs.readFileSync(p, "utf8"), /musicTrack\.findMany\(\{\s+where: \{ userId, \.\.\.NOT_STUDIO_SONG \}/, p);
  assert.match(mcp, /await settleMusicJob[\s\S]{0,60}finally[\s\S]{0,260}hiddenAt: new Date\(\)/);
});
