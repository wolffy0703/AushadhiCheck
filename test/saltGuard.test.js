"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { analyzeRegimen } = require("../src/lib/saltGuard.js");

const tablet = (id, brandName, frequencyPerDay, doseAmount = 1) => ({ id, brandName, frequencyPerDay, dose: { amount: doseAmount, unit: "tablet" } });

test("duplicate alert spans distinct brand names and reports combined mg and provenance", () => {
  const result = analyzeRegimen([tablet("dolo", "Dolo 650", 2), tablet("combiflam", "Combiflam", 3)], { patientAgeYears: 60 });
  const alert = result.alerts.find((item) => item.kind === "duplicate_active_ingredient");
  assert.ok(alert);
  assert.equal(alert.ingredientId, "paracetamol");
  assert.deepEqual(alert.medicineEntryIds, ["dolo", "combiflam"]);
  assert.equal(alert.plannedTotalMg, 2275);
  assert.ok(alert.sources.some((source) => source.brand === "Dolo 650"));
  assert.match(alert.explanation, /not a clinical clearance/i);
});

test("taper-aware cumulative amount uses the explicitly current phase", () => {
  const result = analyzeRegimen([{
    id: "tapered-dolo",
    brandName: "Dolo 650",
    currentDayNumber: 2,
    taperPhases: [
      { days: 1, dosePerIntake: 2, frequencyPerDay: 2 },
      { days: 3, dosePerIntake: 1, frequencyPerDay: 3 }
    ],
    doseUnit: "tablet"
  }], { patientAgeYears: 60 });
  assert.equal(result.totals.find((item) => item.ingredientId === "paracetamol").totalMg, 1950);
});

test("paracetamol threshold is scoped to explicit adult context and aggregates combinations", () => {
  const regimen = [tablet("dolo", "Dolo 650", 4), tablet("combiflam", "Combiflam", 5)];
  const adult = analyzeRegimen(regimen, { patientAgeYears: 60 });
  const threshold = adult.alerts.find((item) => item.kind === "daily_reference_limit");
  assert.ok(threshold);
  assert.equal(threshold.plannedTotalMg, 4225);
  assert.equal(threshold.referenceMaximumMg, 4000);
  assert.match(threshold.referenceScope, /not individualized/i);
  assert.match(threshold.referenceUrl, /^https:/);

  for (const options of [{}, { patientAgeYears: 17 }, { patientAgeYears: 8 }]) {
    const scoped = analyzeRegimen(regimen, options);
    assert.equal(scoped.alerts.some((item) => item.kind === "daily_reference_limit"), false);
    assert.ok(scoped.alerts.some((item) => item.kind === "cannot_verify"));
  }
});

test("salts without a configured universal ceiling do not invent a threshold", () => {
  const result = analyzeRegimen([tablet("sumo", "Sumo", 1)], { patientAgeYears: 60 });
  assert.equal(result.alerts.length, 0);
  assert.equal(result.totals.find((item) => item.ingredientId === "nimesulide").totalMg, 100);
  assert.equal(result.totals.find((item) => item.ingredientId === "paracetamol").totalMg, 325);
});

test("clean known non-threshold regimen has zero alerts and unresolved items", () => {
  const result = analyzeRegimen([tablet("telma", "Telma 40", 1)], { patientAgeYears: 72 });
  assert.deepEqual(result.alerts, []);
  assert.deepEqual(result.unresolved, []);
  assert.equal(result.totals[0].totalMg, 40);
});

test("missing dose, unknown brand, bad units, and malformed rows remain unresolved", () => {
  const result = analyzeRegimen([
    { id: "missing", brandName: "Dolo 650", frequencyPerDay: 2 },
    { id: "unknown", brandName: "Mystery 100", frequencyPerDay: 1, dose: { amount: 1, unit: "tablet" } },
    { id: "bad-unit", brandName: "Dolo 650", frequencyPerDay: 1, dose: { amount: 1, unit: "mL" } },
    null
  ], { patientAgeYears: 40 });
  assert.ok(result.alerts.some((item) => item.kind === "cannot_verify"));
  assert.equal(result.unresolved.length, 4);
  assert.ok(result.alerts.some((item) => item.kind === "cannot_verify"));
  assert.equal(result.totals.find((item) => item.ingredientId === "paracetamol").complete, false);
});

test("same inputs produce deterministic results", () => {
  const input = [tablet("one", "Dolo 650", 2), tablet("two", "Crocin 650", 1)];
  assert.deepEqual(analyzeRegimen(input, { patientAgeYears: 60 }), analyzeRegimen(input, { patientAgeYears: 60 }));
});
