"""Run from a checkout root. Write an independent overlay, never change the checkout."""
import hashlib
import json
import sys
import zipfile
from pathlib import Path
from tempfile import TemporaryFile

HERE = Path(__file__).resolve().parent
BASE = Path("public/chronoscope")
OUT = Path(sys.argv[1]).resolve()
if OUT.exists():
    sys.exit("Choose an unused output directory")

def check(ok, msg):
    if not ok:
        sys.exit(msg)

def dump(file, data):
    file.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

deck = json.loads((BASE/"exopedia.json").read_bytes())
known = {p["i"] for p in deck["profiles"]}
check(deck["schema"]=="exopedia-v1" and len(known)==deck["count"]==len(deck["profiles"]), "Invalid base deck")
check(all(f"CIV-{i:04}" in known for i in range(301,701)), "Integrate CIV-0301 through CIV-0700 first")
with TemporaryFile() as f:
    digest = hashlib.sha256()
    for j in range(16):
        piece = (HERE/f"Exopedia-0701-1100.zip.{j:02}").read_bytes()
        digest.update(piece)
        f.write(piece)
    check(digest.hexdigest()=="1107e62a7abf6a337af9c4b5228fc52a14b128410cb061c0179d7797a98c2f52", "Archive integrity failure")
    z = zipfile.ZipFile(f)
    data = json.loads(z.read("profiles.json"))
    check(len(data["profiles"])==len(data["details"])==data["count"]==400, "Count mismatch")
    check(len(z.namelist())==1601, "Unexpected member count")
    chunks = {}
    hashes = set()
    root = OUT/"public/chronoscope"
    (root/"details").mkdir(parents=True)
    (root/"art").mkdir()
    for idx, (p,d) in enumerate(zip(data["profiles"],data["details"]),701):
        cid = f"CIV-{idx:04}"
        check(cid==p["i"]==d["i"] and d["idx"]==idx and cid not in known, "ID conflict "+cid)
        check(divmod(idx-1,40)==(p["c"],p["x"]) and p["n"]==d["n"], "Index mismatch "+cid)
        chunk = Path("details")/f"chunk-{p['c']:03}.json"
        if chunk not in chunks:
            chunks[chunk] = json.loads((BASE/chunk).read_bytes()) if (BASE/chunk).exists() else []
        records = chunks[chunk]
        if len(records)>p["x"]:
            check(records[p["x"]]==d,"Review changed record "+cid)
        else:
            check(len(records)==p["x"],"Chunk gap "+cid)
            records.append(d)
        for role in ("being","world","life","technology"):
            name = f"{cid}-{role}-v001.webp"
            check(p["art"][role]==name, "Art mismatch "+cid)
            target = Path("art")/name
            raw = z.read(target.as_posix())
            check(raw[:4]==b"RIFF" and raw[8:12]==b"WEBP", name)
            check(not (BASE/target).exists() or (BASE/target).read_bytes()==raw,"Art conflict "+name)
            hashes.add(hashlib.sha256(raw).digest())
            (root/target).write_bytes(raw)
        known.add(cid)
        deck["profiles"].append(p)
    check(len(hashes)==1600, "Duplicate image")
    for chunk, records in chunks.items():
        if not (BASE/chunk).exists() or json.loads((BASE/chunk).read_bytes())!=records:
            dump(root/chunk,records)
    deck["count"]=len(known)
    dump(root/"exopedia.json",deck)
    print("Verified 400 profiles, 1600 distinct WebPs. Combined count",deck["count"])
