"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const database = require("../src/lib/saltDatabase.js");
const { analyzeRegimen } = require("../src/lib/saltGuard.js");
const { buildDailySchedule } = require("../src/lib/doseScheduler.js");
const { evaluateCourseAndStock } = require("../src/lib/taperEngine.js");
const { generateFridgeChartSVG, generateICS } = require("../src/lib/exportGenerators.js");

test("salt database is curated, searchable, and case-insensitive", () => {
  assert.ok(database.listKnownBrands().length >= 25);
  assert.equal(database.lookupBrand("dOlO 650").id, "dolo-650");
  assert.equal(database.lookupBrand("Dolo"), null);
  assert.equal(database.lookupBrand("Telma-H"), null);
  assert.equal(database.lookupBrand("Telma-H 40/12.5").ingredients[1].id, "hydrochlorothiazide");
  assert.equal(database.lookupBrand("not a medicine"), null);
});

test("salt guard detects duplicate paracetamol and scoped threshold exceedance", () => {
  const result = analyzeRegimen([
    { id: "a", brandName: "Dolo 650", dailyDoseCount: 4, dose: { amount: 1, unit: "tablet" } },
    { id: "b", brandName: "Crocin 650", dailyDoseCount: 3, dose: { amount: 1, unit: "tablet" } }
  ], { patientAgeYears: 60 });
  assert.ok(result.alerts.some((alert) => alert.kind === "duplicate_active_ingredient"));
  const threshold = result.alerts.find((alert) => alert.kind === "daily_reference_limit");
  assert.equal(threshold.plannedTotalMg, 4550);
  assert.match(threshold.referenceScope, /not individualized/);
});

test("salt guard leaves unknown and missing dose details unresolved", () => {
  const result = analyzeRegimen([{ displayName: "Uncatalogued brand", dailyDoseCount: 1 }]);
  assert.equal(result.unresolved.length, 1);
  const incomplete = analyzeRegimen([{ brandName: "Dolo 650", dailyDoseCount: 2 }]);
  assert.ok(incomplete.alerts.some((alert) => alert.kind === "cannot_verify"));
  const noAge = analyzeRegimen([{ brandName: "Dolo 650", dailyDoseCount: 8, dose: { amount: 1, unit: "tablet" } }]);
  assert.ok(noAge.alerts.some((alert) => alert.kind === "cannot_verify"));
  assert.equal(analyzeRegimen([null]).unresolved[0].kind, "cannot_verify");
});

test("salt guard uses the explicitly selected current taper phase", () => {
  const result = analyzeRegimen([{
    brandName: "Dolo 650",
    currentDayNumber: 4,
    taperPhases: [{ days: 3, dosePerIntake: 2, frequencyPerDay: 3 }, { days: 4, dosePerIntake: 1, frequencyPerDay: 2 }],
    doseUnit: "tablet"
  }], { patientAgeYears: 60 });
  assert.equal(result.totals[0].totalMg, 1300);
});

test("scheduler uses entered meal rules and preserves minimum spacing", () => {
  const result = buildDailySchedule([
    { id: "p", displayName: "Example PPI", frequencyPerDay: 1, mealRule: "EMPTY_STOMACH", dose: { amount: 1, unit: "capsule" } },
    { id: "x", displayName: "Example medicine", frequencyPerDay: 2, mealRule: "ANYTIME", minimumSpacingHours: 8, dose: { amount: 1, unit: "tablet" } }
  ], {});
  assert.equal(result.slots.find((slot) => slot.medicineEntryId === "p").localTime, "07:45");
  const repeated = result.slots.filter((slot) => slot.medicineEntryId === "x");
  assert.equal(repeated.length, 2);
  assert.ok(repeated[1].minuteOfDay - repeated[0].minuteOfDay >= 480);
});

test("scheduler reports impossible constraints instead of changing frequency", () => {
  const result = buildDailySchedule([{ id: "bad", frequencyPerDay: 4, mealRule: "BEDTIME", minimumSpacingHours: 8, dose: { amount: 1, unit: "tablet" } }], {});
  assert.equal(result.slots.length, 0);
  assert.equal(result.conflicts[0].kind, "unsatisfied_schedule");
  const fixedMismatch = buildDailySchedule([{ id: "fixed", frequencyPerDay: 2, fixedLocalTimes: ["08:00"], dose: { amount: 1, unit: "tablet" } }], {});
  assert.equal(fixedMismatch.conflicts[0].kind, "fixed_time_count_mismatch");
  const overnightSpacing = buildDailySchedule([{ id: "cycle", frequencyPerDay: 2, mealRule: "ANYTIME", minimumSpacingHours: 10, dose: { amount: 1, unit: "tablet" } }], {});
  assert.equal(overnightSpacing.slots.length, 2);
  assert.ok(1440 + overnightSpacing.slots[0].minuteOfDay - overnightSpacing.slots[1].minuteOfDay >= 600);
  assert.equal(buildDailySchedule([null], null).unresolved[0].reason, "Medicine entry is malformed.");
});

test("taper projection respects explicit phases and computes remaining course", () => {
  const result = evaluateCourseAndStock({
    courseStartDate: "2026-01-01",
    taperPhases: [
      { days: 3, dosePerIntake: 2, frequencyPerDay: 2 },
      { days: 3, dosePerIntake: 1, frequencyPerDay: 2 },
      { days: 3, dosePerIntake: 0.5, frequencyPerDay: 2 }
    ],
    inventory: { currentUnits: 4 }
  }, "2026-01-04");
  assert.equal(result.currentDayNumber, 4);
  assert.equal(result.activePhaseDosePerIntake, 1);
  assert.equal(result.remainingCourseTablets, 9);
  assert.equal(result.projectedStripDepletionDate, "2026-01-06");
  assert.equal(result.lowStockRefillWarning, true);
});

test("taper rejects missing frequency or invalid dates", () => {
  assert.equal(evaluateCourseAndStock({ courseDays: 5, dosePerIntake: 1, frequencyPerDay: 1 }, "2026-02-30").status, "unresolved");
  assert.equal(evaluateCourseAndStock({ courseStartDate: "2026-01-01", taperPhases: [{ days: 3, dosePerIntake: 1 }] }, "2026-01-01").status, "unresolved");
  const gap = evaluateCourseAndStock({ courseStartDate: "2026-01-01", taperPhases: [{ startDate: "2026-01-01", endDateInclusive: "2026-01-02", days: 2, dosePerIntake: 1, frequencyPerDay: 1 }, { startDate: "2026-01-04", endDateInclusive: "2026-01-05", days: 2, dosePerIntake: 0.5, frequencyPerDay: 1 }] }, "2026-01-01");
  assert.equal(gap.issues[0].kind, "phase_gap");
});

test("export generators produce printable SVG and recurring RFC 5545 calendar", () => {
  const schedule = { startDate: "2026-01-01", generatedAt: "2026-01-01T07:00:00Z", slots: [{ id: "s1", localTime: "08:00", medicineName: "Example <medicine>", doseAmount: 1, doseUnit: "tablet", mealRule: "AFTER_FOOD" }] };
  const svg = generateFridgeChartSVG("Household", schedule, [], [], "2026-01-01T08:00:00Z");
  assert.match(svg, /width="1122" height="794"/);
  assert.match(svg, /not medical advice or clinical approval/i);
  assert.match(svg, /Example &lt;medicine&gt;/);
  assert.match(svg, /Generated: 2026-01-01T08:00:00Z/);
  const ics = generateICS("Private Label", schedule, 7);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /RRULE:FREQ=DAILY;COUNT=7/);
  assert.doesNotMatch(ics, /Private Label/);
  assert.match(ics, /not medical advice/i);
});
