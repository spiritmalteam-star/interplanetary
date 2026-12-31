"""A TRIAL ONLY, never the live maker: ACE Music v1 Flash on Modal, to hear it beside the house's own maker.
Weights: ACE Music v1 Flash Community License (a self-serve music service may need ACE's written permission). Nothing here is reachable by visitors."""

import modal

TAG = "v0.4.4"
COMMIT = "bfce8631e4bb70566bf9a6b9f28dfa998af9cfde"
ROOT, MODELS = "/opt/flash", "/models"
RELEASE = f"https://github.com/ACE-Music/ACE-Music-V1-Flash/releases/download/{TAG}/acemusic-linux-x86_64.tar.gz"

image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("git", "curl", "ffmpeg", "gcc", "g++", "python3-dev", "libsndfile1")
    .pip_install("uv", "huggingface_hub")
    .run_commands(
        f"git clone --branch {TAG} --depth 1 https://github.com/ACE-Music/ACE-Music-V1-Flash.git {ROOT}",
        f"test $(git -C {ROOT} rev-parse HEAD) = {COMMIT}",
        f"cd {ROOT} && uv sync --frozen --managed-python --python 3.12 --no-dev --extra pytorch --extra vllm",
        f"mkdir /dl && cd /dl && curl -fsSLO {RELEASE} && curl -fsSLO {RELEASE}.sha256",
        f"sh {ROOT}/src/tools/install.sh --archive /dl/acemusic-linux-x86_64.tar.gz --prefix /usr/local/bin",
        "acemusic --version",
    )
    .env({"ACEMUSIC_PYTHON": f"{ROOT}/.venv/bin/python", "VLLM_USE_FLASHINFER_SAMPLER": "0"})
)
weights = modal.Volume.from_name("reflectme-flash-trial-weights", create_if_missing=True)
app = modal.App("reflectme-flash-trial")


@app.function(image=image, volumes={MODELS: weights}, timeout=3600, cpu=4)
def prepare():
    from huggingface_hub import snapshot_download

    snapshot_download("ACE-Music/ACE-Music-V1-Flash", local_dir=MODELS, allow_patterns=["*.json", "LICENSE*", "lm/*", "lm-int8/*", "dit/*", "decoder/*"])
    weights.commit()


@app.cls(image=image, gpu="A10", volumes={MODELS: weights}, timeout=900, startup_timeout=1200, scaledown_window=20, max_containers=1)
class Flash:
    @modal.enter()
    def wake(self):
        import subprocess
        import time

        start = time.time()
        print(subprocess.run(["acemusic", "hardware"], capture_output=True, text=True).stdout[-1500:])
        done = subprocess.run(["acemusic", "service", "start", "--models", MODELS, "--out", "/tmp/songs"], capture_output=True, text=True)
        if done.returncode:
            raise RuntimeError((done.stdout + done.stderr)[-4000:])
        self.woke = time.time() - start

    @modal.method()
    def ready(self) -> float:
        return self.woke

    @modal.method()
    def sing(self, song: dict) -> tuple[bytes, dict]:
        import json
        import time
        import urllib.request

        base = "http://127.0.0.1:23765"

        def call(path, body=None):
            data = None if body is None else json.dumps(body).encode()
            with urllib.request.urlopen(urllib.request.Request(base + path, data=data), timeout=60) as r:
                return json.load(r)

        start, first, seen = time.time(), None, 0
        made = call("/api/sessions", song)
        while True:
            page = call(f"/api/sessions/{made['id']}/events?since={seen}")
            for event in page["events"]:
                seen = event["seq"]
                if event["event"] == "audio" and first is None:
                    first = time.time() - start
            if page["status"] in ("complete", "stopped", "failed", "paused"):
                break
            time.sleep(0.25)
        took = time.time() - start
        if page["status"] != "complete":
            raise RuntimeError(json.dumps(page["events"][-3:])[:3000])
        with urllib.request.urlopen(f"{base}/api/sessions/{made['id']}/flac", timeout=120) as r:
            return r.read(), {"first": round(first or took, 1), "whole": round(took, 1)}
