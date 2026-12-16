// Lowers the V4 kit's hand-authored QA worlds through the safe adapter into scene files for the harness (labelled QA fixtures).
import fs from "node:fs";
import { adaptWorldV4 } from "../../../src/lib/timelines/v4/adapter.ts";
const dir = new URL("./fixtures/", import.meta.url);
fs.mkdirSync("/tmp/lt-harness/plans", { recursive: true });
for (const f of fs.readdirSync(dir)) {
  const r = adaptWorldV4(JSON.parse(fs.readFileSync(new URL(f, dir), "utf8")));
  if (!r.ok) { console.log(f, "refused:", r.errors.slice(0, 4)); process.exitCode = 1; continue; }
  const name = `v4-${f.replace(/^\d+_|\.json$/g, "")}`;
  fs.writeFileSync(`/tmp/lt-harness/plans/${name}.json`, JSON.stringify(r.scene));
  console.log(name, r.scene.manifest.objects.length, "objects · spawn", r.scene.manifest.spawn.join(","));
}
