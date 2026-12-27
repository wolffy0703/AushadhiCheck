"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateCourseAndStock } = require("../src/lib/taperEngine.js");

test("fixed daily course projects current day, remaining amount, and end date", () => {
  const result = evaluateCourseAndStock({ courseStartDate: "2026-04-01", courseDays: 5, dosePerIntake: 1, frequencyPerDay: 3, inventory: { currentUnits: 12 } }, "2026-04-03");
  assert.equal(result.status, "active");
  assert.equal(result.currentDayNumber, 3);
  assert.equal(result.remainingCourseTablets, 9);
  assert.equal(result.endDate, "2026-04-05");
  assert.equal(result.activePhaseDosePerIntake, 1);
  assert.equal(result.activePhaseFrequencyPerDay, 3);
});

test("multi-phase taper transitions by explicit date and computes remaining units", () => {
  const result = evaluateCourseAndStock({
    courseStartDate: "2026-04-01",
    taperPhases: [
      { days: 2, dosePerIntake: 2, frequencyPerDay: 1 },
      { days: 2, dosePerIntake: 1, frequencyPerDay: 2 }
    ],
    inventory: { currentUnits: 8 }
  }, "2026-04-03");
  assert.equal(result.currentDayNumber, 3);
  assert.equal(result.currentPhaseIndex, 1);
  assert.equal(result.activePhaseDosePerIntake, 1);
  assert.equal(result.activePhaseFrequencyPerDay, 2);
  assert.equal(result.remainingCourseTablets, 4);
  assert.equal(result.endDate, "2026-04-04");
});

test("completed course after final day has no active dose or remaining course amount", () => {
  const result = evaluateCourseAndStock({ courseStartDate: "2026-04-01", courseDays: 3, dosePerIntake: 1, frequencyPerDay: 2 }, "2026-04-04");
  assert.equal(result.status, "completed");
  assert.equal(result.currentDayNumber, 4);
  assert.equal(result.activePhaseDosePerIntake, null);
  assert.equal(result.remainingCourseTablets, 0);
});

test("strip depletion date follows changing taper consumption exactly", () => {
  const result = evaluateCourseAndStock({
    courseStartDate: "2026-04-01",
    taperPhases: [
      { days: 2, dosePerIntake: 1, frequencyPerDay: 2 },
      { days: 3, dosePerIntake: 0.5, frequencyPerDay: 2 }
    ],
    inventory: { currentUnits: 4 }
  }, "2026-04-01");
  assert.equal(result.projectedStripDepletionDate, "2026-04-03");
  assert.equal(result.daysOfStockRemaining, 2);
  assert.equal(result.lowStockRefillWarning, true);
});

test("low-stock warning is inclusive at three days and false above three", () => {
  const course = { courseStartDate: "2026-04-01", courseDays: 10, dosePerIntake: 1, frequencyPerDay: 1 };
  const atThree = evaluateCourseAndStock({ ...course, inventory: { currentUnits: 3 } }, "2026-04-01");
  const aboveThree = evaluateCourseAndStock({ ...course, inventory: { currentUnits: 4 } }, "2026-04-01");
  assert.equal(atThree.daysOfStockRemaining, 3);
  assert.equal(atThree.lowStockRefillWarning, true);
  assert.equal(aboveThree.daysOfStockRemaining, 4);
  assert.equal(aboveThree.lowStockRefillWarning, false);
});

test("invalid, missing, gap, and overlap phase inputs do not produce a course result", () => {
  assert.equal(evaluateCourseAndStock({}, "2026-04-01").status, "unresolved");
  assert.equal(evaluateCourseAndStock({ courseStartDate: "2026-02-30", courseDays: 1, dosePerIntake: 1, frequencyPerDay: 1 }, "2026-04-01").status, "unresolved");
  const gap = evaluateCourseAndStock({ courseStartDate: "2026-04-01", taperPhases: [{ startDate: "2026-04-01", endDateInclusive: "2026-04-01", days: 1, dosePerIntake: 1, frequencyPerDay: 1 }, { startDate: "2026-04-03", endDateInclusive: "2026-04-03", days: 1, dosePerIntake: 1, frequencyPerDay: 1 }] }, "2026-04-01");
  const overlap = evaluateCourseAndStock({ courseStartDate: "2026-04-01", taperPhases: [{ startDate: "2026-04-01", endDateInclusive: "2026-04-02", days: 2, dosePerIntake: 1, frequencyPerDay: 1 }, { startDate: "2026-04-02", endDateInclusive: "2026-04-03", days: 2, dosePerIntake: 1, frequencyPerDay: 1 }] }, "2026-04-01");
  assert.equal(gap.issues[0].kind, "phase_gap");
  assert.equal(overlap.issues[0].kind, "phase_overlap");
});

test("invalid reference date and unknown stock stay unresolved or unprojected", () => {
  assert.equal(evaluateCourseAndStock({ courseStartDate: "2026-04-01", courseDays: 1, dosePerIntake: 1, frequencyPerDay: 1 }, "not-a-date").issues[0].kind, "invalid_reference_date");
  const noStock = evaluateCourseAndStock({ courseStartDate: "2026-04-01", courseDays: 2, dosePerIntake: 1, frequencyPerDay: 1 }, "2026-04-01");
  assert.equal(noStock.projectedStripDepletionDate, null);
  assert.equal(noStock.lowStockRefillWarning, false);
});
