"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { buildDailySchedule } = require("../src/lib/doseScheduler.js");

const profile = {
  timezone: "Asia/Kolkata",
  routine: { wake: "06:00", breakfast: "07:30", lunch: "12:15", dinner: "19:00", sleep: "21:30" }
};
const med = (id, mealRule, extra = {}) => ({ id, displayName: id, frequencyPerDay: 1, dose: { amount: 1, unit: "tablet", mealRule }, ...extra });

test("meal rules schedule around a custom household routine", () => {
  const result = buildDailySchedule([
    med("empty", "EMPTY_STOMACH"),
    med("before", "BEFORE_FOOD"),
    med("after", "AFTER_FOOD"),
    med("with", "WITH_FOOD"),
    med("bed", "BEDTIME")
  ], profile);
  assert.deepEqual(result.conflicts, []);
  assert.deepEqual(result.unresolved, []);
  const byId = Object.fromEntries(result.slots.map((slot) => [slot.medicineEntryId, slot]));
  assert.equal(byId.empty.localTime, "06:45");
  assert.equal(byId.empty.mealAnchor, "breakfast");
  assert.equal(byId.before.localTime, "07:00");
  assert.equal(byId.after.localTime, "08:00");
  assert.equal(byId.with.localTime, "07:30");
  assert.equal(byId.bed.localTime, "21:30");
  assert.deepEqual(result.slots.map((slot) => slot.minuteOfDay), [...result.slots.map((slot) => slot.minuteOfDay)].sort((a, b) => a - b));
});

test("ANYTIME repeated doses respect spacing including the next daily cycle", () => {
  const result = buildDailySchedule([med("repeat", "ANYTIME", { frequencyPerDay: 2, minimumSpacingHours: 8 })], profile);
  assert.equal(result.slots.length, 2);
  const [first, second] = result.slots;
  assert.ok(second.minuteOfDay - first.minuteOfDay >= 8 * 60);
  assert.ok(first.minuteOfDay + 1440 - second.minuteOfDay >= 8 * 60);
});

test("fixed-time overlap between medicines is reported", () => {
  const result = buildDailySchedule([
    med("one", "ANYTIME", { fixedLocalTimes: ["08:00"] }),
    med("two", "ANYTIME", { fixedLocalTimes: ["08:00"] })
  ], profile);
  assert.equal(result.slots.length, 2);
  assert.ok(result.conflicts.some((item) => item.kind === "overlapping_time" && item.localTime === "08:00"));
});

test("impossible spacing and fixed-time count mismatch report conflicts without dropping the reason", () => {
  const impossible = buildDailySchedule([med("tight", "ANYTIME", { frequencyPerDay: 2, minimumSpacingHours: 16 })], profile);
  assert.equal(impossible.slots.length, 0);
  assert.ok(impossible.conflicts.some((item) => item.kind === "unsatisfied_schedule"));
  const count = buildDailySchedule([med("fixed-count", "ANYTIME", { frequencyPerDay: 2, fixedLocalTimes: ["08:00"] })], profile);
  assert.ok(count.conflicts.some((item) => item.kind === "fixed_time_count_mismatch"));
});

test("invalid routines, timezone, rules, and malformed medicine rows stay unresolved", () => {
  assert.equal(buildDailySchedule([med("x", "ANYTIME")], { routine: { wake: "22:00", breakfast: "08:00", lunch: "12:00", dinner: "18:00", sleep: "23:00" } }).conflicts[0].kind, "invalid_profile_order");
  assert.equal(buildDailySchedule([med("x", "ANYTIME")], { ...profile, timezone: "Invalid/Zone" }).unresolved[0].kind, "invalid_timezone");
  const invalid = buildDailySchedule([med("x", "UNKNOWN_RULE"), null], profile);
  assert.equal(invalid.unresolved.length, 2);
  assert.equal(buildDailySchedule([med("x", "ANYTIME")], { ...profile, routine: { ...profile.routine, wake: "25:00" } }).conflicts[0].kind, "invalid_profile_time");
});

test("bedtime at sleep and repeated daily schedule remain deterministic", () => {
  const input = [med("bedtime", "BEDTIME")];
  const first = buildDailySchedule(input, profile);
  assert.equal(first.slots[0].localTime, profile.routine.sleep);
  assert.deepEqual(first, buildDailySchedule(input, profile));
});
