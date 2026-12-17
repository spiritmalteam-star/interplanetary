import sharp from "sharp";

/* THE CUTTING MACHINE (founder, 2026-12-17): one painted grid in, its cells out — in order, blank ones dropped.
   The grid is decoded ONCE; each cell is measured from its own pixels (sharp's stats() would measure the whole image,
   not the cut) and only the kept cells are encoded. Kept free of the app's aliases so the tests run it on a real grid. */

type Stats = { channels: { stdev: number; mean: number }[] };

/** is a cell empty? (nearly one flat colour — the blank cells are asked to be solid black) */
export function blankCell(stats: Stats): boolean {
  const ch = stats.channels.slice(0, 3);
  const spread = ch.reduce((a, c) => a + c.stdev, 0) / ch.length;
  const light = ch.reduce((a, c) => a + c.mean, 0) / ch.length;
  return spread < 9 || (light < 14 && spread < 16);
}

/** mean and spread of one rectangle of an RGB buffer (sampled every few pixels — plenty to tell paint from emptiness) */
function regionStats(data: Buffer, W: number, left: number, top: number, w: number, h: number): Stats {
  const sum = [0, 0, 0];
  const sq = [0, 0, 0];
  let n = 0;
  for (let y = top; y < top + h; y += 3) {
    for (let x = left; x < left + w; x += 3) {
      const o = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) {
        const v = data[o + c];
        sum[c] += v;
        sq[c] += v * v;
      }
      n++;
    }
  }
  return {
    channels: [0, 1, 2].map((c) => {
      const mean = n ? sum[c] / n : 0;
      return { mean, stdev: n ? Math.sqrt(Math.max(0, sq[c] / n - mean * mean)) : 0 };
    }),
  };
}

/** cut the grid into its cells (a small inset trims the gutters), drop the blank ones, keep the order */
export async function sliceGrid(bytes: Buffer, n: number, grid: { cols: number; rows: number }, width = 720): Promise<(string | null)[]> {
  const { cols, rows } = grid;
  const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  const H = info.height;
  if (!W || !H) throw new Error("the grid has no size");
  const cw = W / cols;
  const ch = H / rows;
  const inset = Math.round(Math.min(cw, ch) * 0.025);
  const raw = { raw: { width: W, height: H, channels: 3 as const } };
  return Promise.all(
    Array.from({ length: Math.min(n, cols * rows) }, async (_, i) => {
      const left = Math.round((i % cols) * cw) + inset;
      const top = Math.round(Math.floor(i / cols) * ch) + inset;
      const w = Math.min(Math.max(8, Math.round(cw) - inset * 2), W - left);
      const h = Math.min(Math.max(8, Math.round(ch) - inset * 2), H - top);
      if (blankCell(regionStats(data, W, left, top, w, h))) return null;
      const out = await sharp(data, raw).extract({ left, top, width: w, height: h }).resize({ width: Math.min(width, w), withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
      return `data:image/webp;base64,${out.toString("base64")}`;
    })
  );
}
