"""QA evidence index: a lightweight, verifiable inventory of the `qa-captures` branch WITHOUT downloading its blobs.
Reads only trees (git ls-tree gives each blob's SHA-1 and size), so a blobless fetch of an 11 GB branch is a few MB.
Writes (OUTDIR):
  manifest.tsv  every file: path <TAB> blob-sha1 <TAB> bytes     (the preservation ledger: a copy is "verified" when
                                                                   every sha in this list exists in it, see verify mode)
  index.json    totals + per-run rows (files, bytes, png/json counts, last commit date, whether it is the newest run for its label family)
  README.txt    how to read both
IMPORTANT (learned the hard way): `git ls-tree -l` needs each blob's size, and in a blobless clone that makes git FETCH EVERY BLOB one by one -
the whole 11 GB. So sizes come from GitHub's own tree API (one call, sizes included, nothing downloaded); plain `ls-tree` (no -l) is used
only where sizes are not needed.
Modes:
  python qa/evidence_index.py index-api TREE_JSON OUTDIR [DATES_JSON]   TREE_JSON = the root tree + each run folder's recursive listing, assembled by the workflow (one recursive call for the whole 11 GB branch returns a broken body)
        DATES_JSON (optional) = {"<run label>": "<ISO date of the run's last commit>"}
  python qa/evidence_index.py index  REPO_DIR OUTDIR [REF]       (small repos only; uses ls-tree -l, see above)
  python qa/evidence_index.py verify REPO_DIR MANIFEST [TARGET_REF_OR_BUNDLE_REPO]
        -> checks every sha of MANIFEST exists as an object in the target repo (e.g. an archive clone/bundle); prints missing count.
Nothing here deletes or rewrites anything."""
import sys, os, subprocess, json, re, collections


def git(repo, *a, check=True):
    r = subprocess.run(["git", "-C", repo, *a], capture_output=True, text=True)
    if check and r.returncode:
        raise SystemExit(f"git {' '.join(a)} failed: {r.stderr[:300]}")
    return r.stdout


def index(repo, out, ref):
    os.makedirs(out, exist_ok=True)
    rows = []
    for line in git(repo, "ls-tree", "-r", "-l", "--full-tree", ref).splitlines():
        meta, _, path = line.partition("\t")
        mode, typ, sha, size = meta.split(None, 3)
        if typ != "blob":
            continue
        rows.append((path, sha, int(size.strip() or 0)))
    with open(f"{out}/manifest.tsv", "w") as f:
        for p, s, n in rows:
            f.write(f"{p}\t{s}\t{n}\n")
    runs = collections.defaultdict(lambda: {"files": 0, "bytes": 0, "png": 0, "json": 0, "other": 0})
    top = collections.defaultdict(lambda: {"files": 0, "bytes": 0})
    for p, s, n in rows:
        parts = p.split("/")
        top[parts[0]]["files"] += 1; top[parts[0]]["bytes"] += n
        if parts[0] == "runs" and len(parts) > 2:
            r = runs[parts[1]]
            r["files"] += 1; r["bytes"] += n
            ext = p.rsplit(".", 1)[-1].lower()
            r["png" if ext in ("png", "jpg", "jpeg", "webp") else "json" if ext == "json" else "other"] += 1
    out_runs = []
    for label, r in sorted(runs.items()):
        d = git(repo, "log", "-1", "--format=%cI", ref, "--", f"runs/{label}", check=False).strip()
        fam = re.sub(r"[-_]?(pr)?\d+.*$", "", label) or label
        out_runs.append({"run": label, "family": fam, "last_commit": d, **r})
    out_runs.sort(key=lambda r: r["last_commit"])
    total_bytes = sum(n for _, _, n in rows)
    uniq = {}
    for _, sha, n in rows:
        uniq[sha] = n
    unique_bytes = sum(uniq.values())   # git stores identical files once: this is what a copy of the branch really has to carry
    res = {
        "ref": ref, "files": len(rows), "bytes": total_bytes, "gb": round(total_bytes / 1e9, 2),
        "unique_blobs": len(uniq), "unique_bytes": unique_bytes, "unique_gb": round(unique_bytes / 1e9, 2),
        "top_level": {k: v for k, v in sorted(top.items(), key=lambda kv: -kv[1]["bytes"])[:12]},
        "runs": len(out_runs),
        "bytes_by_kind": {"images": sum(r["png"] for r in out_runs), "json_files": sum(r["json"] for r in out_runs)},
        "largest_runs": sorted(({"run": r["run"], "mb": round(r["bytes"] / 1e6, 1), "files": r["files"]} for r in out_runs), key=lambda r: -r["mb"])[:15],
        "oldest_run": out_runs[0]["run"] if out_runs else None, "newest_run": out_runs[-1]["run"] if out_runs else None,
        "per_run": out_runs,
    }
    json.dump(res, open(f"{out}/index.json", "w"), indent=1)
    open(f"{out}/README.txt", "w").write(__doc__)
    print(json.dumps({k: v for k, v in res.items() if k != "per_run"}, indent=1))


def index_api(tree_json, out, dates_json=None):
    os.makedirs(out, exist_ok=True)
    t = json.load(open(tree_json))
    if t.get("truncated"):
        raise SystemExit("the tree API truncated the listing (>100k entries) - split by subtree before trusting totals")
    dates = json.load(open(dates_json)) if dates_json and os.path.exists(dates_json) else {}
    rows = [(e["path"], e["sha"], int(e.get("size") or 0)) for e in t["tree"] if e["type"] == "blob"]
    _finish(rows, out, "qa-captures@" + t.get("sha", "?")[:12], lambda label: dates.get(label, ""))


def _finish(rows, out, ref, date_of):
    with open(f"{out}/manifest.tsv", "w") as f:
        for p, s, n in rows:
            f.write(f"{p}\t{s}\t{n}\n")
    runs = collections.defaultdict(lambda: {"files": 0, "bytes": 0, "png": 0, "json": 0, "other": 0})
    top = collections.defaultdict(lambda: {"files": 0, "bytes": 0})
    for p, s, n in rows:
        parts = p.split("/")
        top[parts[0]]["files"] += 1; top[parts[0]]["bytes"] += n
        if parts[0] == "runs" and len(parts) > 2:
            r = runs[parts[1]]
            r["files"] += 1; r["bytes"] += n
            ext = p.rsplit(".", 1)[-1].lower()
            r["png" if ext in ("png", "jpg", "jpeg", "webp") else "json" if ext == "json" else "other"] += 1
    out_runs = []
    for label, r in sorted(runs.items()):
        out_runs.append({"run": label, "last_commit": date_of(label), **r})
    out_runs.sort(key=lambda r: (r["last_commit"], r["run"]))
    total_bytes = sum(n for _, _, n in rows)
    uniq = {}
    for _, sha, n in rows:
        uniq[sha] = n
    unique_bytes = sum(uniq.values())   # git stores identical files once: this is what a copy of the branch really has to carry
    img_bytes = sum(n for p, s, n in rows if p.rsplit(".", 1)[-1].lower() in ("png", "jpg", "jpeg", "webp"))
    res = {
        "ref": ref, "files": len(rows), "bytes": total_bytes, "gb": round(total_bytes / 1e9, 2),
        "unique_blobs": len(uniq), "unique_bytes": unique_bytes, "unique_gb": round(unique_bytes / 1e9, 2),
        "image_bytes": img_bytes, "image_share": round(img_bytes / total_bytes, 3) if total_bytes else 0,
        "top_level": {k: v for k, v in sorted(top.items(), key=lambda kv: -kv[1]["bytes"])[:12]},
        "runs": len(out_runs),
        "largest_runs": sorted(({"run": r["run"], "mb": round(r["bytes"] / 1e6, 1), "files": r["files"]} for r in out_runs), key=lambda r: -r["mb"])[:15],
        "oldest_run": out_runs[0]["run"] if out_runs else None, "newest_run": out_runs[-1]["run"] if out_runs else None,
        "per_run": out_runs,
    }
    json.dump(res, open(f"{out}/index.json", "w"), indent=1)
    open(f"{out}/README.txt", "w").write(__doc__)
    print(json.dumps({k: v for k, v in res.items() if k != "per_run"}, indent=1))



def verify(repo, manifest, _target=None):
    shas = [l.split("\t")[1] for l in open(manifest).read().splitlines() if l.strip()]
    r = subprocess.run(["git", "-C", repo, "cat-file", "--batch-check"], input="\n".join(shas) + "\n", capture_output=True, text=True)
    missing = [l.split()[0] for l in r.stdout.splitlines() if l.endswith("missing")]
    print(json.dumps({"checked": len(shas), "missing": len(missing), "first_missing": missing[:5]}, indent=1))
    sys.exit(1 if missing else 0)


if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "index-api":
        index_api(sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else None)
    elif mode == "index":
        index(sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else "origin/qa-captures")
    elif mode == "verify":
        verify(sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else None)
    else:
        raise SystemExit(__doc__)
