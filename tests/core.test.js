import { test } from "node:test";
import assert from "node:assert/strict";
import { GRACE_MS, folderName, spaceIdOf, orphans } from "../mods/project-notes/core.js";

const local = [{ name: null, layout: "ready" }];
const run = (over, missing, now) =>
  orphans({ folders: ["sp2"], spaces: [{ id: "sp1", machine: null }], machines: local, missing, now, ...over });
const twice = (over) => {
  const missing = new Map();
  run(over, missing, 0);
  return run(over, missing, GRACE_MS);
};

test("folder names are safe and reversible", () => {
  assert.equal(folderName("box/sp1"), "box%2Fsp1");
  assert.equal(spaceIdOf(folderName("box/sp1")), "box/sp1");
  assert.throws(() => folderName(".."));
  assert.throws(() => folderName(""));
});

test("a closed space's notes go after the grace period, not before", () => {
  const missing = new Map();
  assert.deepEqual(run({}, missing, 0), []);
  assert.deepEqual(run({}, missing, GRACE_MS - 1), []);
  assert.deepEqual(run({}, missing, GRACE_MS), ["sp2"]);
});

test("open spaces are kept", () => {
  assert.deepEqual(twice({ folders: ["sp1"] }), []);
});

test("nothing is deleted while the space list is loading, unavailable or empty", () => {
  assert.deepEqual(twice({ machines: [{ name: null, layout: "loading" }] }), []);
  assert.deepEqual(twice({ machines: [{ name: null, layout: "unavailable" }] }), []);
  assert.deepEqual(twice({ spaces: [] }), []);
});

test("an offline or removed machine keeps its notes", () => {
  assert.deepEqual(twice({ folders: ["box%2Fsp2"] }), []);
});

test("a space that comes back restarts the clock", () => {
  const missing = new Map();
  run({}, missing, 0);
  run({ spaces: [{ id: "sp2", machine: null }] }, missing, 1);
  assert.deepEqual(run({}, missing, GRACE_MS), []);
});
