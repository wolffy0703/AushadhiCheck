(function (root, factory) {
  const database = typeof module === "object" && module.exports ? require("./saltDatabase.js") : root.AushadhiSaltDatabase;
  const api = factory(database);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.AushadhiSaltGuard = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (database) {
  "use strict";

  function brandFor(medicine) {
    const query = medicine.brandName || medicine.displayName || medicine.name || medicine.brand || "";
    return database && database.lookupBrand(query);
  }

  function activePhaseFor(medicine) {
    const phases = medicine.taperPhases || medicine.course?.phases;
    if (!Array.isArray(phases) || !phases.length) return null;
    if (Number.isInteger(medicine.currentPhaseIndex) && phases[medicine.currentPhaseIndex]) return phases[medicine.currentPhaseIndex];
    const marked = phases.filter((phase) => phase.isCurrent === true);
    if (marked.length === 1) return marked[0];
    if (Number.isInteger(medicine.currentDayNumber) && medicine.currentDayNumber > 0) {
      let elapsed = 0;
      for (const phase of phases) {
        const days = Number(phase.days);
        if (Number.isInteger(days) && medicine.currentDayNumber <= elapsed + days) return phase;
        if (!Number.isInteger(days) || days <= 0) return null;
        elapsed += days;
      }
    }
    return null;
  }

  function dailyDoseCount(medicine) {
    const phase = activePhaseFor(medicine);
    if ((medicine.taperPhases || medicine.course?.phases) && !phase) return null;
    const explicit = Number(phase?.frequencyPerDay ?? medicine.dailyDoseCount ?? medicine.frequencyPerDay ?? medicine.timesPerDay ?? medicine.dosesPerDay ?? medicine.schedule?.frequencyPerDay);
    if (Number.isFinite(explicit) && explicit >= 0) return explicit;
    return null;
  }

  function mgPerAdministration(medicine, ingredient, ingredientCount) {
    const phase = activePhaseFor(medicine);
    const dose = medicine.dose || {};
    if (Number.isFinite(dose.amountMgPerAdministration) && ingredientCount === 1) {
      const total = Number(dose.amountMgPerAdministration);
      if (ingredient.mgPerUnit === null) return null;
      return total;
    }
    const rawAmount = phase?.dosePerIntake ?? phase?.doseAmount ?? dose.amount ?? medicine.dosePerIntake ?? medicine.doseAmount;
    if (rawAmount === undefined || rawAmount === null) return null;
    const amount = Number(rawAmount);
    const doseUnit = String(dose.unit || medicine.doseUnit || "").toLowerCase();
    if (!Number.isFinite(amount) || amount < 0) return null;
    if (["tablet", "tablets", "capsule", "capsules", "unit", "units"].includes(doseUnit)) {
      return ingredient.unit === "mg" ? amount * ingredient.mgPerUnit : null;
    }
    if (["mg", "milligram", "milligrams"].includes(doseUnit)) {
      return ingredient.unit === "mg" && ingredientCount === 1 ? amount : null;
    }
    return null;
  }

  function analyzeRegimen(medicines, options = {}) {
    const list = Array.isArray(medicines) ? medicines : [];
    options = options && typeof options === "object" ? options : {};
    const perSalt = new Map();
    const alerts = [];
    const unresolved = [];
    for (const [index, medicine] of list.entries()) {
      if (!medicine || typeof medicine !== "object") {
        unresolved.push({ kind: "cannot_verify", medicine: `Medicine ${index + 1}`, reason: "Medicine entry is malformed." });
        continue;
      }
      const name = medicine.displayName || medicine.brandName || medicine.name || `Medicine ${index + 1}`;
      const matched = brandFor(medicine);
      if (Array.isArray(medicine.activeIngredients) && medicine.activeIngredients.some((item) => !item || typeof item !== "object")) {
        unresolved.push({ kind: "cannot_verify", medicine: name, reason: "An active ingredient entry is malformed." });
        continue;
      }
      const ingredients = Array.isArray(medicine.activeIngredients) && medicine.activeIngredients.length
        ? medicine.activeIngredients.map((item) => ({
            id: item.ingredientId || item.id,
            name: item.displayName || item.name || item.ingredientId || item.id,
            mgPerUnit: item.strength?.unit === "mg" ? Number(item.strength.value) : (Number.isFinite(item.mgPerUnit) ? item.mgPerUnit : null),
            unit: item.strength?.unit || item.unit || "mg"
          }))
        : matched?.ingredients || null;
      if (!ingredients) {
        unresolved.push({ kind: "cannot_verify", medicine: name, reason: "Unknown brand or missing user-verified active ingredient and strength." });
        continue;
      }
      const doses = dailyDoseCount(medicine);
      if (doses === null) unresolved.push({ kind: "cannot_verify", medicine: name, reason: "Daily frequency is missing or no current taper phase was explicitly identified." });
      for (const ingredient of ingredients) {
        if (!ingredient.id || !Number.isFinite(ingredient.mgPerUnit) || ingredient.mgPerUnit <= 0 || ingredient.unit !== "mg") {
          unresolved.push({ kind: "cannot_verify", medicine: name, ingredient: ingredient.name, reason: "Ingredient identity, per-unit mg strength, or compatible units are unresolved." });
          continue;
        }
        const count = doses === null ? null : doses;
        const amount = count === null ? null : mgPerAdministration(medicine, ingredient, ingredients.length);
        const totalMg = amount === null ? null : amount * count;
        if (amount === null && count !== null) unresolved.push({ kind: "cannot_verify", medicine: name, ingredient: ingredient.name, reason: "Dose amount or compatible dose unit is missing or invalid; cumulative milligrams cannot be calculated." });
        const group = perSalt.get(ingredient.id) || { ingredientId: ingredient.id, ingredientName: ingredient.name, medicines: [], totalMg: 0, complete: true, maximums: [], sources: [], referenceContextUnresolved: false };
        group.medicines.push({ id: medicine.id || `medicine-${index + 1}`, name, totalMg });
        if (totalMg === null) group.complete = false;
        else group.totalMg += totalMg;
        const maximum = matched?.dailyMaxReferences?.[ingredient.id];
        if (maximum) {
          const age = Number(options.patientAgeYears);
          if (Number.isFinite(age) && age >= 18) group.maximums.push(maximum);
          else group.referenceContextUnresolved = true;
        }
        if (matched?.provenance?.url) group.sources.push({ brand: matched.brand, url: matched.provenance.url, checkedOn: matched.provenance.checkedOn });
        perSalt.set(ingredient.id, group);
      }
    }

    for (const group of perSalt.values()) {
      if (group.medicines.length > 1) alerts.push({
        kind: "duplicate_active_ingredient",
        title: "Duplicate Active Salt Alert",
        ingredientId: group.ingredientId,
        medicineEntryIds: group.medicines.map((item) => item.id),
        medicineNames: group.medicines.map((item) => item.name),
        sources: group.sources,
        plannedTotalMg: group.complete ? group.totalMg : null,
        status: group.complete ? "needs_review" : "cannot_verify",
        explanation: `More than one listed medicine contains ${group.ingredientName}; verify every package label and prescriber direction. This is not a clinical clearance.`
      });
      const max = group.maximums[0];
      if (group.referenceContextUnresolved && !max) alerts.push({
        kind: "cannot_verify",
        title: "Daily Reference Threshold Cannot Be Verified",
        ingredientId: group.ingredientId,
        medicineEntryIds: group.medicines.map((item) => item.id),
        plannedTotalMg: group.complete ? group.totalMg : null,
        status: "cannot_verify",
        explanation: "A listed maximum applies only to an explicitly scoped adult context, but adult age was not supplied. No child or patient-specific threshold is inferred."
      });
      else if (max && group.complete && group.totalMg > max.valueMg) alerts.push({
        kind: "daily_reference_limit",
        title: "Daily Reference Threshold Alert",
        ingredientId: group.ingredientId,
        medicineEntryIds: group.medicines.map((item) => item.id),
        plannedTotalMg: group.totalMg,
        referenceMaximumMg: max.valueMg,
        referenceScope: max.scope,
        referenceUrl: max.source,
        referenceVersion: database.VERSION,
        status: "needs_review",
        explanation: `Entered planned total ${group.totalMg} mg exceeds the cited ${max.valueMg} mg reference. The reference is not an individualized limit; confirm with a qualified professional.`
      });
      else if (max && !group.complete) alerts.push({
        kind: "cannot_verify",
        title: "Daily Reference Threshold Cannot Be Verified",
        ingredientId: group.ingredientId,
        medicineEntryIds: group.medicines.map((item) => item.id),
        plannedTotalMg: null,
        referenceMaximumMg: max.valueMg,
        referenceScope: max.scope,
        referenceUrl: max.source,
        status: "cannot_verify",
        explanation: "At least one dose or frequency is missing, so cumulative amount cannot be calculated."
      });
    }
    return { schemaVersion: 1, referenceVersion: database.VERSION, alerts, unresolved, totals: [...perSalt.values()].map(({ maximums, ...item }) => item), disclaimer: "Informational organizer only; not medical advice or clinical approval. Verify instructions with the prescriber or pharmacist." };
  }

  return { analyzeRegimen };
});
