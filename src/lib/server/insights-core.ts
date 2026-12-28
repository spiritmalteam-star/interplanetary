/* WHAT TO IMPROVE — pure rules (no database). Numbers in, plain findings out: each one says what was seen, how many cases it rests
   on, and what to do. Nothing is said from fewer than MIN cases. */

export const MIN = 20;
export interface Leave { step: string; n: number }
export interface Screen { device: "mobile" | "desktop"; sessions: number; short: number; lcp: number | null; inp: number | null; stopped: number; errors: number }
export interface Feature { name: string; n: number; failed: number; p50: number | null; p95: number | null }
export interface Members { joined: number; confirmed: number; asked: number; returned: number }
export interface Finding { area: "Leaving" | "Speed" | "Reliability" | "Members"; level: "fix" | "watch"; text: string; todo: string }

const pct = (a: number, b: number) => Math.round((a / b) * 100);
const sec = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export function findings(d: { leaves: Leave[]; screens: Screen[]; features: Feature[]; members: Members }): Finding[] {
  const out: Finding[] = [];
  const total = d.leaves.reduce((a, l) => a + l.n, 0);
  const share = (step: string) => pct(d.leaves.find((l) => l.step === step)?.n ?? 0, total || 1);
  if (total >= MIN) {
    if (share("looked") >= 50) out.push({ area: "Leaving", level: "fix", text: `${share("looked")}% leave without trying anything.`, todo: "Make the first screen say in one line what ReflectMe does, with one clear thing to tap." });
    if (share("door") >= 15) out.push({ area: "Leaving", level: "fix", text: `${share("door")}% leave at the sign-in room.`, todo: "Let guests get one answer before asking them to sign in." });
    if (share("waiting") >= 10) out.push({ area: "Leaving", level: "fix", text: `${share("waiting")}% leave while waiting for an answer.`, todo: "Show the first words sooner, or say how long it takes." });
    if (share("refused") >= 10) out.push({ area: "Leaving", level: "fix", text: `${share("refused")}% leave right after something failed.`, todo: "Look at the failing features below." });
  }
  for (const s of d.screens) {
    if (s.sessions < MIN) continue;
    const on = s.device === "mobile" ? "On phones" : "On computers";
    if (s.lcp !== null && s.lcp > 2500) out.push({ area: "Speed", level: s.lcp > 4000 ? "fix" : "watch", text: `${on} the page takes ${sec(s.lcp)} to appear (good is under 2.5 s).`, todo: "Load less before the first picture appears." });
    if (s.inp !== null && s.inp > 200) out.push({ area: "Speed", level: s.inp > 500 ? "fix" : "watch", text: `${on} a tap takes ${Math.round(s.inp)} ms to respond (good is under 200 ms).`, todo: "Lighten the animations and the work done on each tap." });
    if (s.stopped / s.sessions >= 0.03) out.push({ area: "Speed", level: "fix", text: `${on} ${pct(s.stopped, s.sessions)}% of sessions stopped suddenly while the page was open.`, todo: "Check for freezes: Performance tab, latest freeze signatures." });
  }
  for (const f of d.features) {
    if (f.n < MIN) continue;
    if (f.failed / f.n >= 0.05) out.push({ area: "Reliability", level: f.failed / f.n >= 0.1 ? "fix" : "watch", text: `${f.name}: ${f.failed} of ${f.n} requests failed (${pct(f.failed, f.n)}%).`, todo: "Check the provider's credits and limits first." });
    if (f.p95 !== null && f.p95 > 30_000) out.push({ area: "Speed", level: "watch", text: `${f.name}: the slowest 5% take over ${Math.floor(f.p95 / 1000)} s.`, todo: "Show progress, or make the answer shorter." });
  }
  const m = d.members;
  if (m.joined >= MIN) {
    if (m.confirmed / m.joined < 0.7) out.push({ area: "Members", level: "fix", text: `Only ${pct(m.confirmed, m.joined)}% of new accounts confirmed their email.`, todo: "Check that the code email arrives and is not in spam." });
    if (m.asked / m.joined < 0.6) out.push({ area: "Members", level: "fix", text: `Only ${pct(m.asked, m.joined)}% of new accounts used the Mirror.`, todo: "Open the Mirror ready to answer right after sign-up." });
    if (m.returned / m.joined < 0.2) out.push({ area: "Members", level: "watch", text: `Only ${pct(m.returned, m.joined)}% came back on another day.`, todo: "Give a reason to return: a saved thread or a next question." });
  }
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === "fix" ? -1 : 1));
}
