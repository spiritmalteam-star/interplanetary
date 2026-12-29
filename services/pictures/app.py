"""THE HOUSE'S OWN PAINTER (founder, 2026-12-29): Z-Image-Turbo (Apache 2.0, Alibaba Tongyi) on Modal.

  Pictures().paint({prompts, width, height})                 ->  [webp bytes, or b"" for a picture that was held back]
  Pictures().paint({prompts: [one], width, height, sheet})   ->  the same list, cut out of ONE painted sheet; sheet: {cols, rows, count}

It has no public address: only the account's own Modal token can call it (ReflectMe does, from src/lib/server/house-pictures.ts).
Nothing a visitor writes is kept or logged here. Deployed by .github/workflows/house-deploy.yml.
"""

import os

import modal

MODEL = "Tongyi-MAI/Z-Image-Turbo"
GUARD = "Falconsai/nsfw_image_detection"  # an open painter has no guard of its own, so every picture is looked at before it leaves
HOME = "/weights"

image = (
    modal.Image.debian_slim(python_version="3.12")
    .uv_pip_install("torch==2.8.0", "torchvision==0.23.0", "diffusers==0.36.0", "transformers==4.57.3", "accelerate==1.12.0", "safetensors", "sentencepiece", "pillow", "hf_transfer==0.1.9")
    .env({"HF_HOME": HOME, "HF_HUB_ENABLE_HF_TRANSFER": "1"})
)
weights = modal.Volume.from_name("reflectme-pictures-weights", create_if_missing=True)
app = modal.App(os.environ.get("PICTURES_APP") or "reflectme-pictures")  # a trial copy has its own name


@app.function(image=image, volumes={HOME: weights}, timeout=3600, cpu=4)
def prepare():
    """Fetches the models once, on a plain machine, so no graphics card is paid to wait for a download."""
    from huggingface_hub import snapshot_download

    snapshot_download(MODEL, ignore_patterns=["assets/*"])
    snapshot_download(GUARD, allow_patterns=["*.json", "model.safetensors"])
    weights.commit()


# max_containers: a rush makes pictures wait instead of making a bill.
# No memory snapshot: it did not help. Six pictures from sleep, 29 Dec 2026: 32 to 62 s with it, 48 to 51 s without; 14 s on a warm card.
@app.cls(
    image=image, gpu=["L40S", "A100-40GB", "A100-80GB"], cpu=2, volumes={HOME: weights}, timeout=300, startup_timeout=600, scaledown_window=15, max_containers=2,
)
class Pictures:
    @modal.enter()
    def wake(self):
        import logging

        import torch
        from diffusers import ZImagePipeline
        from transformers import pipeline

        logging.disable(logging.CRITICAL)
        self.brush = ZImagePipeline.from_pretrained(MODEL, torch_dtype=torch.bfloat16, low_cpu_mem_usage=False, local_files_only=True).to("cuda")
        self.brush.set_progress_bar_config(disable=True)
        self.guard = pipeline("image-classification", model=GUARD, device="cuda")

    def one(self, prompt, width, height):
        # eight scenes on one sheet are more words than the painter reads by itself (512)
        return self.brush(prompt=prompt, width=width, height=height, num_inference_steps=9, guidance_scale=0.0, max_sequence_length=1024).images[0]

    @modal.method()
    def paint(self, ask: dict) -> list[bytes]:
        import io

        ask = clean(ask)
        if not ask["prompts"]:
            raise ValueError("nothing to paint")
        if ask["sheet"]:
            painted = cells(self.one(ask["prompts"][0], ask["width"], ask["height"]), **ask["sheet"])
        else:
            painted = self.brush(prompt=ask["prompts"], width=ask["width"], height=ask["height"], num_inference_steps=9, guidance_scale=0.0).images
        out = []
        for picture in painted:  # every piece is looked at by itself: on a whole sheet a small one could pass unseen
            seen = {x["label"]: x["score"] for x in self.guard(picture)}
            if seen.get("nsfw", 1.0) > 0.5:
                out.append(b"")
                continue
            page = io.BytesIO()
            picture.save(page, "WEBP", quality=82)
            out.append(page.getvalue())
        return out


def cells(sheet, cols: int, rows: int, count: int) -> list:
    """The sheet's pictures, left to right, top row first. The black lines between them are looked for near where they should be."""
    import numpy as np

    light = np.asarray(sheet.convert("L"), dtype="float32")
    down, across = edges(light, rows), edges(light.T, cols)
    return [sheet.crop((*[across[i % cols][0], down[i // cols][0]], *[across[i % cols][1], down[i // cols][1]])) for i in range(count)]


def edges(light, n: int) -> list[tuple[int, int]]:
    """Where each of the n rows of pictures begins and ends. A line that is not found is taken to be where it should be."""
    import numpy as np

    size = light.shape[0]
    step, trim = size / n, max(2, round(size / n * 0.012))
    dark = np.percentile(light, 90, axis=1) < 40  # a line is dark along its whole length
    lines = []
    for k in range(n + 1):
        want = round(k * step)
        low, high = max(0, want - round(step * 0.12)), min(size, want + round(step * 0.12))
        found = np.flatnonzero(dark[low:high]) + low
        lines.append((int(found[0]), int(found[-1]) + 1) if len(found) and found[-1] - found[0] < step * 0.12 else (want, want))
    return [(lines[k][1] + trim, lines[k + 1][0] - trim) for k in range(n)]


def clean(b: dict) -> dict:
    """What the painter accepts, whatever was sent."""

    sheet = b.get("sheet")
    if isinstance(sheet, dict):
        cols, rows, count = (int(sheet.get(k) or 0) for k in ("cols", "rows", "count"))
        sheet = {"cols": cols, "rows": rows, "count": count} if 1 <= cols <= 4 and 1 <= rows <= 4 and 1 <= count <= cols * rows else None
    else:
        sheet = None
    most, words = (2560, 5000) if sheet else (1344, 1600)

    def side(name):
        v = b.get(name)
        v = int(v) if isinstance(v, (int, float)) and not isinstance(v, bool) and v == v else 768
        return max(512, min(most, v)) // 16 * 16

    prompts = b.get("prompts")
    prompts = [p.strip()[:words] for p in prompts if isinstance(p, str) and p.strip()][:8] if isinstance(prompts, list) else []
    return {"prompts": prompts[:1] if sheet else prompts, "sheet": sheet, "width": side("width"), "height": side("height")}
