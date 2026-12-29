"""BEFORE AND AFTER, on the trial copy only: does a song begin with something, and does it match what was asked?

  SONGS_APP=reflectme-songs-trial python services/songs/openings.py

The same three wishes and the same dice, asked the old way (caption, no opening) and the new way (caption with a signature sound, an opening,
scenes). CLAP, a model that compares sound with words, says how near each song is to its wish (it means something only when that is above
the other two wishes); the rest is counted from the sound.
"""

import base64
import os
import subprocess
from pathlib import Path

import modal
import numpy as np

NAME = os.environ["SONGS_APP"]
if NAME == "reflectme-songs":
    raise SystemExit("this is for a trial copy only")
RATE = 48000
WORDS = "[Verse 1]\nShoes in my hand on the ferry stair\nSalt on my lip and paint in my hair\nYou threw me a peach from the other side\nI caught it laughing and missed the tide\n\n[Chorus]\nThrow it again (throw it again)\nI'll catch the summer with one free hand\nThrow it again (throw it again)\nWe'll be late to every plan"
WISHES = {
    "playful-pop": dict(
        wish="a playful magical pop song about a summer ferry, like a toy orchestra that learned to dance",
        old=dict(caption="modern pop, playful, hopeful, piano, synth pads, soft drums, steady groove, female lead, airy backing vocals, bright polished mix, wide chorus", lyrics=WORDS),
        new=dict(caption="playful toy-orchestra dance pop, whimsical and bright, opens on a skipping toy piano hook, music box, pizzicato strings, rubbery bass, handclaps and fingersnaps, bouncy syncopated groove, breathy smiling female lead, call-and-answer backing voices, crisp close mix, chorus opens wide with glockenspiel", lyrics=f"[Intro - toy piano hook]\n\n{WORDS}"),
    ),
    "magic-forest": dict(
        wish="magical instrumental of an enchanted night forest where the fireflies play the music",
        old=dict(caption="ambient, magical, calm, soft piano, warm synth pads, gentle strings, slow and spacious, smooth tone, clean detailed studio mix, instrumental", lyrics=""),
        new=dict(caption="enchanted cinematic folktronica, instrumental, wonder and mischief, opens on a sparkling celesta and kalimba pattern, harp glissandi, pizzicato strings, wooden percussion, warm cello melody, soft dancing pulse, airy wordless textures, glassy bells, deep clear mix, blooms from small to wide", lyrics="", scenes="[Intro - celesta and kalimba]\n\n[Main Theme - cello melody]\n\n[Build - wooden percussion joins]\n\n[Climax - full strings]\n\n[Breakdown - harp alone]\n\n[Final Theme - glass bells]\n\n[Outro - kalimba fades]"),
    ),
    "desert-funk": dict(
        wish="stylish desert funk with oud and a fat bassline, night drive, instrumental",
        old=dict(caption="funk, stylish, groovy, electric bass, oud, drums, night mood, warm tone, polished mix, instrumental", lyrics=""),
        new=dict(caption="stylish desert funk, instrumental, nocturnal and sly, opens on a muted oud riff over fingersnaps, fat rubbery bassline, tight dry drums, darbuka fills, clavinet stabs, analogue synth lead, deep pocket groove, warm punchy seventies mix, riff grows into a horn-backed chorus", lyrics="", scenes="[Intro - muted oud riff]\n\n[Main Theme - bass and oud]\n\n[Build - darbuka fills]\n\n[Drop - full groove]\n\n[Breakdown - clavinet and snaps]\n\n[Final Theme - synth lead]\n\n[Outro - oud alone]"),
    ),
}


def heard(mp3: bytes) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "-", "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], input=mp3, capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def opening(x: np.ndarray) -> dict:
    import librosa

    y = x[: 12 * RATE]
    env = librosa.onset.onset_strength(y=y, sr=RATE)
    hits = librosa.onset.onset_detect(onset_envelope=env, sr=RATE, units="time")
    chroma = librosa.feature.chroma_cqt(y=y, sr=RATE)
    top = chroma.argmax(0)
    moves = int((np.diff(top) != 0).sum())
    return {"first note s": round(float(hits[0]), 1) if len(hits) else None, "notes in 12 s": len(hits), "melody moves": moves}


def main():
    import torch
    from transformers import ClapModel, ClapProcessor

    clap = ClapModel.from_pretrained("laion/clap-htsat-unfused")
    words = ClapProcessor.from_pretrained("laion/clap-htsat-unfused")

    def near(x: np.ndarray, lines: list[str]) -> list[float]:
        clips = [x[i : i + 10 * RATE] for i in range(0, min(len(x), 60 * RATE) - 10 * RATE + 1, 10 * RATE)]
        with torch.no_grad():
            a = clap.get_audio_features(**words(audios=clips, sampling_rate=RATE, return_tensors="pt"))
            t = clap.get_text_features(**words(text=lines, return_tensors="pt", padding=True))
        a, t = a / a.norm(dim=-1, keepdim=True), t / t.norm(dim=-1, keepdim=True)
        return [round(float(v), 3) for v in (a @ t.T).mean(0)]

    Path("samples").mkdir(exist_ok=True)
    maker = modal.Cls.from_name(NAME, "Songs")()
    for name, w in WISHES.items():
        for seed in (21, 77):
            for how in ("old", "new"):
                mp3, _ = maker.measured.remote({"language": "en" if w[how]["lyrics"] else "unknown", "duration": 75, **w[how]}, seed, True)
                Path("samples", f"{name}-{how}-{seed}.mp3").write_bytes(mp3)
                x = heard(mp3)
                wishes = near(x, [v["wish"] for v in WISHES.values()])
                mine = list(WISHES).index(name)
                print(f"[opening] {name} {how} {seed}: near its wish {wishes[mine]}, near the other two {[v for i, v in enumerate(wishes) if i != mine]} | {opening(x)}", flush=True)
    for name in WISHES:
        for how in ("old", "new"):
            cut = subprocess.run(["ffmpeg", "-loglevel", "error", "-t", "30", "-i", f"samples/{name}-{how}-21.mp3", "-af", "afade=t=out:st=28:d=2", "-b:a", "96k", "-f", "mp3", "-"], capture_output=True, check=True).stdout
            text = base64.b64encode(cut).decode()
            for i in range(0, len(text), 8000):
                print(f"[copy {name}-{how}.mp3] {text[i:i + 8000]}")


main()
