(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.AushadhiDoseScheduler = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const DEFAULTS = { wake: "07:00", breakfast: "08:30", lunch: "13:30", dinner: "20:30", sleep: "22:30" };
  const MINUTE = 60;
  const pad = (n) => String(n).padStart(2, "0");
  function parseTime(value) {
    if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
    const [h, m] = value.split(":").map(Number);
    return h * 60 + m;
  }
  function formatTime(minute) {
    const normalized = ((minute % 1440) + 1440) % 1440;
    return `${pad(Math.floor(normalized / 60))}:${pad(normalized % 60)}`;
  }
  function normalizeRule(value) {
    const text = String(value || "ANYTIME").toUpperCase().replace(/[\s-]+/g, "_");
    const aliases = { EMPTY_STOMACH: "EMPTY_STOMACH", EMPTY: "EMPTY_STOMACH", BEFORE_FOOD: "BEFORE_FOOD", BEFORE: "BEFORE_FOOD", AFTER_FOOD: "AFTER_FOOD", AFTER: "AFTER_FOOD", WITH_FOOD: "WITH_FOOD", BEDTIME: "BEDTIME", ANYTIME: "ANYTIME", NONE: "ANYTIME" };
    return aliases[text] || null;
  }
  function minuteCandidates(rule, routine) {
    const meals = ["breakfast", "lunch", "dinner"].map((name) => ({ name, at: routine[name] })).filter((x) => x.at !== null);
    if (rule === "EMPTY_STOMACH") return meals.map((meal) => ({ time: meal.at - 45, anchor: meal.name, offset: -45 })).filter((x) => x.time >= routine.wake && x.time < routine.sleep);
    if (rule === "BEFORE_FOOD") return meals.map((meal) => ({ time: meal.at - 30, anchor: meal.name, offset: -30 })).filter((x) => x.time >= routine.wake && x.time < routine.sleep);
    if (rule === "AFTER_FOOD") return meals.map((meal) => ({ time: meal.at + 30, anchor: meal.name, offset: 30 })).filter((x) => x.time >= routine.wake && x.time < routine.sleep);
    if (rule === "WITH_FOOD") return meals.map((meal) => ({ time: meal.at, anchor: meal.name, offset: 0 }));
    if (rule === "BEDTIME") return [{ time: routine.sleep, anchor: null, offset: 0 }];
    const span = routine.sleep - routine.wake;
    const candidates = [];
    for (let time = routine.wake; time <= routine.sleep; time += 30) candidates.push({ time, anchor: null, offset: 0 });
    if (candidates[candidates.length - 1]?.time !== routine.sleep) candidates.push({ time: routine.sleep, anchor: null, offset: 0 });
    return candidates;
  }
  function getDoseCount(medicine) {
    const raw = medicine.frequencyPerDay ?? medicine.timesPerDay ?? medicine.dosesPerDay ?? medicine.schedule?.frequencyPerDay;
    if (raw === undefined || raw === null) return null;
    const value = Number(raw);
    return Number.isInteger(value) && value > 0 && value <= 12 ? value : null;
  }
  function buildDailySchedule(medicines, householdProfile = {}) {
    householdProfile = householdProfile && typeof householdProfile === "object" ? householdProfile : {};
    const supplied = householdProfile.routine || householdProfile;
    const routine = {};
    for (const key of Object.keys(DEFAULTS)) {
      const parsed = parseTime(supplied[key] ?? DEFAULTS[key]);
      if (parsed === null) return { slots: [], conflicts: [{ kind: "invalid_profile_time", field: key, value: supplied[key] }], unresolved: [], disclaimer: disclaimer() };
      routine[key] = parsed;
    }
    if (routine.wake >= routine.sleep || !(routine.wake < routine.breakfast && routine.breakfast < routine.lunch && routine.lunch < routine.dinner && routine.dinner < routine.sleep)) {
      return { slots: [], conflicts: [{ kind: "invalid_profile_order", reason: "Routine times must be ordered from wake through sleep for this daily scheduler." }], unresolved: [], disclaimer: disclaimer() };
    }
    try { new Intl.DateTimeFormat("en", { timeZone: householdProfile.timezone || "Asia/Kolkata" }); }
    catch { return { slots: [], conflicts: [], unresolved: [{ kind: "invalid_timezone", value: householdProfile.timezone }], disclaimer: disclaimer() }; }
    const slots = [];
    const conflicts = [];
    const unresolved = [];
    for (const [index, medicine] of (Array.isArray(medicines) ? medicines : []).entries()) {
      if (!medicine || typeof medicine !== "object") {
        unresolved.push({ medicine: `Medicine ${index + 1}`, reason: "Medicine entry is malformed." });
        continue;
      }
      const name = medicine.displayName || medicine.brandName || medicine.name || `Medicine ${index + 1}`;
      const count = getDoseCount(medicine);
      const dose = medicine.dose || {};
      const doseAmount = dose.amount ?? medicine.dosePerIntake ?? medicine.doseAmount ?? null;
      const doseUnit = dose.unit || medicine.doseUnit || null;
      const normalizedDoseUnit = String(doseUnit || "").toLowerCase();
      const doseUnitValid = ["tablet", "tablets", "capsule", "capsules", "ml", "mg", "unit", "units"].includes(normalizedDoseUnit);
      const rule = normalizeRule(dose.mealRule || medicine.mealRule || medicine.foodTiming || "ANYTIME");
      const minSpacingHours = Number(medicine.minimumSpacingHours ?? medicine.schedule?.minimumSpacingHours ?? 0);
      if (count === null || !rule || !Number.isFinite(minSpacingHours) || minSpacingHours < 0) {
        unresolved.push({ medicineId: medicine.id || null, medicine: name, reason: "Frequency, meal rule, or minimum spacing is missing or invalid." });
        continue;
      }
      const fixed = medicine.fixedLocalTimes || medicine.schedule?.fixedLocalTimes || [];
      if (!Array.isArray(fixed)) {
        unresolved.push({ medicineId: medicine.id || null, medicine: name, reason: "Fixed local times must be an array." });
        continue;
      }
      let candidates;
      if (fixed.length) {
        if (fixed.length !== count) {
          conflicts.push({ kind: "fixed_time_count_mismatch", medicineId: medicine.id || null, medicine: name, requiredDoses: count, fixedTimeCount: fixed.length, reason: "The fixed local-time count does not match the explicitly entered daily frequency." });
          continue;
        }
        candidates = fixed.map((time) => ({ time: parseTime(time), anchor: null, offset: 0, fixed: true }));
        if (candidates.some((candidate) => candidate.time === null)) {
          unresolved.push({ medicineId: medicine.id || null, medicine: name, reason: "One or more fixed local times are invalid." });
          continue;
        }
      } else candidates = minuteCandidates(rule, routine);
      candidates = candidates.filter((candidate) => candidate.time >= routine.wake && candidate.time <= routine.sleep);
      const spacing = minSpacingHours * MINUTE;
      const chosen = [];
      function search(startIndex) {
        if (chosen.length === count) {
          if (count === 1) return spacing <= 1440;
          return chosen[0].time + 1440 - chosen[chosen.length - 1].time >= spacing;
        }
        for (let i = startIndex; i < candidates.length; i += 1) {
          const candidate = candidates[i];
          if (chosen.every((prior) => candidate.time !== prior.time && Math.abs(candidate.time - prior.time) >= spacing)) {
            chosen.push(candidate);
            if (search(i + 1)) return true;
            chosen.pop();
          }
        }
        return false;
      }
      if (!search(0)) {
        conflicts.push({ kind: "unsatisfied_schedule", medicineId: medicine.id || null, medicine: name, requiredDoses: count, availableCandidates: candidates.map((c) => formatTime(c.time)), minimumSpacingHours: minSpacingHours, reason: candidates.length < count ? "Not enough timing candidates satisfy the entered meal/routine constraints." : "No candidate combination satisfies the minimum spacing." });
        continue;
      }
      chosen.forEach((candidate, doseIndex) => slots.push({
        schemaVersion: 1,
        id: `${medicine.id || `medicine-${index + 1}`}-dose-${doseIndex + 1}`,
        medicineEntryId: medicine.id || null,
        medicineName: name,
        localTime: formatTime(candidate.time),
        minuteOfDay: candidate.time,
        timezone: householdProfile.timezone || "Asia/Kolkata",
        doseAmount,
        doseUnit,
        mealRule: rule,
        mealAnchor: candidate.anchor,
        minimumSpacingHours: minSpacingHours,
        status: typeof doseAmount === "number" && Number.isFinite(doseAmount) && doseAmount > 0 && doseUnitValid ? "scheduled" : "unresolved",
        issues: typeof doseAmount !== "number" || !Number.isFinite(doseAmount) || doseAmount <= 0
          ? [{ kind: doseAmount === null ? "dose_amount_missing" : "dose_amount_invalid", message: "Time is placed from entered frequency and food rule, but dose amount is missing or invalid." }]
          : doseUnitValid ? [] : [{ kind: "dose_unit_missing_or_invalid", message: "Time is placed from entered timing constraints, but dose unit is missing or unresolved." }]
      }));
    }
    slots.sort((a, b) => a.minuteOfDay - b.minuteOfDay || String(a.medicineName).localeCompare(String(b.medicineName)));
    for (let i = 1; i < slots.length; i += 1) {
      if (slots[i].minuteOfDay === slots[i - 1].minuteOfDay) conflicts.push({ kind: "overlapping_time", slotIds: [slots[i - 1].id, slots[i].id], localTime: slots[i].localTime, reason: "Two scheduled items share a local time; caregiver review may be needed." });
    }
    return { schemaVersion: 1, timezone: householdProfile.timezone || "Asia/Kolkata", slots, conflicts, unresolved, disclaimer: disclaimer() };
  }
  function disclaimer() { return "Informational organizer only; follow the prescriber’s instructions. Confirm uncertainties with a qualified professional. Do not use this schedule to change treatment."; }
  return { buildDailySchedule, DEFAULTS: { ...DEFAULTS } };
});
