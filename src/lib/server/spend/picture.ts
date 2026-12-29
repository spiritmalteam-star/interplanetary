import { openSpend } from "./guard.ts";

/* ONE PICTURE behind the budget: a delivered answer costs one picture, a refusal costs nothing.
   A budget refusal is thrown; the callers already treat a thrown error as "no picture, nothing charged". */
export async function onePicture(model: string, ask: () => Promise<Response>, provider = "gemini"): Promise<Response> {
  const gate = await openSpend({ kind: "image", provider, model, most: { pieces: 1 } });
  try {
    const res = await ask();
    if (res.ok) gate.settle({ pieces: 1 }, "estimate");
    else gate.failed({ status: res.status });
    return res;
  } catch (err) {
    gate.failed(err);
    throw err;
  }
}
