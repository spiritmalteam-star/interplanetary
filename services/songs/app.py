"""THE HOUSE'S OWN SONG MAKER (founder, 2026-12-29): ACE-Step 1.5 (MIT) on Modal, paid by the second, nothing while idle.

  POST /songs        {caption, lyrics, language, duration, bpm, key}  ->  {"id": ...}
  GET  /songs/{id}   202 while it is made, then the MP3; 500 when it could not be made

Only callers with a Modal proxy token reach it: others are refused before anything starts or costs. Nothing a visitor writes is kept
or logged here. Built on Modal's published ACE-Step example. Deployed by .github/workflows/songs-deploy.yml.
"""

import modal

ROOT = "/opt/ace-step"
CHECKPOINTS = f"{ROOT}/checkpoints"
VERSION = "v0.1.6"
WRITER = "acestep-5Hz-lm-1.7B"  # plans the song; fits beside the sound model on a 24 GB card

image = (
    modal.Image.from_registry("nvidia/cuda:13.0.0-cudnn-devel-ubuntu22.04", add_python="3.12")
    .apt_install("git", "ffmpeg")
    .run_commands(f"git clone --branch {VERSION} --depth 1 https://github.com/ace-step/ACE-Step-1.5.git {ROOT}")
    .uv_pip_install(ROOT, "hf_transfer==0.1.9", "torchcodec==0.10.0", "torch~=2.10.0")
    .env({"ACESTEP_PROJECT_ROOT": ROOT, "HF_HUB_ENABLE_HF_TRANSFER": "1"})
    .entrypoint([])
)
door_image = modal.Image.debian_slim(python_version="3.12").uv_pip_install("fastapi[standard]==0.115.4")
weights = modal.Volume.from_name("reflectme-songs-weights", create_if_missing=True)
app = modal.App("reflectme-songs")


@app.function(image=image, volumes={CHECKPOINTS: weights}, timeout=3600, cpu=4)
def prepare():
    """Fetches the model once, on a plain machine, so no graphics card is paid to wait for a download."""
    from acestep.model_downloader import ensure_main_model

    ensure_main_model(checkpoints_dir=CHECKPOINTS)  # the sound model and the 1.7B writer come together
    weights.commit()


# max_containers: at most three cards at once, so a rush makes songs wait instead of making a bill
@app.cls(image=image, gpu="A10", volumes={CHECKPOINTS: weights}, timeout=300, startup_timeout=600, scaledown_window=20, max_containers=3)
class Songs:
    @modal.enter()
    def wake(self):
        from acestep.handler import AceStepHandler
        from acestep.llm_inference import LLMHandler

        self.sound = AceStepHandler()
        said, ok = self.sound.initialize_service(project_root=ROOT, config_path="acestep-v15-turbo", device="cuda")
        if not ok:
            raise RuntimeError(f"sound model: {said}")
        self.writer = LLMHandler()
        said, ok = self.writer.initialize(checkpoint_dir=CHECKPOINTS, lm_model_path=WRITER, backend="vllm", device="cuda")
        if not ok:
            raise RuntimeError(f"writer model: {said}")

    @modal.method()
    def make(self, song: dict) -> bytes:
        from pathlib import Path

        from acestep.inference import GenerationConfig, GenerationParams, generate_music

        lyrics = song["lyrics"]
        result = generate_music(
            self.sound,
            self.writer,
            GenerationParams(
                caption=song["caption"],
                lyrics=lyrics or "[Instrumental]",
                instrumental=not lyrics,
                vocal_language=song["language"],
                duration=song["duration"],
                bpm=song["bpm"],
                keyscale=song["key"],
                thinking=True,
            ),
            GenerationConfig(batch_size=1, use_random_seed=True, audio_format="mp3", mp3_bitrate="192k"),
            save_dir="/dev/shm",
        )
        if not result.success:
            raise RuntimeError("the song could not be made")
        path = Path(result.audios[0]["path"])
        sound = path.read_bytes()
        path.unlink(missing_ok=True)
        return sound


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
        "language": words("language", 8) or "unknown",
        "duration": float(number("duration", 20, 300, 150)),
        "bpm": number("bpm", 30, 300, None),
        "key": words("key", 12),
    }


@app.function(image=door_image, max_containers=2)
@modal.concurrent(max_inputs=50)
@modal.asgi_app(requires_proxy_auth=True)
def door():
    from fastapi import FastAPI, HTTPException, Request
    from fastapi.responses import JSONResponse, Response

    web = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @web.post("/songs")
    async def ask(request: Request):
        try:
            body = await request.json()
        except ValueError:
            body = None
        song = clean(body) if isinstance(body, dict) else None
        if not song or not song["caption"]:
            raise HTTPException(400, "a caption is needed")
        call = await Songs().make.spawn.aio(song)
        return {"id": call.object_id}

    @web.get("/songs/{song_id}")
    async def fetch(song_id: str):
        try:
            sound = await modal.FunctionCall.from_id(song_id).get.aio(timeout=0)
        except TimeoutError:
            return JSONResponse({"status": "making"}, status_code=202)
        except Exception as e:  # the reason stays in Modal's own log
            print(f"[songs] {type(e).__name__}")
            return JSONResponse({"status": "failed"}, status_code=500)
        return Response(sound, media_type="audio/mpeg")

    return web


TRIES = {
    "english-song": dict(
        caption="warm cinematic pop ballad, piano, strings, soft drums, expressive female vocals, hopeful, polished studio mix",
        language="en",
        duration=90,
        lyrics="[Verse 1]\nMorning finds the window, gold across the floor\nEvery quiet question opens like a door\n\n[Chorus]\nI am coming home to the light I knew\nEvery road I wandered was leading through\n\n[Verse 2]\nRivers hold the mountain, mountains hold the rain\nWhat I thought was ending is beginning again\n\n[Chorus]\nI am coming home to the light I knew\nEvery road I wandered was leading through\n\n[Outro]",
    ),
    "healing-instrumental": dict(
        caption="calm healing ambient music, soft pads, gentle piano, harp, slow breathing pace, warm, spacious, no drums, no vocals",
        lyrics="",
        duration=120,
    ),
    "albanian-song": dict(
        caption="tender acoustic ballad, guitar, violin, warm female vocals, Balkan folk colour, polished studio mix",
        language="unknown",
        duration=90,
        lyrics="[Verse 1]\nMbi mal po zbardh një ditë e re\nNjë zë i butë më thotë ku je\n\n[Chorus]\nKthehem në shtëpi, te drita ime\nZemra ime këndon pa frikë\n\n[Verse 2]\nLumi rrjedh dhe nuk pyet pse\nEdhe unë po hap krahët sot\n\n[Chorus]\nKthehem në shtëpi, te drita ime\nZemra ime këndon pa frikë\n\n[Outro]",
    ),
}


@app.local_entrypoint()
def samples(out: str = "samples"):
    """Three songs to listen to, with the time each took."""
    import time
    from pathlib import Path

    Path(out).mkdir(exist_ok=True)
    maker = Songs()
    for name, song in TRIES.items():
        start = time.time()
        Path(out, f"{name}.mp3").write_bytes(maker.make.remote(clean(song)))
        print(f"{name}: {time.time() - start:.0f} s")
