#!/usr/bin/env python3
"""Fetch the exact `latin` woff2 files the build used to download from Google Fonts at build time, so they can be
committed and served by next/font/local — the build then needs no network for fonts (a transient Google fetch failed a
real preview build on 2026-12-05). The fonts are Open Font License (self-hosting is permitted).
Usage: python qa/vendor_fonts.py OUTDIR      (run in CI: the sandbox has no route to Google)"""
import hashlib, json, os, re, sys, urllib.request

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

# the same families, axes and weights src/app/layout.tsx asks next/font/google for
FAMILIES = [
    ("plus-jakarta-sans", "Plus+Jakarta+Sans:wght@200..800"),
    ("jetbrains-mono", "JetBrains+Mono:wght@100..800"),
    ("literata", "Literata:ital,wght@0,200..900;1,200..900"),
    ("cinzel", "Cinzel:wght@400;600;700"),
]


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


manifest = []
for slug, spec in FAMILIES:
    css = get(f"https://fonts.googleapis.com/css2?family={spec}&display=swap").decode()
    # blocks look like:  /* latin */ @font-face { font-family; font-style; font-weight; src: url(...) format('woff2'); unicode-range: ... }
    for m in re.finditer(r"/\*\s*([a-z0-9-]+)\s*\*/\s*@font-face\s*\{(.*?)\}", css, re.S):
        subset, body = m.group(1), m.group(2)
        if subset != "latin":
            continue
        style = re.search(r"font-style:\s*(\w+)", body).group(1)
        weight = re.search(r"font-weight:\s*([0-9 ]+);", body).group(1).strip()
        url = re.search(r"url\((https://[^)]+)\)", body).group(1)
        rng = re.search(r"unicode-range:\s*([^;]+);", body)
        data = get(url)
        digest = hashlib.sha256(data).hexdigest()
        name = f"{slug}-{style}-{weight.replace(' ', '_')}.woff2"
        with open(os.path.join(OUT, name), "wb") as f:
            f.write(data)
        manifest.append({"family": slug, "style": style, "weight": weight, "file": name, "bytes": len(data),
                         "sha256": digest, "unicode_range": rng.group(1).strip() if rng else None, "source": url})
        print(f"{name}  {len(data):>8} bytes  {digest[:12]}")

json.dump(manifest, open(os.path.join(OUT, "manifest.json"), "w"), indent=1)
print(json.dumps({"files": len(manifest)}))
if not manifest:
    sys.exit("no latin blocks parsed — Google changed its CSS shape; not producing partial output")
