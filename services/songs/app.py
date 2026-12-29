"""THE HOUSE'S OWN SONG MAKER (founder, 2026-12-29): ACE-Step 1.5 (MIT) on Modal, paid by the second, nothing while idle.

  Songs().make({caption, lyrics, scenes, language, duration, bpm, key})  ->  the MP3

It has no public address: only the account's own Modal token can call it (ReflectMe does, from src/lib/server/music/house-maker.ts).
Nothing a visitor writes is kept or logged here. Built on Modal's published ACE-Step example. Deployed by .github/workflows/songs-deploy.yml.
"""

import os

import modal

ROOT = "/opt/ace-step"
CHECKPOINTS = f"{ROOT}/checkpoints"
VERSION = "v0.1.6"
WRITER = "acestep-5Hz-lm-1.7B"  # plans the song; fits beside the sound model on a 24 GB card
# THE LARGER SOUND MODEL (founder, 2026-12-29: "high class music"): the 4B decoder, for higher audio quality. ~9 GB of weights
# beside the writer, which the published table puts inside a 20-24 GB card; the A10 below has 24 GB.
DIT = "acestep-v15-xl-turbo"
# this model was taught to clean its sound along the schedule named 3; left unsaid, the library uses 1
SHIFT = 3.0
# THE STATIC (founder, 2026-12-29): under quiet passages the model leaves a thin, even layer of white noise, whatever the caption says
# (measured by trial.py). This filter follows that layer and lowers it; the music above it is left alone.
CLEAN = "afftdn=nr=16:nf=-50:tn=1"

image = (
    modal.Image.from_registry("nvidia/cuda:12.8.1-cudnn-devel-ubuntu22.04", add_python="3.12")
    .apt_install("git", "ffmpeg")
    .run_commands(f"git clone --branch {VERSION} --depth 1 https://github.com/ace-step/ACE-Step-1.5.git {ROOT}")
    .uv_pip_install(ROOT, "hf_transfer==0.1.9", "torchcodec==0.10.0", "torch~=2.10.0")
    # THE WRITER'S SPEED (founder, 2026-12-29): planning a song took four fifths of the wait, because without flash_attn the writer
    # runs word by word in its slow way. From the authors' own package: their ready build for this torch, or built here from source.
    .uv_pip_install("setuptools", "wheel", "packaging", "ninja", "psutil", "einops")
    .env({"FLASH_ATTN_CUDA_ARCHS": "80", "CUDA_HOME": "/usr/local/cuda", "MAX_JOBS": "8", "CC": "gcc", "CXX": "g++", "LDSHARED": "g++ -shared", "LDCXXSHARED": "g++ -shared"})
    .run_commands(
        "python -c 'import torch; print(torch.__version__, torch.version.cuda)'",
        "python -m pip --version || python -m ensurepip",
        "python -m pip install --no-build-isolation --no-deps flash-attn==2.8.3.post2",
        "python -c 'import flash_attn, triton; print(flash_attn.__version__, triton.__version__)'",
    )
    .uv_pip_install("imageio-ffmpeg==0.6.0")
    .env({"ACESTEP_PROJECT_ROOT": ROOT, "HF_HUB_ENABLE_HF_TRANSFER": "1"})
    .entrypoint([])
)
weights = modal.Volume.from_name("reflectme-songs-weights", create_if_missing=True)
# A TRIAL COPY has its own name and may try another card (services/songs/trial.py); the live maker never reads these
app = modal.App(os.environ.get("SONGS_APP") or "reflectme-songs")
CARD = os.environ.get("SONGS_CARD") or "A10"
AWAKE = int(os.environ.get("SONGS_AWAKE") or 60)  # seconds a card waits for the next song; src/lib/server/music/house-maker-core.ts counts the same


@app.function(image=image, volumes={CHECKPOINTS: weights}, timeout=3600, cpu=4)
def prepare():
    """Fetches the model once, on a plain machine, so no graphics card is paid to wait for a download."""
    from acestep.model_downloader import ensure_dit_model, ensure_main_model

    ensure_main_model(checkpoints_dir=CHECKPOINTS)  # the base sound model and the 1.7B writer come together
    ok, said = ensure_dit_model(DIT, checkpoints_dir=CHECKPOINTS)
    if not ok:
        raise RuntimeError(f"the larger sound model: {said}")
    weights.commit()


# max_containers: at most three cards at once, so a rush makes songs wait instead of making a bill
# snapshots: the models are loaded once and the loaded card is kept as a picture, so a sleeping maker wakes from it
@app.cls(
    image=image,
    gpu=CARD,
    volumes={CHECKPOINTS: weights},
    timeout=600,
    startup_timeout=900,
    scaledown_window=AWAKE,
    max_containers=3,
    enable_memory_snapshot=True,
    experimental_options={"enable_gpu_snapshot": True},
)
class Songs:
    @modal.enter(snap=True)
    def wake(self):
        from acestep.handler import AceStepHandler
        from acestep.llm_inference import LLMHandler

        self.sound = AceStepHandler()
        said, ok = self.sound.initialize_service(project_root=ROOT, config_path=DIT, device="cuda")
        if not ok:
            raise RuntimeError(f"sound model: {said}")
        self.writer = LLMHandler()
        said, ok = self.writer.initialize(checkpoint_dir=CHECKPOINTS, lm_model_path=WRITER, backend="vllm", device="cuda")
        if not ok:
            raise RuntimeError(f"writer model: {said}")
        hush()

    @modal.method()
    def ready(self) -> bool:
        """Wakes a card while the words of the song are still being written."""
        return True

    @modal.method()
    def make(self, song: dict) -> bytes:
        hush()
        song = clean(song)
        return self.sing(song)[0]

    @modal.method()
    def measured(self, song: dict, seed: int, tidy: bool) -> tuple[bytes, dict]:
        """For the trial only: a chosen seed, with or without the cleaning, and where the time went."""
        hush()
        return self.sing(clean(song), seed, tidy)

    def sing(self, song: dict, seed: int | None = None, tidy: bool = True) -> tuple[bytes, dict]:
        import secrets
        from pathlib import Path

        import torch
        from acestep.inference import GenerationConfig, GenerationParams, generate_music

        # a maker woken from its picture remembers the same dice every time: each song is given its own seed from the system
        seed = secrets.randbelow(2**31) if seed is None else seed
        torch.manual_seed(seed)
        lyrics = song["lyrics"]
        result = generate_music(
            self.sound,
            self.writer,
            GenerationParams(
                caption=song["caption"],
                lyrics=lyrics or f"[Instrumental]\n\n{song['scenes']}".strip(),
                instrumental=not lyrics,
                vocal_language=song["language"],
                duration=song["duration"],
                bpm=song["bpm"],
                keyscale=song["key"],
                thinking=True,
                shift=SHIFT,
            ),
            GenerationConfig(batch_size=1, use_random_seed=False, seeds=seed, audio_format="wav"),
            save_dir="/dev/shm",
        )
        if not result.success:
            raise RuntimeError("the song could not be made")
        path = finish(Path(result.audios[0]["path"]), tidy)
        trim(path)
        sound = path.read_bytes()
        path.unlink(missing_ok=True)
        times = (result.extra_outputs or {}).get("time_costs", {})
        return sound, {k: round(float(v), 1) for k, v in times.items() if isinstance(v, (int, float))}


def hush():
    """The model writes every caption and lyric into its log; a visitor's words do not belong there."""
    import logging

    from loguru import logger

    logger.remove()
    logging.disable(logging.CRITICAL)


def finish(wav, tidy: bool = True):
    """The song as it leaves the house: the static lowered, then made an MP3 once. With a current ffmpeg: the image's own (4.4) does
    only half of this filter's work."""
    import subprocess

    from imageio_ffmpeg import get_ffmpeg_exe

    mp3 = wav.with_suffix(".mp3")
    how = ["-af", CLEAN] if tidy else []
    try:
        subprocess.run([get_ffmpeg_exe(), "-y", "-loglevel", "error", "-i", str(wav), *how, "-c:a", "libmp3lame", "-b:a", "192k", str(mp3)], capture_output=True, check=True)
    finally:
        wav.unlink(missing_ok=True)
    return mp3


def trim(path):
    """The model often ends a song early and leaves seconds of silence behind it; one second is kept."""
    import re
    import subprocess

    said = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "silencedetect=noise=-50dB:d=3", "-f", "null", "-"], capture_output=True, text=True).stderr
    whole = re.search(r"Duration: (\d+):(\d+):([\d.]+)", said)
    gaps = re.findall(r"silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)", said)
    if not whole or not gaps:
        return
    length = int(whole[1]) * 3600 + int(whole[2]) * 60 + float(whole[3])
    start, end = map(float, gaps[-1])
    if end < length - 0.5 or start < 15:
        return  # a pause inside the song, or hardly any song: left as it is
    short = path.with_suffix(".trim.mp3")
    done = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(path), "-t", f"{start + 1:.2f}", "-c", "copy", str(short)], capture_output=True)
    if done.returncode == 0 and short.stat().st_size > 10_000:
        short.replace(path)


def clean(body: dict) -> dict:
    """What the maker accepts, whatever was sent."""

    def words(name: str, most: int) -> str:
        v = body.get(name)
        return v.strip()[:most] if isinstance(v, str) else ""

    def number(name: str, low: int, high: int, default):
        v = body.get(name)
        return max(low, min(high, int(v))) if isinstance(v, (int, float)) and not isinstance(v, bool) and v == v else default

    return {
        "caption": words("caption", 500),
        "lyrics": words("lyrics", 4000),
        "scenes": words("scenes", 600),  # an instrumental has no words, but it has a story: [Intro - …], [Build], [Final Theme - …]
        "language": words("language", 8) or "unknown",
        "duration": float(number("duration", 20, 300, 150)),
        "bpm": number("bpm", 30, 300, None),
        "key": words("key", 12),
    }


TRIES = {
    "english-song": dict(
        caption="warm cinematic pop ballad, 2010s radio polish, piano, string pad, soft kit, hopeful lift, breathy female lead, airy backing stacks, wide chorus, round analogue mix",
        language="en",
        duration=228,
        lyrics="[Verse 1]\nMorning finds the window, gold across the floor\nEvery quiet question opens like a door\n\n[Pre-Chorus]\nAnd the hallway holds its breath\n\n[Chorus]\nI am coming home to the light I knew\nEvery road I wandered was leading through\n\n[Verse 2]\nRivers hold the mountain, mountains hold the rain\nWhat I thought was ending is beginning again\n\n[Pre-Chorus]\nAnd the hallway holds its breath\n\n[Chorus]\nI am coming home to the light I knew\nEvery road I wandered was leading through\n\n[Bridge]\nNothing that I carried was ever mine to keep\n\n[Final Chorus]\nI am coming home to the light I knew",
    ),
    "healing-instrumental": dict(
        caption="calm healing ambient, soft analogue pads, gentle piano, harp, slow breathing pace, warm spacious reverb, still luminous atmosphere",
        lyrics="",
        duration=120,
    ),
    "albanian-song": dict(
        caption="tender acoustic ballad, nylon guitar, violin, Balkan folk colour, warm female lead, intimate close mics, soft hall reverb, polished mix",
        language="unknown",
        duration=90,
        lyrics="[Verse 1]\nMbi mal po zbardh një ditë e re\nNjë zë i butë më thotë ku je\n\n[Chorus]\nKthehem në shtëpi, te drita ime\nZemra ime këndon pa frikë\n\n[Verse 2]\nLumi rrjedh dhe nuk pyet pse\nEdhe unë po hap krahët sot\n\n[Chorus]\nKthehem në shtëpi, te drita ime\nZemra ime këndon pa frikë\n\n[Outro]",
    ),
}


@app.local_entrypoint()
def samples(out: str = "samples"):
    """Three songs to listen to, with the time each took."""
    import subprocess
    import time
    from pathlib import Path

    Path(out).mkdir(exist_ok=True)
    maker = Songs()
    for name, song in TRIES.items():
        start = time.time()
        Path(out, f"{name}.mp3").write_bytes(maker.make.remote(song))
        took = time.time() - start
        heard = subprocess.run(
            ["ffmpeg", "-hide_banner", "-i", str(Path(out, f"{name}.mp3")), "-af", "silencedetect=noise=-50dB:d=3,ebur128=framelog=quiet", "-f", "null", "-"],
            capture_output=True, text=True,
        ).stderr
        facts = [x.strip() for x in heard.splitlines() if any(k in x for k in ("Duration:", "Audio:", "silence_duration", "I: ", "LRA: "))]
        print(f"[sample] {name}: {took:.0f} s | {' | '.join(facts)}")
