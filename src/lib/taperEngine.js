(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.AushadhiTaperEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  function parseDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
  }
  function addDays(date, count) { const result = new Date(date.getTime()); result.setUTCDate(result.getUTCDate() + count); return result; }
  function dayDiff(a, b) { return Math.round((b.getTime() - a.getTime()) / 86400000); }
  function phaseRows(medicine) {
    const phases = medicine.taperPhases || medicine.course?.phases;
    if (Array.isArray(phases) && phases.length) return phases.map((phase) => {
      const phaseStart = parseDate(phase.startDate);
      const phaseEnd = parseDate(phase.endDateInclusive);
      const dateSpan = phaseStart && phaseEnd ? dayDiff(phaseStart, addDays(phaseEnd, 1)) : NaN;
      return {
      days: Number(phase.days ?? dateSpan),
      dosePerIntake: Number(phase.dosePerIntake ?? phase.doseAmount),
      frequencyPerDay: Number(phase.frequencyPerDay ?? medicine.frequencyPerDay ?? medicine.schedule?.frequencyPerDay),
      startDate: phase.startDate || null,
      endDateInclusive: phase.endDateInclusive || null,
      source: phase
    }; });
    const days = Number(medicine.courseDays ?? medicine.durationDays ?? medicine.course?.durationDays);
    const dose = Number(medicine.dosePerIntake ?? medicine.dose?.amount ?? medicine.doseAmount);
    const frequency = Number(medicine.frequencyPerDay ?? medicine.schedule?.frequencyPerDay);
    return [{ days, dosePerIntake: dose, frequencyPerDay: frequency, source: medicine }];
  }
  function evaluateCourseAndStock(medicine, referenceDate) {
    medicine = medicine && typeof medicine === "object" ? medicine : {};
    const ref = parseDate(referenceDate);
    const issues = [];
    if (!ref) return { status: "unresolved", issues: [{ kind: "invalid_reference_date", message: "referenceDate must be YYYY-MM-DD." }], disclaimer: disclaimer() };
    const phases = phaseRows(medicine || {});
    if (!phases.length || phases.some((p) => !Number.isInteger(p.days) || p.days <= 0 || !Number.isFinite(p.dosePerIntake) || p.dosePerIntake < 0 || !Number.isFinite(p.frequencyPerDay) || p.frequencyPerDay < 0)) {
      return { status: "unresolved", issues: [{ kind: "invalid_phase", message: "Every course phase needs positive integer days and explicit non-negative dose and frequency." }], disclaimer: disclaimer() };
    }
    const startValue = medicine.courseStartDate || medicine.startDate || medicine.course?.startDate || referenceDate;
    const start = parseDate(startValue);
    if (!start) return { status: "unresolved", issues: [{ kind: "invalid_start_date", message: "Course start date is missing or invalid." }], disclaimer: disclaimer() };
    let expectedPhaseStart = start;
    for (const [index, phase] of phases.entries()) {
      const explicitStart = phase.startDate ? parseDate(phase.startDate) : null;
      const explicitEnd = phase.endDateInclusive ? parseDate(phase.endDateInclusive) : null;
      if ((phase.startDate && !explicitStart) || (phase.endDateInclusive && !explicitEnd)) {
        issues.push({ kind: "invalid_phase_date", phaseIndex: index, message: "A phase start/end date is invalid." });
      } else if (explicitStart && explicitStart.getTime() !== expectedPhaseStart.getTime()) {
        issues.push({ kind: explicitStart < expectedPhaseStart ? "phase_overlap" : "phase_gap", phaseIndex: index, expectedStartDate: expectedPhaseStart.toISOString().slice(0, 10), actualStartDate: phase.startDate });
      }
      const calculatedEnd = addDays(expectedPhaseStart, phase.days - 1);
      if (explicitEnd && explicitEnd.getTime() !== calculatedEnd.getTime()) issues.push({ kind: "phase_duration_mismatch", phaseIndex: index, expectedEndDate: calculatedEnd.toISOString().slice(0, 10), actualEndDate: phase.endDateInclusive });
      expectedPhaseStart = addDays(calculatedEnd, 1);
    }
    if (issues.length) return { status: "unresolved", issues, disclaimer: disclaimer() };
    const totalDays = phases.reduce((sum, phase) => sum + phase.days, 0);
    const end = addDays(start, totalDays - 1);
    const currentDay = dayDiff(start, ref) + 1;
    let currentPhaseIndex = -1;
    let elapsed = 0;
    for (let i = 0; i < phases.length; i += 1) {
      if (currentDay > elapsed && currentDay <= elapsed + phases[i].days) { currentPhaseIndex = i; break; }
      elapsed += phases[i].days;
    }
    const currentPhase = currentPhaseIndex >= 0 ? phases[currentPhaseIndex] : null;
    let remainingTablets = 0;
    if (currentPhase) {
      const daysInto = currentDay - elapsed;
      remainingTablets += Math.max(0, currentPhase.days - daysInto + 1) * currentPhase.dosePerIntake * currentPhase.frequencyPerDay;
      for (let i = currentPhaseIndex + 1; i < phases.length; i += 1) remainingTablets += phases[i].days * phases[i].dosePerIntake * phases[i].frequencyPerDay;
    }
    const inventory = medicine.inventory || medicine.stock || {};
    const stock = Number(inventory.currentUnits ?? inventory.currentCount ?? inventory.quantity ?? medicine.currentStock);
    const unitsPerDay = currentPhase ? currentPhase.dosePerIntake * currentPhase.frequencyPerDay : null;
    let depletionDate = null;
    let daysOfStock = null;
    if (Number.isFinite(stock) && stock >= 0 && currentPhase && unitsPerDay > 0) {
      let held = stock;
      const horizon = Math.max(totalDays + 365, 366);
      for (let offset = 0; offset < horizon; offset += 1) {
        const date = addDays(ref, offset);
        const day = dayDiff(start, date) + 1;
        let active = 0;
        let cursor = 0;
        for (const phase of phases) {
          if (day > cursor && day <= cursor + phase.days) { active = phase.dosePerIntake * phase.frequencyPerDay; break; }
          cursor += phase.days;
        }
        if (active <= 0) break;
        if (held < active) { depletionDate = date.toISOString().slice(0, 10); daysOfStock = offset; break; }
        held -= active;
        if (held === 0) { depletionDate = addDays(date, 1).toISOString().slice(0, 10); daysOfStock = offset + 1; break; }
      }
    } else if (inventory && Object.keys(inventory).length) issues.push({ kind: "stock_unresolved", message: "Stock count is missing/invalid or the course is not currently active; depletion cannot be projected." });
    const additions = Array.isArray(inventory.additions) ? inventory.additions : [];
    if (additions.length) issues.push({ kind: "future_stock_additions_ignored", message: "This simple projection does not include dated future stock additions." });
    return {
      status: currentPhase ? "active" : (currentDay <= 0 ? "not_started" : "completed"),
      referenceDate,
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
      currentDayNumber: currentDay,
      currentPhaseIndex: currentPhaseIndex < 0 ? null : currentPhaseIndex,
      activePhaseDosePerIntake: currentPhase ? currentPhase.dosePerIntake : null,
      activePhaseFrequencyPerDay: currentPhase ? currentPhase.frequencyPerDay : null,
      remainingCourseTablets: currentPhase ? remainingTablets : 0,
      projectedStripDepletionDate: depletionDate,
      daysOfStockRemaining: daysOfStock,
      lowStockRefillWarning: daysOfStock !== null && daysOfStock <= 3,
      issues,
      disclaimer: disclaimer()
    };
  }
  function disclaimer() { return "Stock and course calculations are organizational estimates from entered data. They do not authorize changing, delaying, or stopping treatment; verify uncertainties with a qualified professional."; }
  return { evaluateCourseAndStock };
});
