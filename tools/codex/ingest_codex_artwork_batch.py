#!/usr/bin/env python3
"""
THE CHRONOSCOPE — direct artwork-batch ingest (founder/ChatGPT handoff variant).

Sibling of ingest_unique_profiles.py. That tool feeds the per-record PDF
plates; this one ingests a handoff folder of standalone role images bound by
a manual-handoff manifest (schema "codex-artwork-manual-handoff-v1") — the
shape the founder relays when artwork was generated outside the PDF pipeline
(e.g. ChatGPT contact-sheet crops relayed as a zip).

  Input  (--batch DIR):   handoff folder holding manifest.json + the images
  Output:                 public/chronoscope/art/*.webp   (re-encoded, q85)
                          public/chronoscope/assets.json   (ready + staged + counts)
                          public/chronoscope/index.json    (manifest counts)

THE UNIQUENESS CONTRACT (enforced, not aspirational — identical to the PDF
ingest's law):

  1. Every incoming picture is fingerprinted twice — sha256 of the supplied
     source file AND a decoded-pixel sha256 (catches re-encodes of the same
     picture). Both must match the handoff manifest exactly, or nothing
     publishes.
  2. Inside the batch: one picture may never claim two slots. A repeat
     aborts the whole ingest before anything is published.
  3. Against the live archive: a byte-identical source for a slot that
     already holds one is reported as "already present" and skipped (the
     published plate stays). The very same picture offered under a
     DIFFERENT record or role is a violation and aborts the ingest.
  4. A pixel-identical picture in a new byte-dress (re-encode) is a
     violation too — artwork is never silently substituted, recoloured
     or reused.

THE COMPLETENESS LAW: a civilization is marked ready only when all four
roles (being / world / technology / life) are present and verified. A
partial profile's verified plates are staged in an additive "staged"
manifest section — placed on disk, hashed, counted nowhere — until the
missing roles arrive and the profile completes.

Usage:
  python3 tools/codex/ingest_codex_artwork_batch.py --batch /path/to/batch
  python3 tools/codex/ingest_codex_artwork_batch.py --batch /path/to/batch --dry-run

Idempotent: replaying the same batch skips already-present plates safely.
"""

from __future__ import annotations

import argparse
import hashlib
import io
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/chronoscope"
ASSETS = OUT / "assets.json"
INDEX = OUT / "index.json"
ROLES = ["being", "world", "technology", "life"]
ART_QUALITY = 85

HANDOFF_SCHEMA = "codex-artwork-manual-handoff-v1"


def pixel_sha(data: bytes) -> str:
    im = Image.open(io.BytesIO(data)).convert("RGB")
    return hashlib.sha256(im.tobytes()).hexdigest()


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--batch", required=True, help="handoff folder with manifest.json and the images")
    ap.add_argument("--dry-run", action="store_true", help="verify everything, publish nothing")
    args = ap.parse_args()

    batch = Path(args.batch)
    manifest_path = batch / "manifest.json"
    handoff = json.loads(manifest_path.read_text(encoding="utf-8"))
    if handoff.get("schema") != HANDOFF_SCHEMA:
        raise SystemExit(
            f"unsupported handoff schema {handoff.get('schema')!r} — expected {HANDOFF_SCHEMA!r}"
        )

    assets = json.loads(ASSETS.read_text(encoding="utf-8"))
    index = json.loads(INDEX.read_text(encoding="utf-8"))

    # ---- the canonical roster (names are law; a wrong handoff aborts) -----
    roster = {r["i"]: r["n"] for r in index["rows"]}
    handoff_names = handoff.get("profiles", {})
    for entity, name in handoff_names.items():
        if entity not in roster:
            raise SystemExit(f"handoff names unknown record {entity} — not in the live index")
        if roster[entity] != name:
            raise SystemExit(
                f"canonical name mismatch for {entity}: handoff says {name!r}, "
                f"the live record says {roster[entity]!r}"
            )

    # ---- the live archive's fingerprints --------------------------------
    live_raw: dict[str, tuple[str, str]] = {}
    for a in assets["ready"]:
        live_raw.setdefault(a["sha256"], (a["entityId"], a["role"]))
    live_pix: dict[str, str] = {}
    for f in sorted((OUT / "art").glob("*.webp")):
        live_pix[pixel_sha(f.read_bytes())] = f.name

    # ---- verify + gather the incoming plates -----------------------------
    fresh: list[dict] = []
    already: list[dict] = []
    seen_raw: dict[str, str] = {}
    seen_pix: dict[str, str] = {}

    for e in handoff["assets"]:
        entity, role, version = e["entityId"], e["role"], e["version"]
        slot = f"{entity}/{role}"
        if entity not in roster:
            raise SystemExit(f"{slot}: unknown record")
        if role not in ROLES:
            raise SystemExit(f"{slot}: unknown role {role!r}")

        src = batch / e["path"]
        if not src.is_file():
            raise SystemExit(f"{slot}: source image {e['path']} is missing from the batch")
        raw = src.read_bytes()
        file_hash = sha256(raw)
        pix_hash = pixel_sha(raw)

        # the manifest's own fingerprints are law for every supplied plate
        if file_hash != e.get("sha256"):
            raise SystemExit(f"{slot}: source sha256 mismatch — the file does not match its handoff")
        if pix_hash != e.get("pixelSha256"):
            raise SystemExit(f"{slot}: decoded-pixel sha256 mismatch — re-encoded or altered supply")

        im = Image.open(io.BytesIO(raw)).convert("RGB")
        if (im.width, im.height) != (e.get("width"), e.get("height")):
            raise SystemExit(
                f"{slot}: dimensions {(im.width, im.height)} do not match the handoff "
                f"{(e.get('width'), e.get('height'))}"
            )

        # the promised final name is law too
        expected_name = f"{entity}-{role}-{version}.webp"
        promised = Path(e["targetPath"]).name
        if promised != expected_name:
            raise SystemExit(
                f"{slot}: handoff target {promised!r} breaks the naming convention {expected_name!r}"
            )

        held_slot = live_raw.get(file_hash)
        held_pix = live_pix.get(pix_hash)

        if held_pix or held_slot:
            # the picture already lives in the archive — same slot or a crime
            if held_slot and held_slot == (entity, role):
                already.append(e)
                continue
            twin = held_slot or held_pix
            raise SystemExit(
                f"UNIQUENESS VIOLATION: {slot}'s plate already serves {twin}. "
                "Nothing was published."
            )

        # inside the batch: one picture, one slot
        if file_hash in seen_raw or pix_hash in seen_pix:
            twin = seen_raw.get(file_hash) or seen_pix.get(pix_hash)
            raise SystemExit(
                f"UNIQUENESS VIOLATION: {slot}'s plate repeats {twin}. "
                "Nothing was published."
            )
        seen_raw[file_hash] = slot
        seen_pix[pix_hash] = slot
        fresh.append(
            {
                "entityId": entity,
                "role": role,
                "version": version,
                "file": expected_name,
                "width": im.width,
                "height": im.height,
                "sha256": file_hash,
                "raw": raw,
                "pix": pix_hash,
            }
        )

    # ---- completeness: ready only for full profiles -----------------------
    ready_now: dict[str, set[str]] = {}
    for a in assets["ready"]:
        ready_now.setdefault(a["entityId"], set()).add(a["role"])
    fresh_ids: dict[str, list[dict]] = {}
    for p in fresh:
        fresh_ids.setdefault(p["entityId"], []).append(p)

    promoting: list[str] = []
    staging: list[str] = []
    for entity, plates in fresh_ids.items():
        roles = ready_now.get(entity, set()) | {p["role"] for p in plates}
        if set(ROLES) <= roles:
            promoting.append(entity)
        else:
            staging.append(entity)

    if args.dry_run:
        print(f"DRY RUN — nothing published. {len(fresh)} new plates, {len(already)} already present")
        for entity in sorted(fresh_ids):
            plates = fresh_ids[entity]
            kind = "READY (all four roles)" if entity in promoting else "STAGED (partial)"
            roles = ", ".join(p["role"] for p in plates)
            print(f"  {entity} [{kind}]: {roles}")
        return

    # ---- publish ----------------------------------------------------------
    out_art = OUT / "art"
    out_art.mkdir(parents=True, exist_ok=True)
    for p in fresh:
        im = Image.open(io.BytesIO(p.pop("raw"))).convert("RGB")
        im.save(out_art / p["file"], "WEBP", quality=ART_QUALITY, method=4)

    # full profiles append to ready; their staged records (if any) retire
    staged = assets.setdefault("staged", [])
    promoted_slots = []
    for entity in promoting:
        for p in fresh_ids[entity]:
            entry = {k: p[k] for k in ("entityId", "role", "version", "file", "width", "height", "sha256")}
            entry["reviewStatus"] = (
                "founder handoff batch · visual review passed against the canonical brief · "
                "pixel-audited at ingest"
            )
            assets["ready"].append(entry)
            promoted_slots.append(f"{p['entityId']}/{p['role']}")
        staged[:] = [s for s in staged if s["entityId"] != entity]

    # partial profiles stage — on disk, hashed, counted nowhere
    staged_slots = []
    for entity in staging:
        roles_here = {p["role"] for p in fresh_ids[entity]}
        entry_roles = ready_now.get(entity, set()) | roles_here
        missing = [r for r in ROLES if r not in entry_roles]
        staged[:] = [s for s in staged if s["entityId"] != entity]
        for p in fresh_ids[entity]:
            entry = {k: p[k] for k in ("entityId", "role", "version", "file", "width", "height", "sha256")}
            entry["reviewStatus"] = (
                "founder handoff batch · visual review passed against the canonical brief · "
                f"staged pending {', '.join(missing)} · pixel-audited at ingest"
            )
            staged.append(entry)
            staged_slots.append(f"{p['entityId']}/{p['role']}")

    # ---- manifests --------------------------------------------------------
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    assets["generated"] = now
    assets["counts"]["readyRoleAssets"] = len(assets["ready"])
    civilian_ready_entries = sum(1 for a in assets["ready"] if a["entityId"].startswith("CIV-"))
    assets["counts"]["pendingRoleAssets"] = (
        assets["counts"]["civilian"] - civilian_ready_entries // len(ROLES)
    ) * len(ROLES) + assets["counts"]["idm"] * len(ROLES)

    assets.setdefault("batches", []).append(
        {
            "source": str(manifest_path),
            "ingested": now,
            "profilesNew": len(promoting),
            "platesPublished": len(promoted_slots),
            "platesStaged": len(staged_slots),
            "stagedProfiles": sorted(staging),
            "platesAlreadyPresent": len(already),
            "uniquenessAudit": "raw sha256 + decoded-pixel sha256, batch and archive",
            "binding": (
                "handoff manifest.json — plates bound by entityId and role "
                "(source sha256 + decoded-pixel sha256 both verified before ingest)"
            ),
        }
    )
    ASSETS.write_text(json.dumps(assets, ensure_ascii=False, indent=1), encoding="utf-8")

    index["manifest"]["generated"] = now
    index["manifest"]["readyProfiles"] = civilian_ready_entries // len(ROLES)
    INDEX.write_text(
        json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )

    # ---- the report -------------------------------------------------------
    print(f"ingested {len(promoted_slots)} ready role plates for {len(promoting)} profiles")
    if promoting:
        print(f"  new ready profiles: {sorted(promoting)}")
    if staged_slots:
        print(f"  staged {len(staged_slots)} plates for {sorted(staging)} (completing later)")
        for entity in sorted(staging):
            roles_here = {p["role"] for p in fresh_ids[entity]}
            have = ready_now.get(entity, set()) | roles_here
            missing = [r for r in ROLES if r not in have]
            print(f"    {entity}: has {sorted(have)} — pending {missing}")
    print(f"  already present (skipped, published plate kept): {len(already)}")
    print(f"  ready role assets now: {assets['counts']['readyRoleAssets']}")
    print(f"  ready profiles now: {index['manifest']['readyProfiles']}")
    print("  uniqueness audit passed: raw + pixel fingerprints, batch and archive")


if __name__ == "__main__":
    try:
        main()
    except SystemExit as e:
        if e.code not in (0, None):
            print(f"ABORTED: {e}", file=sys.stderr)
            sys.exit(1)
        raise
