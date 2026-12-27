"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const localState = require("../public/js/localState.js");

function validPlan() {
  return { schemaVersion: 1, referenceDate: "2026-04-01", profile: { routine: { wake: "07:00" } }, medicines: [] };
}

test("local state reads valid plans and leaves corrupt JSON untouched", () => {
  const values = new Map([["plan", "{broken"]]);
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const fallback = validPlan();
  const read = localState.readPlan(storage, "plan", fallback);
  assert.equal(read.state, fallback);
  assert.match(read.issue, /corrupted and was left untouched/i);
  assert.equal(values.get("plan"), "{broken");
});

test("local state rejects structurally malformed plans and handles storage exceptions", () => {
  const values = new Map([["plan", JSON.stringify({ ...validPlan(), medicines: [null] })]]);
  const storage = { getItem: (key) => values.get(key) ?? null };
  const read = localState.readPlan(storage, "plan", validPlan());
  assert.match(read.issue, /unsupported or incomplete shape/i);
  assert.equal(values.has("plan"), true);
  assert.match(localState.readPlan({ getItem() { throw new Error("blocked"); } }, "plan", validPlan()).issue, /could not be read/i);
});

test("local state validates writes and reports quota or clear failures", () => {
  const storage = { setItem() {}, removeItem() {} };
  assert.equal(localState.writePlan(storage, "plan", validPlan()).ok, true);
  assert.equal(localState.writePlan(storage, "plan", { schemaVersion: 1 }).ok, false);
  assert.equal(localState.clearPlan(storage, "plan").ok, true);
  assert.match(localState.writePlan({ setItem() { throw new Error("quota"); } }, "plan", validPlan()).issue, /could not save/i);
  assert.match(localState.clearPlan({ removeItem() { throw new Error("blocked"); } }, "plan").issue, /could not delete/i);
});
