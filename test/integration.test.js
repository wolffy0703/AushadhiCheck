"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const database = require("../src/lib/saltDatabase.js");
const guard = require("../src/lib/saltGuard.js");
const scheduler = require("../src/lib/doseScheduler.js");
const taper = require("../src/lib/taperEngine.js");
const { generateFridgeChartSVG, generateICS } = require("../src/lib/exportGenerators.js");

function fromPreset(brand, displayName, dose, frequency, mealRule) {
  const reference = database.lookupBrand(brand);
  assert.ok(reference, `preset product is present in curated demo data: ${brand}`);
  return {
    id: `demo-${brand.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    displayName,
    brandName: reference.brand,
    activeIngredients: reference.ingredients.map((ingredient) => ({
      ingredientId: ingredient.id,
      displayName: ingredient.name,
      strength: { value: ingredient.amountPerUnit, unit: ingredient.unit, basis: "per_unit" }
    })),
    dose: { amount: dose, unit: "tablet", mealRule },
    dosePerIntake: dose,
    doseUnit: "tablet",
    frequencyPerDay: frequency,
    minimumSpacingHours: frequency > 1 ? 4 : 0,
    mealRule
  };
}

test("caregiver flow connects presets, safety review, schedule, taper stock, SVG, and calendar", () => {
  // Mirrors the one-click synthetic Elder Post-Fever Overlap Demo and then adds a third product.
  const medicines = [
    fromPreset("Dolo 650", "Dolo 650", 1, 4, "ANYTIME"),
    fromPreset("Combiflam", "Combiflam", 1, 3, "WITH_FOOD"),
    fromPreset("Crocin 650", "Crocin 650", 1, 1, "BEFORE_FOOD")
  ];
  const phasedCourse = {
    id: "demo-taper-course",
    displayName: "Synthetic taper course",
    activeIngredients: [{ ingredientId: "example-synthetic-salt", displayName: "Synthetic demonstration ingredient", strength: { value: 10, unit: "mg", basis: "per_unit" } }],
    dose: { amount: 2, unit: "tablet", mealRule: "AFTER_FOOD" },
    dosePerIntake: 2,
    doseUnit: "tablet",
    frequencyPerDay: 2,
    minimumSpacingHours: 8,
    mealRule: "AFTER_FOOD",
    courseStartDate: "2026-04-01",
    taperPhases: [
      { days: 3, dosePerIntake: 2, frequencyPerDay: 2 },
      { days: 3, dosePerIntake: 1, frequencyPerDay: 2 },
      { days: 3, dosePerIntake: 0.5, frequencyPerDay: 2 }
    ],
    inventory: { currentUnits: 10, unit: "tablet" }
  };
  medicines.push(phasedCourse);

  const saltResult = guard.analyzeRegimen(medicines, { patientAgeYears: 60 });
  assert.ok(saltResult.alerts.some((alert) => alert.kind === "duplicate_active_ingredient" && alert.ingredientId === "paracetamol"));
  assert.ok(saltResult.alerts.some((alert) => alert.ingredientId === "paracetamol" && alert.plannedTotalMg >= 4000));

  const routine = { wake: "07:00", breakfast: "08:30", lunch: "13:30", dinner: "20:30", sleep: "22:30" };
  const scheduleResult = scheduler.buildDailySchedule(medicines, { routine, timezone: "Asia/Kolkata" });
  assert.ok(scheduleResult.slots.length >= 6);
  assert.ok(scheduleResult.slots.some((slot) => slot.mealRule === "BEFORE_FOOD" && slot.localTime === "08:00"));
  assert.ok(scheduleResult.slots.every((slot) => slot.status === "scheduled"));

  const stock = taper.evaluateCourseAndStock(phasedCourse, "2026-04-01");
  assert.equal(stock.status, "active");
  assert.equal(stock.currentDayNumber, 1);
  assert.equal(stock.remainingCourseTablets, 21);
  assert.equal(stock.lowStockRefillWarning, true);
  assert.ok(stock.projectedStripDepletionDate);

  const generatedAt = "2026-04-01T07:00:00Z";
  const svg = generateFridgeChartSVG("Synthetic caregiver household", scheduleResult, [...saltResult.alerts, ...saltResult.unresolved], [{ ...stock, medicineName: phasedCourse.displayName }], generatedAt);
  assert.match(svg, /^<svg\b/);
  assert.match(svg, /not medical advice or clinical approval/i);
  assert.match(svg, /Duplicate Active Salt Alert/);
  assert.match(svg, /Synthetic taper course/);
  assert.match(svg, /08:00/);

  const ics = generateICS("Synthetic caregiver household", { ...scheduleResult, startDate: "2026-04-01", generatedAt, timezone: "Asia/Kolkata" }, 7);
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTAMP:20260401T070000Z/);
  assert.match(ics, /DTSTART:20260401T080000/);
  assert.match(ics, /not medical advice/i);
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, scheduleResult.slots.length);
  assert.match(ics, /END:VCALENDAR\r\n$/);
});
