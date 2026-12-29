"""Run by house-deploy.yml: hears every voice sample with a small speech model, and prints small copies into the log."""
import base64
import subprocess
import sys
from pathlib import Path

HERE = Path("samples")


def show(name: str, data: bytes):
    text = base64.b64encode(data).decode()
    for i in range(0, len(text), 8000):
        print(f"[copy {name}] {text[i:i + 8000]}")


if sys.argv[1] == "voice":
    import numpy as np
    from faster_whisper import WhisperModel

    ear = WhisperModel("small", device="cpu", compute_type="int8")
    clips = sorted(HERE.glob("*.wav"))
    for c in clips:
        raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(c), "-ar", "16000", "-f", "s16le", "-"], capture_output=True, check=True).stdout
        parts, info = ear.transcribe(np.frombuffer(raw, "<i2").astype("float32") / 32768, language="sq" if c.stem == "albanian" else None)
        print(f"[heard] {c.stem} ({info.language}): {' '.join(p.text.strip() for p in parts)[:900]}")
    for c in clips:
        if not c.stem.startswith("long"):
            show(f"{c.stem}.mp3", subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(c), "-b:a", "40k", "-f", "mp3", "-"], capture_output=True, check=True).stdout)
else:
    import io

    from PIL import Image

    pages = sorted(HERE.glob("*.webp"))
    across = 8 if sys.argv[1] == "sheets" else 6
    sheet = Image.new("RGB", (across * 384, -(-len(pages) // across) * 384))
    for i, p in enumerate(pages):
        sheet.paste(Image.open(p).convert("RGB").resize((384, 384)), (i % across * 384, i // across * 384))
    out = io.BytesIO()
    sheet.save(out, "JPEG", quality=80)
    show("pictures.jpg", out.getvalue())
