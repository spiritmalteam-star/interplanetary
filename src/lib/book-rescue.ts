/* THE RESCUE (2026-12-24) — the Mirror's reply is one JSON text: a memory, then the pages. One stray bracket in the memory used to cost
   the reader whole, good pages. Here each part is found and read on its own: what stands is kept, what is broken is left behind.
   Nothing is ever written or guessed. Pure. */

/** the balanced object or list that opens at `at`, or null */
function balanced(s: string, at: number): string | null {
  const stack: string[] = [];
  let inside = false;
  for (let i = at; i < s.length; i++) {
    const c = s[i];
    if (inside) {
      if (c === "\\") i++;
      else if (c === '"') inside = false;
    } else if (c === '"') inside = true;
    else if (c === "{" || c === "[") stack.push(c);
    else if (c === "}" || c === "]") {
      if (stack.pop() !== (c === "}" ? "{" : "[")) return null;
      if (!stack.length) return s.slice(at, i + 1);
    }
  }
  return null;
}

/** Speech in straight quotes ("Silence!" he barked) used to end its own paragraph too early, and the page was lost. A quote closes a
    text only when the JSON truly goes on after it; every other one belongs to someone speaking. */
export function mendQuotes(s: string): string {
  let out = "";
  let inside = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (!inside) {
      if (c === '"') inside = true;
      out += c;
    } else if (c === "\\") {
      out += c + (s[++i] ?? "");
    } else if (c !== '"') out += c;
    else if (/^\s*(?:$|:\s*["{[\d\-tfn]|[}\]]\s*(?:[,}\]]|$)|,\s*(?:"|[{[}\]]|-?\d))/.test(s.slice(i + 1, i + 60))) {
      inside = false;
      out += c;
    } else out += '\\"';
  }
  return out;
}

/** a raw line break inside a string is the commonest slip: it is read as the break it is; trailing commas are let go */
const mended = (s: string): string =>
  s.replace(/"(?:[^"\\]|\\[\s\S])*"/g, (q) => q.replace(/\r?\n/g, "\\n").replace(/\t/g, "\\t")).replace(/,(\s*[}\]])/g, "$1");

function read(s: string | null): unknown {
  if (!s) return undefined;
  for (const t of [s, mended(s)]) {
    try {
      return JSON.parse(t);
    } catch {
      /* the next reading */
    }
  }
  return undefined;
}

function after(s: string, key: string): unknown {
  const m = new RegExp(`"${key}"\\s*:\\s*`).exec(s);
  if (!m) return undefined;
  const at = m.index + m[0].length;
  if (s[at] === "{" || s[at] === "[") return read(balanced(s, at));
  if (s[at] === '"') return read(/^"(?:[^"\\]|\\[\s\S])*"/.exec(s.slice(at))?.[0] ?? null);
  return read(/^-?\d+/.exec(s.slice(at))?.[0] ?? null);
}

const MEMORY_LISTS = ["inner", "seeds", "looks", "canon", "characters", "objects", "timeline", "discoveries", "chapters"];

/** the first object in a text, read whole or with its small slips mended */
export function readObject(raw: string): Record<string, unknown> | null {
  const at = (s: string) => read(balanced(s, Math.max(0, s.indexOf("{"))));
  const v = at(raw) ?? at(mendQuotes(raw));
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

export function rescueReply(text: string): Record<string, unknown> | null {
  const [plain, spoken] = [rescueFrom(text), rescueFrom(mendQuotes(text))];
  const count = (r: Record<string, unknown> | null) => (Array.isArray(r?.pages) ? r.pages.length : 0);
  return count(spoken) >= count(plain) ? spoken : plain;
}

function rescueFrom(raw: string): Record<string, unknown> | null {
  const whole = read(balanced(raw, Math.max(0, raw.indexOf("{"))));
  if (whole && typeof whole === "object" && Array.isArray((whole as { pages?: unknown }).pages)) return whole as Record<string, unknown>;
  const pages: unknown[] = [];
  const pagesAt = raw.search(/"pages"\s*:\s*\[/);
  if (pagesAt >= 0)
    for (const m of raw.slice(pagesAt).matchAll(/\{\s*"(?:n|part|chapter|paragraphs)"\s*:/g)) {
      const p = read(balanced(raw, pagesAt + m.index)) as { paragraphs?: unknown } | undefined;
      if (p && Array.isArray(p.paragraphs)) pages.push(p);
    }
  if (!pages.length) return null;
  const out: Record<string, unknown> = { pages };
  const head = raw.slice(0, pagesAt);
  /* the book's own keys stand before its memory, which has a "title" of its own in every chapter */
  const ledgerAt = head.search(/"ledger"\s*:/);
  const front = ledgerAt < 0 ? head : head.slice(0, ledgerAt);
  for (const k of ["title", "subtitle", "sigil", "axiom", "dedication", "totalPages", "threads"]) {
    const v = after(front, k);
    if (v !== undefined) out[k] = v;
  }
  if (ledgerAt >= 0) {
    const memory = head.slice(ledgerAt);
    const kept = after(memory, "ledger");
    if (kept && typeof kept === "object") out.ledger = kept;
    else {
      const parts: Record<string, unknown> = {};
      for (const k of ["heart", ...MEMORY_LISTS]) {
        const v = after(memory, k);
        if (v !== undefined) parts[k] = v;
      }
      if (Object.keys(parts).length) out.ledger = parts;
    }
  }
  return out;
}
