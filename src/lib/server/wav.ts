/* THE SHAPE OF SOUND — reading and writing WAV, and the one door every Google voice passes through. Pure and alias-free (unit-tested). */

export interface WavMeta {
  audioFormat: number;
  numChannels: number;
  sampleRate: number;
  bitsPerSample: number;
}

export function readWav(buffer: Buffer): { meta: WavMeta; pcm: Buffer } | null {
  if (buffer.length < 44 || buffer.toString("ascii", 0, 4) !== "RIFF") return null;
  if (buffer.toString("ascii", 8, 12) !== "WAVE") return null;

  let offset = 12;
  let meta: WavMeta | null = null;
  const pcmParts: Buffer[] = [];

  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const body = buffer.subarray(offset + 8, Math.min(offset + 8 + size, buffer.length));

    if (id === "fmt " && body.length >= 16) {
      meta = {
        audioFormat: body.readUInt16LE(0),
        numChannels: body.readUInt16LE(2),
        sampleRate: body.readUInt32LE(4),
        bitsPerSample: body.readUInt16LE(14),
      };
    } else if (id === "data") {
      pcmParts.push(body);
    }
    offset += 8 + size + (size % 2); // chunks are word-aligned
  }

  if (!meta || pcmParts.length === 0) return null;
  return { meta, pcm: Buffer.concat(pcmParts) };
}

export function buildWav(meta: WavMeta, pcm: Buffer): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = (meta.sampleRate * meta.numChannels * meta.bitsPerSample) / 8;
  const blockAlign = (meta.numChannels * meta.bitsPerSample) / 8;

  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(meta.audioFormat === 3 ? 3 : 1, 20); // 1 = PCM, 3 = float
  header.writeUInt16LE(meta.numChannels, 22);
  header.writeUInt32LE(meta.sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(meta.bitsPerSample, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([header, pcm]);
}

const GOOGLE_PCM: WavMeta = { audioFormat: 1, numChannels: 1, sampleRate: 24000, bitsPerSample: 16 };

/** Google's answer as one clean WAV that holds the voice and nothing else (founder, 2026-12-24: a burst of static closed every reading).
    The 3.8 voices answer with a whole WAV file, the older ones with bare PCM. A whole file must never be wrapped in a second header:
    its own header and the notes it carries after the sound were being played as noise. Only the sound itself is kept. */
export function googleSound(bytes: Buffer): Buffer | null {
  if (bytes.length === 0) return null;
  if (bytes.toString("ascii", 0, 4) !== "RIFF") return buildWav(GOOGLE_PCM, bytes.subarray(0, bytes.length - (bytes.length % 2)));
  const wav = readWav(bytes);
  return wav && wav.pcm.length > 0 ? buildWav(wav.meta, wav.pcm) : null;
}
