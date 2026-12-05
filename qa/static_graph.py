"""Static import graph of the first-load CLIENT bundle (no build needed; reads source only).
Starts at the app's root layout and page (server components), follows static imports, and every module that
begins with a "use client" directive opens the client graph; from there every static import (not `import type`,
not `import()`, not next/dynamic) is shipped to the browser on first load. Prints the heaviest modules reachable
and, for each, the shortest chain of imports that drags it in — the thing to cut.
Usage: python qa/static_graph.py [REPO_ROOT] [TOP_N] [ENTRY ...]   (entries default to src/app/layout.tsx src/app/page.tsx)"""
import sys, os, re, json
from collections import deque

root = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.getcwd()
top_n = int(sys.argv[2]) if len(sys.argv) > 2 else 30
entries = sys.argv[3:] or ["src/app/layout.tsx", "src/app/page.tsx"]
SRC = os.path.join(root, "src")
EXTS = [".tsx", ".ts", ".jsx", ".js", ".mjs", ".json"]

LINE_RE = re.compile(r'^(import|export)\b', re.M)
FROM_RE = re.compile(r'''\bfrom\s*['"]([^'"]+)['"]''')
BARE_RE = re.compile(r'''^import\s*['"]([^'"]+)['"]''')
DYN_RE = re.compile(r'''import\(\s*['"]([^'"]+)['"]\s*\)''')


def resolve(spec, frm):
    if spec.startswith("@/"):
        base = os.path.join(SRC, spec[2:])
    elif spec.startswith("."):
        base = os.path.normpath(os.path.join(os.path.dirname(frm), spec))
    else:
        return None  # a package
    for cand in [base] + [base + e for e in EXTS] + [os.path.join(base, "index" + e) for e in EXTS]:
        if os.path.isfile(cand):
            return cand
    return None


cache = {}


def parse(path):
    """Linear-time: look only at lines that start with import/export, read up to the closing `from "x"`."""
    if path in cache:
        return cache[path]
    try:
        raw = open(path, encoding="utf8", errors="replace").read()
    except Exception:
        cache[path] = (0, False, [], [])
        return cache[path]
    if path.endswith(".json"):
        cache[path] = (len(raw.encode("utf8", "replace")), False, [], []); return cache[path]
    is_client = bool(re.match(r'''^(?:\s*/\*[^*]*(?:\*(?!/)[^*]*)*\*/|\s*//[^\n]*)*\s*["']use client["']''', raw[:4000]))
    static, dyn = [], []
    for m in LINE_RE.finditer(raw):
        i = m.start()
        window = raw[i:i + 1600]
        if window.startswith("import type") or window.startswith("export type"):
            continue
        bm = BARE_RE.match(window)
        if bm:
            static.append(bm.group(1)); continue
        fm = FROM_RE.search(window)
        if not fm:
            continue
        clause = window[:fm.start()]
        # `export const x = ... from` can't happen; guard against a stray "from" inside a long statement
        if window.startswith("export") and not re.match(r'export\s*(\*|\{)', window):
            continue
        inner = re.search(r'\{(.*)\}', clause, re.S)
        if window.startswith("import") and inner and not re.match(r'import\s+[A-Za-z_$]', clause):
            names = [n.strip() for n in inner.group(1).split(",") if n.strip()]
            if names and all(n.startswith("type ") for n in names):
                continue
        static.append(fm.group(1))
    for m in DYN_RE.finditer(raw):
        dyn.append(m.group(1))
    cache[path] = (len(raw.encode("utf8", "replace")), is_client, static, dyn)
    return cache[path]


# BFS over the client graph, remembering the parent for chains
parent, size = {}, {}
q = deque()
server_seen = set()
for e in entries:
    p = os.path.join(root, e)
    if os.path.isfile(p):
        server_seen.add(p); q.append((p, False, None))

client_roots = []
while q:
    path, in_client, par = q.popleft()
    sz, is_client, static, _dyn = parse(path)
    now_client = in_client or is_client
    if now_client:
        if path in parent:
            continue
        parent[path] = par; size[path] = sz
        if is_client and not in_client:
            client_roots.append(path)
    for spec in static:
        r = resolve(spec, path)
        if not r or not r.startswith(SRC):
            continue
        if now_client:
            if r not in parent:
                q.append((r, True, path))
        else:
            if r not in server_seen:
                server_seen.add(r); q.append((r, False, None))
            # a server module importing a client module: the boundary is opened when we pop it
            # (handled: popping r with in_client False but is_client True)


def chain(p):
    out = []
    while p:
        out.append(os.path.relpath(p, root)); p = parent.get(p)
    return list(reversed(out))


rel = lambda p: os.path.relpath(p, root)
total = sum(size.values())
rows = sorted(size.items(), key=lambda kv: -kv[1])
res = {
    "entries": entries, "client_modules": len(size), "client_source_bytes": total,
    "client_roots": [rel(p) for p in client_roots][:20],
    "heaviest": [{"file": rel(p), "kb": round(s / 1024, 1), "chain": " <- ".join(reversed(chain(p)[-6:]))} for p, s in rows[:top_n]],
}
# i18n dictionaries are the usual suspect: count them separately
res["i18n_dict_modules_in_client"] = [rel(p) for p in size if "/i18n/dicts/" in p]
print(json.dumps(res, indent=1))
