"""THE HOUSE'S OWN VOICES (founder, 2026-12-29): Kokoro-82M (Apache 2.0) on Modal, and Edon for Albanian (Piper, CC0).

  Voices().say({text, language, voice, pace, deep, age, parts})  ->  a WAV (24 kHz, mono, 16-bit)

It has no public address: only the account's own Modal token can call it (ReflectMe does, from src/lib/server/house-voice.ts).
Nothing a visitor writes is kept or logged here. Deployed by .github/workflows/house-deploy.yml.
"""

import os

import modal

RATE = 24_000
ALBANIAN = "sq_AL-edon-medium"
SPEAKS = {"en": "a", "es": "e", "fr": "f", "hi": "h", "it": "i", "pt": "p", "zh": "z"}
# every voice the house uses (src/lib/server/house-voice-core.ts); a test keeps the two lists equal
CAST = [
    "af_heart", "af_nicole", "af_bella", "af_sarah", "am_michael", "am_fenrir", "am_puck", "am_onyx", "bf_emma", "bm_george", "bm_lewis",
    "ef_dora", "em_alex", "ff_siwis", "hf_alpha", "hm_omega", "if_sara", "im_nicola", "pf_dora", "pm_alex", "zf_xiaoxiao", "zm_yunxi",
]


def fetch():
    """The weights are baked into the image, so a waking machine never downloads."""
    from huggingface_hub import hf_hub_download
    from kokoro import KPipeline

    for v in CAST:
        hf_hub_download("hexgrad/Kokoro-82M", f"voices/{v}.pt")
    for code in SPEAKS.values():
        KPipeline(lang_code=code, repo_id="hexgrad/Kokoro-82M", device="cpu")


image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("espeak-ng")
    .uv_pip_install("torch==2.8.0", "kokoro==0.9.4", "misaki[en,zh]==0.9.4", "piper-tts==1.3.0", "numpy<2.3", "scipy", "pip")
    .run_commands(f"mkdir -p /piper && python -m piper.download_voices {ALBANIAN} --download-dir /piper")
    .run_function(fetch)
    .env({"HF_HUB_OFFLINE": "1"})
)
app = modal.App(os.environ.get("VOICE_APP") or "reflectme-voice")  # a trial copy has its own name


# max_containers: a rush makes readings wait instead of making a bill
# scaledown_window: the card is paid while it waits, so it sleeps after one quiet minute (founder, 2026-12-29: the voice cost too much)
@app.cls(
    image=image, gpu=["T4", "L4", "A10"], cpu=2, memory=4096, timeout=180, startup_timeout=600, scaledown_window=60, max_containers=3,
    enable_memory_snapshot=True, experimental_options={"enable_gpu_snapshot": True},
)
@modal.concurrent(max_inputs=4)
class Voices:
    @modal.enter(snap=True)
    def wake(self):
        self.reader = Reader("cuda")

    @modal.method()
    def say(self, ask: dict) -> bytes:
        return self.reader.say(ask)


# THE STANDBY (founder, 2026-12-29): the same voices without a graphics card, for the moments when none is free. It wakes in seconds and is
# asked whenever the first one has not answered at once (src/lib/server/house-line.ts).
@app.cls(image=image, cpu=8, memory=4096, timeout=180, startup_timeout=300, scaledown_window=60, max_containers=4, enable_memory_snapshot=True)
class VoicesNear:
    @modal.enter(snap=True)
    def wake(self):
        import torch

        torch.set_num_threads(8)
        self.reader = Reader("cpu")

    @modal.method()
    def say(self, ask: dict) -> bytes:
        return self.reader.say(ask)


class Reader:
    def __init__(self, device: str):
        import threading

        from kokoro import KModel, KPipeline
        from piper import PiperVoice

        hush()
        self.turn = threading.Lock()
        self.model = KModel(repo_id="hexgrad/Kokoro-82M").to(device).eval()
        self.readers = {k: KPipeline(lang_code=c, repo_id="hexgrad/Kokoro-82M", model=self.model) for k, c in SPEAKS.items()}
        self.edon = PiperVoice.load(f"/piper/{ALBANIAN}.onnx")
        for r in self.readers.values():
            for v in CAST:
                r.load_voice(v)
        self.read("The Mirror is awake.", "en", "af_heart", 1.0)

    def read(self, text, language, voice, speed):
        import numpy as np

        if language == "sq":
            from piper import SynthesisConfig

            parts = list(self.edon.synthesize(text, SynthesisConfig(length_scale=1 / speed)))
            sound = np.concatenate([p.audio_float_array for p in parts])
            return even(sound, parts[0].sample_rate, RATE)
        if language != "en":
            text = "\n".join(sentences(text))  # outside English the reader cuts long passages short unless they come in lines
        found = [r.audio for r in self.readers[language](text, voice=voice, speed=speed) if r.audio is not None]
        return np.concatenate([a.cpu().numpy() for a in found])

    def say(self, ask: dict) -> bytes:
        ask = clean(ask)
        if not ask["text"]:
            raise ValueError("nothing to read")
        deep = ask["deep"]
        try:
            with self.turn:
                sound = self.tell(ask, deep) if ask["parts"] else self.read(ask["text"], ask["language"], ask["voice"], ask["pace"] / deep)
        except Exception as err:
            raise RuntimeError(f"{ask['language']}: {type(err).__name__} at {where(err)}") from None
        if deep != 1:
            sound = even(sound, 1000, round(1000 / deep))  # stretched a little: lower, at the same pace
        return wav(aged(sound, ask["age"]) if ask["age"] else sound)

    def tell(self, ask: dict, deep: float):
        """A story: every piece in its own pace and loudness, with the silence a storyteller leaves after it."""
        import numpy as np

        told = []
        for p in ask["parts"]:
            sound = edges(self.read(p["text"], ask["language"], ask["voice"], ask["pace"] * p["pace"] / deep))
            told += [sound * p["gain"], np.zeros(int(RATE * p["rest"]), dtype=np.float32)]
        return np.concatenate(told)


def edges(sound):
    """Without the machine's own silence at both ends (a tenth of a second is kept), so the pauses are the storyteller's."""
    import numpy as np

    loud = np.flatnonzero(np.abs(sound) > 0.01)
    keep = RATE // 10
    return sound[max(0, loud[0] - keep) : loud[-1] + keep] if len(loud) else sound


def aged(sound, age: float):
    """An old voice: the pitch wavers and the breath trembles, never evenly. `age` from 0 to 1."""
    import numpy as np

    n = len(sound)
    t = np.arange(n) / RATE
    dice = np.random.default_rng(7)
    slow = np.interp(t, np.arange(0, t[-1] + 2, 0.7), dice.uniform(0.35, 1.0, int((t[-1] + 2) / 0.7) + 1)[: len(np.arange(0, t[-1] + 2, 0.7))])
    wave = np.sin(2 * np.pi * np.cumsum(4.6 + 1.2 * slow) / RATE)
    moved = np.arange(n) + age * 0.022 * RATE / (2 * np.pi * 5.4) * slow * wave
    out = np.interp(moved, np.arange(n), sound)
    return (out * (1 - age * 0.16 * slow * (0.5 + 0.5 * np.roll(wave, RATE // 20)))).astype(np.float32)


def where(err) -> str:
    """The places the fault passed through, never the words that were being read."""
    import traceback

    return " < ".join(f"{f.filename.rsplit('/', 1)[-1]}:{f.lineno}" for f in reversed(traceback.extract_tb(err.__traceback__)[-6:]))


def sentences(text: str, most: int = 220) -> list[str]:
    """Whole sentences, joined while they are short; one that is too long is cut at a comma or a space."""
    import re

    out: list[str] = []
    for s in re.findall(r"[^.!?…。！？।]+[.!?…。！？।]*[\"'”’»)]*\s*", text) or [text]:
        while len(s) > most:
            cut = max(s.rfind(c, most // 2, most) for c in ",;:，、；")
            cut = cut + 1 if cut > 0 else (s.rfind(" ", most // 2, most) + 1 or most)
            out.append(s[:cut].strip())
            s = s[cut:]
        if out and len(out[-1]) + len(s) <= most and out[-1][-1:] in ".!?…。！？।":
            out[-1] = f"{out[-1]} {s.strip()}".strip()
        elif s.strip():
            out.append(s.strip())
    return out


def hush():
    """A visitor's words do not belong in a log."""
    import logging

    from loguru import logger

    logger.remove()
    logging.disable(logging.CRITICAL)


def even(sound, a: int, b: int):
    from math import gcd

    from scipy.signal import resample_poly

    g = gcd(a, b)
    return sound if a == b else resample_poly(sound, b // g, a // g)


def wav(sound) -> bytes:
    import io
    import wave

    import numpy as np

    peak = float(np.abs(sound).max()) or 1.0
    pcm = (sound * min(1.0, 0.95 / peak) * 32767).astype("<i2").tobytes()
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(pcm)
    return out.getvalue()


def clean(b: dict) -> dict:
    """What the reader accepts, whatever was sent."""

    def number(name, low, high):
        v = b.get(name)
        return max(low, min(high, float(v))) if isinstance(v, (int, float)) and not isinstance(v, bool) and v == v else 1.0

    text = b.get("text")
    language = b.get("language")
    voice = b.get("voice")
    names = voice.split(",") if isinstance(voice, str) else []
    return {
        "text": text.strip()[:2400] if isinstance(text, str) else "",
        "language": language if language in SPEAKS or language == "sq" else "en",
        "voice": voice if names and len(names) <= 3 and all(n in CAST for n in names) else "af_heart",
        "pace": number("pace", 0.5, 2.0),
        "deep": number("deep", 0.85, 1.1),
        "age": number("age", 0.0, 1.0) if "age" in b else 0.0,
        "parts": pieces(b.get("parts")),
    }


def pieces(parts) -> list[dict]:
    """The pieces of a story, within the same limits as one reading."""
    out, left = [], 2400
    for p in parts[:120] if isinstance(parts, list) else []:
        text = p.get("text") if isinstance(p, dict) else None
        if not isinstance(text, str) or not text.strip() or left <= 0:
            continue
        text = text.strip()[:left]
        left -= len(text)

        def number(name, low, high, plain):
            v = p.get(name)
            return max(low, min(high, float(v))) if isinstance(v, (int, float)) and not isinstance(v, bool) and v == v else plain

        out.append({"text": text, "pace": number("pace", 0.6, 1.3, 1.0), "gain": number("gain", 0.4, 1.3, 1.0), "rest": number("rest", 0.0, 2.5, 0.4)})
    return out
