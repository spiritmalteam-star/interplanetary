import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("a new chat, a new book and an opened old chat leave no trace of the last conversation", () => {
  const c = read("src/components/mirror/world/ReflectChamber.tsx");
  const wipe = c.slice(c.indexOf("const wipeTraces"), c.indexOf("const newConversation"));
  for (const part of ["useIllustrations.getState().reset()", "useLightbox.getState().close()", "useOrbCables.getState().clear()", "clearLive()", "setBranchFor(null)"]) assert.ok(wipe.includes(part), part);
  const nc = c.slice(c.indexOf("const newConversation"), c.indexOf("const keepAndClear"));
  assert.match(nc, /wipeTraces\(\)/);
  const kc = c.slice(c.indexOf("const keepAndClear"), c.indexOf("const enter = useCallback"));
  assert.match(kc, /wipeTraces\(\)/);
  const pc = c.slice(c.indexOf("const pickConversation"), c.indexOf("const pickConversation") + 900);
  assert.match(pc, /wipeTraces\(\)/);
});

test("spoken turns carry ids that never repeat across conversations (pictures can never land on a new answer)", () => {
  const c = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(c, /id: `lv\$\{u\.at\}-\$\{i\}-m`/);
  assert.match(read("src/components/mirror/world/useMirrorLive.ts"), /clearTurns = useCallback\(\(\) => setTurns\(\[\]\)/);
  assert.match(read("src/lib/mirror/illustrate-store.ts"), /reset: \(\) => set\(\{ byTurn: \{\} \}\)/);
});
