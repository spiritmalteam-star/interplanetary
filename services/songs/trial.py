"""A TRIAL COPY of the maker, never the live one: is the static gone, and where does the time go?

  SONGS_APP=reflectme-songs-trial python services/songs/trial.py     (after `modal deploy` with the same SONGS_APP)

Prints numbers only. Needs ffmpeg, numpy and scipy.
"""

import os
import subprocess
import sys
import time
from pathlib import Path

import modal
import numpy as np
from scipy.signal import stft

sys.path.insert(0, str(Path(__file__).parent))
NAME = os.environ["SONGS_APP"]
if NAME == "reflectme-songs":
    raise SystemExit("this is for a trial copy only")
from app import TRIES  # noqa: E402

RATE = 48000


QUIET = {
    "caption": "ambient, solo piano, calm, soothing, soft piano, warm synth pads, gentle strings, slow and spacious, smooth clear tone, clean detailed studio mix",
    "lyrics": "",
    "duration": 60,
}


def sound(mp3: bytes) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "-", "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], input=mp3, capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def static(x: np.ndarray) -> dict:
    """How much steady noise lies under the music. All in dB against the song's own loudness: lower is cleaner."""
    f, _, z = stft(x, RATE, nperseg=4096)
    p = np.abs(z) ** 2
    whole = p.sum(0)
    heard = whole > whole.max() * 1e-6
    p, whole = p[:, heard], whole[heard]
    mean = whole.mean()
    db = lambda v: round(float(10 * np.log10(max(v, 1e-20) / mean)), 1)
    out = {}
    for name, lo, hi in (("4-8k", 4000, 8000), ("8-12k", 8000, 12000), ("12-16k", 12000, 16000)):
        band = p[(f >= lo) & (f < hi)]
        out[f"floor {name}"] = db(np.percentile(band.sum(0), 10))  # what never goes away, even in the quiet moments
        out[f"music {name}"] = db(np.percentile(band.sum(0), 90))  # what must not be lost
        flat = np.exp(np.log(band + 1e-20).mean(0)) / (band.mean(0) + 1e-20)
        out[f"flat {name}"] = round(float(np.median(flat)), 2)  # near 0.56 = pure noise, near 0 = tones
    return out


def main():
    Path("samples").mkdir(exist_ok=True)
    maker = modal.Cls.from_name(NAME, "Songs")()
    card = os.environ.get("SONGS_CARD") or "A10"

    def timed(label, call):
        start = time.time()
        got = call()
        print(f"[sample] {card} {label}: {time.time() - start:.1f} s", flush=True)
        return got

    timed("first wake (the picture is taken)", maker.ready.remote)
    for name, song in {**TRIES, "quiet": QUIET}.items():
        for tidy in (False, True):
            how = "cleaned" if tidy else "as the model made it"
            mp3, times = timed(f"{name}, {how}", lambda: maker.measured.remote(song, 21, tidy))
            Path("samples", f"{card}-{name}-{'cleaned' if tidy else 'raw'}.mp3").write_bytes(mp3)
            x = sound(mp3)
            print(f"[sample]    {len(x) / RATE:.0f} s of music | {static(x)} | {times.get('pipeline_total_time')} s", flush=True)
    for n in range(1):
        time.sleep(int(os.environ.get("SONGS_AWAKE") or 120) + 45)
        timed(f"woken again {n + 1}", maker.ready.remote)
    a, b = (maker.make.remote(TRIES["healing-instrumental"]) for _ in range(2))
    print(f"[sample] {card} two songs in a row differ: {a != b}")


main()
