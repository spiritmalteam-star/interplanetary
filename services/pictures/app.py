"""THE HOUSE'S OWN PAINTER (founder, 2026-12-29): Z-Image-Turbo (Apache 2.0, Alibaba Tongyi) on Modal.

  Pictures().paint({prompts, width, height})  ->  [webp bytes, or b"" for a picture that was held back]

It has no public address: only the account's own Modal token can call it (ReflectMe does, from src/lib/server/house-pictures.ts).
Nothing a visitor writes is kept or logged here. Deployed by .github/workflows/house-deploy.yml.
"""

import os

import modal

MODEL = "Tongyi-MAI/Z-Image-Turbo"
AT_ONCE = 8 * 768 * 768  # the most the card has been seen to paint in one run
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

    def together(self, prompts, width, height):
        """Eight pieces in ONE run, each with its own words and its own place (founder, 2026-12-29). Measured on a warm card, 8 pieces of
        512: 7.5 s; eight runs of 768: 18.9 s; one sheet cut in eight: 11 to 12 s, but scenes melted together or went missing."""
        most = max(1, AT_ONCE // (width * height))
        for i in range(0, len(prompts), most):
            yield from self.brush(prompt=prompts[i : i + most], width=width, height=height, num_inference_steps=9, guidance_scale=0.0).images

    @modal.method()
    def paint(self, ask: dict) -> list[bytes]:
        import io

        ask = clean(ask)
        if not ask["prompts"]:
            raise ValueError("nothing to paint")
        out = []
        for picture in self.together(ask["prompts"], ask["width"], ask["height"]):
            seen = {x["label"]: x["score"] for x in self.guard(picture)}
            if seen.get("nsfw", 1.0) > 0.5:
                out.append(b"")
                continue
            page = io.BytesIO()
            picture.save(page, "WEBP", quality=82)
            out.append(page.getvalue())
        return out


def clean(b: dict) -> dict:
    """What the painter accepts, whatever was sent."""

    def side(name):
        v = b.get(name)
        v = int(v) if isinstance(v, (int, float)) and not isinstance(v, bool) and v == v else 768
        return max(512, min(1344, v)) // 16 * 16

    prompts = b.get("prompts")
    prompts = [p.strip()[:1600] for p in prompts if isinstance(p, str) and p.strip()][:8] if isinstance(prompts, list) else []
    return {"prompts": prompts, "width": side("width"), "height": side("height")}
