"""Run in a clean integration checkout. Outputs an overlay and never edits the checkout."""
import hashlib
import json
import sys
import zipfile
from pathlib import Path
from tempfile import TemporaryFile

here = Path(__file__).resolve().parent
base = Path("public/chronoscope")
out = Path(sys.argv[1]).resolve()
def check(value, why):
    if not value:
        raise SystemExit(why)
def load(p):
    return json.loads(p.read_bytes())
def dump(p,obj):
    p.write_text(json.dumps(obj,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
check(not out.exists(), "Choose a new output folder")
deck = load(base/"exopedia.json")
index = {p["i"]:p for p in deck["profiles"]}
check(deck["count"] == len(index) == len(deck["profiles"]), "Invalid deck")
records = load(here/"profiles.json")
before = load(here/"source.json")
check(len(records)==len(before)==400 and len({d["q"]["t"] for d in records})==400,"Invalid records")
parts = load(here/"volumes.json")
chunks = {}
art = {}
for idx,(d,prior) in enumerate(zip(records,before),701):
    cid = f"CIV-{idx:04}"
    p = index[cid]
    check(cid==d["i"]==prior["i"] and p["n"]==d["n"] and p["s"]==d["star"], "Profile changed "+cid)
    key = f"chunk-{p['c']:03}.json"
    if key not in chunks:
        chunks[key]=load(base/"details"/key)
    chunk=chunks[key]
    check(chunk[p["x"]]==prior and p["e"]==prior["e"], "Review changed source "+cid)
    chunk[p["x"]]=d
    p["e"]=d["e"]
    for role in ("being","world","life","technology"):
        check(p["art"][role]==f"{cid}-{role}-v001.webp","Artwork already changed "+cid)
        name=f"{cid}-{role}-v002.webp"
        check(not (base/"art"/name).exists(),"File conflict "+name)
        p["art"][role]=name
        art[name]=cid
with TemporaryFile() as f:
    for file,sha in parts.items():
        data=(here/file).read_bytes()
        check(hashlib.sha256(data).hexdigest()==sha,"Bad part "+file)
        f.write(data)
    z=zipfile.ZipFile(f)
    check(set(z.namelist())==set(art) and len(z.namelist())==1600,"Invalid image list")
    root=out/base
    (root/"art").mkdir(parents=True)
    (root/"details").mkdir()
    digests=set()
    for name in art:
        data=z.read(name)
        check(data[:4]==b"RIFF" and data[8:12]==b"WEBP",name)
        digests.add(hashlib.sha256(data).digest())
        (root/"art"/name).write_bytes(data)
    check(len(digests)==1600,"Duplicate WebPs")
    for k,data in chunks.items():
        dump(root/"details"/k,data)
    dump(root/"exopedia.json",deck)
print("Validated 400 replacements, 1600 WebPs,",len(index),"total entries")
