(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.AushadhiLocalState = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  function isValidPlan(value) {
    if (!isObject(value) || value.schemaVersion !== 1 || !isObject(value.profile) || !Array.isArray(value.medicines)) return false;
    if (value.referenceDate !== undefined && (typeof value.referenceDate !== "string" || !datePattern.test(value.referenceDate))) return false;
    const profile = value.profile;
    if (profile.displayLabel !== undefined && typeof profile.displayLabel !== "string") return false;
    if (profile.timezone !== undefined && typeof profile.timezone !== "string") return false;
    if (profile.adultReferenceContext !== undefined && typeof profile.adultReferenceContext !== "boolean") return false;
    if (profile.routine !== undefined && (!isObject(profile.routine) || Object.values(profile.routine).some((time) => typeof time !== "string"))) return false;
    return value.medicines.every((medicine) => {
      if (!isObject(medicine) || typeof medicine.id !== "string" || typeof medicine.displayName !== "string" || !medicine.displayName.trim()) return false;
      if (medicine.activeIngredients !== undefined && (!Array.isArray(medicine.activeIngredients) || medicine.activeIngredients.some((ingredient) => !isObject(ingredient)))) return false;
      if (medicine.dose !== undefined && medicine.dose !== null && !isObject(medicine.dose)) return false;
      if (medicine.taperPhases !== undefined && !Array.isArray(medicine.taperPhases)) return false;
      if (medicine.inventory !== undefined && medicine.inventory !== null && !isObject(medicine.inventory)) return false;
      return true;
    });
  }

  function readPlan(storage, key, defaultState) {
    if (!storage || typeof storage.getItem !== "function") return { state: defaultState, issue: "Browser storage is unavailable. The plan is in memory only." };
    let raw;
    try { raw = storage.getItem(key); }
    catch { return { state: defaultState, issue: "Browser storage could not be read. Import a backup or delete the local plan before saving again." }; }
    if (raw === null || raw === undefined) return { state: defaultState, issue: null };
    let parsed;
    try { parsed = JSON.parse(raw); }
    catch { return { state: defaultState, issue: "Saved plan data is corrupted and was left untouched. Import a backup or delete local data to continue." }; }
    if (!isValidPlan(parsed)) return { state: defaultState, issue: "Saved plan data has an unsupported or incomplete shape and was left untouched. Import a backup or delete local data to continue." };
    return { state: parsed, issue: null };
  }

  function writePlan(storage, key, state) {
    if (!isValidPlan(state)) return { ok: false, issue: "Plan structure is invalid; it was not saved." };
    if (!storage || typeof storage.setItem !== "function") return { ok: false, issue: "Browser storage is unavailable; export a local backup." };
    try {
      storage.setItem(key, JSON.stringify(state));
      return { ok: true, issue: null };
    } catch {
      return { ok: false, issue: "Browser storage could not save this plan; export a local backup." };
    }
  }

  function clearPlan(storage, key) {
    if (!storage || typeof storage.removeItem !== "function") return { ok: false, issue: "Browser storage is unavailable; saved data could not be deleted." };
    try {
      storage.removeItem(key);
      return { ok: true, issue: null };
    } catch {
      return { ok: false, issue: "Browser storage could not delete the saved plan." };
    }
  }

  return { isValidPlan, readPlan, writePlan, clearPlan };
});
