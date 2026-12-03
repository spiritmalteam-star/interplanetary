import test from "node:test";
import assert from "node:assert/strict";
import { destructiveVerdict as v } from "../../scripts/destructive-guard-lib.mjs";

test("local targets pass", () => {
  assert.equal(v("file:./dev.db").ok, true);
  assert.equal(v("postgresql://u:p@localhost:5432/x").ok, true);
  assert.equal(v("postgresql://u:p@127.0.0.1/x").ok, true);
});
test("remote hosts are refused without exact confirmation", () => {
  const url = "postgresql://u:p@ep-prod.neon.tech/db";
  assert.equal(v(url).ok, false);
  assert.equal(v(url, "other.host").ok, false);
  assert.equal(v(url, "EP-PROD.neon.tech").ok, true);
});
test("missing or garbage URLs are refused", () => {
  assert.equal(v("").ok, false);
  assert.equal(v(undefined).ok, false);
  assert.equal(v("not a url").ok, false);
});
test("the refusal never echoes credentials", () => assert.doesNotMatch(JSON.stringify(v("postgresql://user:secret@prod.example.com/db")), /secret/));
