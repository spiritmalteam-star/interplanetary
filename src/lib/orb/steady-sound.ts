/* A STEADY SOUND — a phone lets a page rest as soon as its sound stops, also in the short moment between two sentences. A silent loop on the
   very same <audio> element fills those moments, so the voice goes on with the screen off. Longer than five seconds: a shorter sound is not
   given controls on the lock screen. */

let kept = "";
/** twelve seconds of silence, as a WAV that needs no download */
export function silence(): string {
  if (kept) return kept;
  const rate = 4000;
  const n = rate * 12;
  const b = new Uint8Array(44 + n).fill(128, 44); // 8-bit silence is the middle, not zero
  const v = new DataView(b.buffer);
  const say = (at: number, s: string) => [...s].forEach((c, i) => (b[at + i] = c.charCodeAt(0)));
  say(0, "RIFF"); v.setUint32(4, 36 + n, true); say(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); say(36, "data"); v.setUint32(40, n, true);
  let s = "";
  for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096));
  return (kept = `data:audio/wav;base64,${btoa(s)}`);
}

/** how loud a spoken 16-bit WAV is, every 40 ms (0 to 1): the orb moves with the voice without the sound passing through the page's own mixer,
    which some phones silence when the screen goes off */
export const LEVEL_MS = 40;
export function loudness(wav: ArrayBuffer): Float32Array {
  const v = new DataView(wav);
  if (wav.byteLength < 46 || v.getUint32(0) !== 0x52494646 || v.getUint16(34, true) !== 16) return new Float32Array(0);
  const channels = Math.max(1, v.getUint16(22, true));
  const step = Math.max(1, Math.round((v.getUint32(24, true) * LEVEL_MS) / 1000)) * channels;
  const total = Math.floor((wav.byteLength - 44) / 2);
  const out = new Float32Array(Math.ceil(total / step));
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    const end = Math.min(total, (i + 1) * step);
    for (let k = i * step; k < end; k++) sum += (v.getInt16(44 + k * 2, true) / 32768) ** 2;
    out[i] = Math.min(1, Math.sqrt(sum / Math.max(1, end - i * step)) * 5);
  }
  return out;
}
