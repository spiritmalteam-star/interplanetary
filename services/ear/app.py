"""THE HOUSE'S OWN EAR (founder, 2026-12-29): Whisper large-v3 (Apache 2.0) on Modal. It writes what the visitor said.

  Ears().hear({sound, language})  ->  {"text", "language"}      sound: the bytes of a short recording, language: the call's own

It has no public address: only the account's own Modal token can call it (ReflectMe does, from src/lib/server/house-ear.ts).
Nothing a visitor says is kept or logged here. Deployed by .github/workflows/ear-deploy.yml.
"""

import modal

MODEL = "openai/whisper-large-v3"
RATE = 16_000
LONGEST = 120  # seconds


def fetch():
    from huggingface_hub import snapshot_download

    snapshot_download(MODEL, allow_patterns=["*.json", "merges.txt", "model.fp32*", "model.safetensors"], ignore_patterns=["model.fp32*"])


image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("ffmpeg")
    .uv_pip_install("torch==2.8.0", "transformers==4.57.3", "accelerate==1.12.0", "safetensors", "numpy<2.3", "huggingface_hub")
    .run_function(fetch)
    .env({"HF_HUB_OFFLINE": "1"})
)
app = modal.App("reflectme-ear")


# max_containers: a rush makes phrases wait instead of making a bill
@app.cls(
    image=image, gpu=["T4", "L4"], cpu=2, memory=8192, timeout=120, startup_timeout=600, scaledown_window=60, max_containers=3,
    enable_memory_snapshot=True, experimental_options={"enable_gpu_snapshot": True},
)
class Ears:
    @modal.enter(snap=True)
    def wake(self):
        import logging

        import numpy as np
        import torch
        from transformers import WhisperForConditionalGeneration, WhisperProcessor

        logging.disable(logging.CRITICAL)
        self.words = WhisperProcessor.from_pretrained(MODEL)
        self.model = WhisperForConditionalGeneration.from_pretrained(MODEL, dtype=torch.float16, attn_implementation="sdpa").to("cuda").eval()
        self.names = {k.strip("<|>"): v for k, v in self.model.generation_config.lang_to_id.items()}
        self.write(np.zeros(RATE, dtype="float32"), "en")

    def write(self, sound, language):
        """One stretch of at most 30 seconds."""
        import torch

        with torch.inference_mode():
            seen = self.words(sound, sampling_rate=RATE, return_tensors="pt").input_features.to("cuda", torch.float16)
            heard = self.model.model.encoder(seen)
            start = torch.tensor([[self.model.generation_config.decoder_start_token_id]], device="cuda")
            chance = self.model(encoder_outputs=heard, decoder_input_ids=start).logits[0, -1].float()
            ids = list(self.names.values())
            share = dict(zip(self.names, torch.softmax(chance[ids], -1).tolist()))
            language = choose(share, language)
            out = self.model.generate(encoder_outputs=heard, language=language, task="transcribe", max_new_tokens=400, num_beams=1)
        return self.words.batch_decode(out, skip_special_tokens=True)[0].strip(), language

    @modal.method()
    def hear(self, ask: dict) -> dict:
        import subprocess

        import numpy as np

        sound = ask.get("sound")
        if not isinstance(sound, (bytes, bytearray)) or len(sound) < 1000:
            raise ValueError("no sound")
        done = subprocess.run(
            ["ffmpeg", "-loglevel", "quiet", "-i", "pipe:0", "-t", str(LONGEST), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "pipe:1"],
            input=bytes(sound), capture_output=True,
        )
        wave = np.frombuffer(done.stdout, dtype="<f4").copy()
        if len(wave) < RATE // 5:
            raise ValueError("no sound")
        peak = float(np.abs(wave).max())
        if peak < 0.004:
            return {"text": "", "language": None}  # silence: the model would invent words for it
        wave *= min(20.0, 0.7 / peak)
        language = ask.get("language") if ask.get("language") in self.names else None
        parts = []
        for i in range(0, len(wave), 30 * RATE):
            piece = wave[i : i + 30 * RATE]
            if len(piece) < RATE // 5:
                continue
            text, language = self.write(piece, language)
            parts.append(text)
        text = " ".join(p for p in parts if p)
        return {"text": "" if ghost(text, len(wave) / RATE) else text, "language": language}


def choose(share: dict, asked: str | None) -> str:
    """The call's own language is expected; another one is taken only when it is clearly what was spoken."""
    best = max(share, key=share.get)
    if not asked or best == asked:
        return best
    return best if share[best] > 0.5 and share[best] > 4 * share.get(asked, 0) else asked


def ghost(text: str, seconds: float) -> bool:
    """Words this model is known to write for breath and noise."""
    t = text.lower().strip(" .!…")
    return not t or (seconds < 4 and t in {"thank you", "thanks for watching", "you", "bye", "faleminderit që shikuat", "subtitles by the amara.org community"})
