"""The same songs, words, tempo, key and seeds on both makers. Trial copies only; prints times, keeps the sound in samples/."""
import json
import sys
import time
from pathlib import Path

import modal

here = Path(__file__).parent
sys.path.insert(0, str(here.parent))
from app import TRIES  # noqa: E402

SONGS = json.loads((here / "songs.json").read_text())
OUT = Path("samples")
OUT.mkdir(exist_ok=True)
SEEDS = (21, 77)
extra = [dict(title=k, bpm=None, key="", **{"lyrics": "", "language": "unknown", **TRIES[k]}) for k in ("albanian-song", "healing-instrumental")]
JOBS = [(s, seed) for s in SONGS for seed in SEEDS] + [(s, 21) for s in extra]
facts = []


def slug(s):
    return s["title"].lower().replace(" ", "-")


def run(engine, wake, sing):
    start = time.time()
    try:
        wake()
    except Exception as e:
        print(f"[{engine}] did not wake: {e}"[:5000], flush=True)
        return False
    print(f"[{engine}] awake after {time.time() - start:.0f} s", flush=True)
    good = 0
    for song, seed in JOBS:
        start = time.time()
        try:
            sound, times = sing(song, seed)
        except Exception as e:
            print(f"[{engine}] {slug(song)} {seed} FAILED: {str(e)[:1500]}", flush=True)
            continue
        ext = "flac" if engine == "flash" else "mp3"
        (OUT / f"{engine}-{slug(song)}-{seed}.{ext}").write_bytes(sound)
        facts.append(dict(engine=engine, song=slug(song), seed=seed, wait=round(time.time() - start, 1), times=times))
        print("[song]", json.dumps(facts[-1]), flush=True)
        good += 1
    return good > 0


def flash():
    maker = modal.Cls.from_name("reflectme-flash-trial", "Flash")()

    def sing(s, seed):
        body = {"caption": s["caption"], "lyrics": s["lyrics"], "duration": s["duration"], "seed": seed}
        if s["bpm"]:
            body.update(bpm=s["bpm"], keyscale=s["key"])
        return maker.sing.remote(body)

    return run("flash", maker.ready.remote, sing)


def house():
    maker = modal.Cls.from_name("reflectme-songs-trial", "Songs")()
    return run("house", maker.ready.remote, lambda s, seed: maker.measured.remote({k: v for k, v in s.items() if k != "title" and v is not None}, seed, True))


which = sys.argv[1]
ok = flash() if which == "flash" else house()
(OUT / f"facts-{which}.json").write_text(json.dumps(facts, indent=1))
sys.exit(0 if ok else 1)
