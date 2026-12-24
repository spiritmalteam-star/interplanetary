/* The narrator's WAV as a small MP3, so a whole page fits in one Studio answer (mono 16-bit PCM in, 96 kbps out). */
import { Mp3Encoder } from "@breezystack/lamejs";

export function pcmToMp3(pcm: Buffer, sampleRate: number, channels: number): Buffer {
  const all = new Int16Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + (pcm.length - (pcm.length % 2))));
  const mono = channels === 1 ? all : Int16Array.from({ length: Math.floor(all.length / channels) }, (_, i) => all[i * channels]);
  const enc = new Mp3Encoder(1, sampleRate, 96);
  const parts: Buffer[] = [];
  for (let i = 0; i < mono.length; i += 1152) {
    const b = enc.encodeBuffer(mono.subarray(i, i + 1152));
    if (b.length) parts.push(Buffer.from(b));
  }
  const end = enc.flush();
  if (end.length) parts.push(Buffer.from(end));
  return Buffer.concat(parts);
}
