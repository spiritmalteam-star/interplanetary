/* ------------------------------------------------------------------ */
/*  LIVING MEMORY — DEPTH, ON THE VISITOR'S OWN DEVICE                 */
/*                                                                     */
/*  Depth Anything V2 Small (Apache-2.0; the larger variants are not   */
/*  licensed for commercial use and are not used) through              */
/*  Transformers.js: WebGPU where the device has it, WebAssembly       */
/*  otherwise. Loaded only when a photographic memory opens; the model */
/*  is fetched once and kept by the browser's cache. No photograph or  */
/*  depth leaves the device for this step.                             */
/* ------------------------------------------------------------------ */

export interface DepthMap { data: Float32Array; width: number; height: number }

const MODEL = "onnx-community/depth-anything-v2-small";

type Estimator = (input: string) => Promise<unknown>;
let estimator: Promise<Estimator> | null = null;

async function load(): Promise<Estimator> {
  const { pipeline } = await import("@huggingface/transformers");
  const gpu = typeof navigator !== "undefined" && "gpu" in navigator;
  try {
    if (gpu) return (await pipeline("depth-estimation", MODEL, { device: "webgpu", dtype: "fp16" })) as unknown as Estimator;
  } catch {
    /* a device that announces WebGPU but cannot run it falls back below */
  }
  return (await pipeline("depth-estimation", MODEL, { device: "wasm", dtype: "q8" })) as unknown as Estimator;
}

/** begin loading the model early (while the photographs are still being painted) */
export function warmDepth(): void {
  estimator ??= load().catch((e) => { estimator = null; throw e; });
}

/** the relative inverse depth of one photograph (larger = nearer) */
export async function estimateDepth(src: string): Promise<DepthMap> {
  warmDepth();
  const run = await estimator!;
  const out = (await run(src)) as { predicted_depth: { data: Float32Array; dims: number[] } } | { predicted_depth: { data: Float32Array; dims: number[] } }[];
  const one = Array.isArray(out) ? out[0] : out;
  const dims = one.predicted_depth.dims;
  const height = dims[dims.length - 2], width = dims[dims.length - 1];
  return { data: one.predicted_depth.data, width, height };
}
