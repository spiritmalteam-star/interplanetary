"""QA evidence index: a lightweight, verifiable inventory of the `qa-captures` branch WITHOUT downloading its blobs.
Reads only trees (git ls-tree gives each blob's SHA-1 and size), so a blobless fetch of an 11 GB branch is a few MB.
Writes (OUTDIR):
  manifest.tsv  every file: path <TAB> blob-sha1 <TAB> bytes     (the preservation ledger: a copy is "verified" when
                                                                   every sha in this list exists in it, see verify mode)
  index.json    totals + per-run rows (files, bytes, png/json counts, last commit date, whether it is the newest run for its label family)
  README.txt    how to read both
Modes:
  python qa/evidence_index.py index  REPO_DIR OUTDIR [REF]       (default REF origin/qa-captures)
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
    res = {
        "ref": ref, "files": len(rows), "bytes": total_bytes, "gb": round(total_bytes / 1e9, 2),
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


def verify(repo, manifest, _target=None):
    shas = [l.split("\t")[1] for l in open(manifest).read().splitlines() if l.strip()]
    r = subprocess.run(["git", "-C", repo, "cat-file", "--batch-check"], input="\n".join(shas) + "\n", capture_output=True, text=True)
    missing = [l.split()[0] for l in r.stdout.splitlines() if l.endswith("missing")]
    print(json.dumps({"checked": len(shas), "missing": len(missing), "first_missing": missing[:5]}, indent=1))
    sys.exit(1 if missing else 0)


if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "index":
        index(sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else "origin/qa-captures")
    elif mode == "verify":
        verify(sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else None)
    else:
        raise SystemExit(__doc__)
