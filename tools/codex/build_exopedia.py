"""Build public/chronoscope/exopedia.json — the Exopedia's swipe deck.

Every civilization whose own artwork stands in public/chronoscope/art (being / world / life / technology)
becomes one profile in the deck, in catalogue order. The deck carries only the index row (name, epithet,
star, home, distance, development, biochemistry, hue, chunk position) and the art file names; the full
profile is read from public/chronoscope/details/chunk-NNN.json when a profile is opened.

Run from the repository root:  python3 tools/codex/build_exopedia.py
"""
import json
import os
import re

ROOT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "chronoscope")
ROLES = ("being", "world", "life", "technology")

index = json.load(open(os.path.join(ROOT, "index.json")))
rows = {r["i"]: r for r in index["rows"]}

art = {}
pat = re.compile(r"^(CIV-\d+)-(being|world|life|technology)-v(\d+)\.webp$")
for name in sorted(os.listdir(os.path.join(ROOT, "art"))):
    m = pat.match(name)
    if not m:
        continue
    cid, role, ver = m.group(1), m.group(2), int(m.group(3))
    slot = art.setdefault(cid, {})
    prev = slot.get(role)
    # the newest version of a slot wins
    if prev is None or prev[0] < ver:
        slot[role] = (ver, name)

deck = []
for cid in sorted(art, key=lambda c: int(c.split("-")[1])):
    row = rows.get(cid)
    slot = art[cid]
    if not row or "being" not in slot:
        continue
    deck.append({
        "i": cid,
        "n": row.get("n"),
        "e": row.get("e"),
        "s": row.get("s"),
        "h": row.get("h"),
        "d": row.get("d"),
        "k": row.get("k"),
        "b": row.get("b"),
        "hue": row.get("hue", 220),
        "c": row.get("c"),
        "x": row.get("x"),
        "art": {r: slot[r][1] for r in ROLES if r in slot},
    })

out = {"schema": "exopedia-v1", "count": len(deck), "profiles": deck}
with open(os.path.join(ROOT, "exopedia.json"), "w") as f:
    json.dump(out, f, separators=(",", ":"), ensure_ascii=False)
print(f"exopedia.json: {len(deck)} profiles")
