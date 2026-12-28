(function () {
  "use strict";

  const STORAGE_KEY = "aushadhicheck.local.v1";
  const db = window.AushadhiSaltDatabase;
  const guard = window.AushadhiSaltGuard;
  const scheduler = window.AushadhiDoseScheduler;
  const taper = window.AushadhiTaperEngine;
  const exportsApi = window.AushadhiExportGenerators;
  const localStateApi = window.AushadhiLocalState;
  const $ = (selector) => document.querySelector(selector);
  const ids = (value) => String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const list = (value) => Array.isArray(value) ? value : [];
  const safeObject = (value) => value && typeof value === "object" && !Array.isArray(value);

  const todayLocal = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  };
  const defaults = () => ({
    schemaVersion: 1,
    referenceDate: todayLocal(),
    profile: { id: "local-household", displayLabel: "", timezone: "Asia/Kolkata", routine: { wake: "07:00", breakfast: "08:30", lunch: "13:30", dinner: "20:30", sleep: "22:30" }, adultReferenceContext: false },
    medicines: []
  });
  let storageIssue = null;
  const storageAdapter = {
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
    removeItem: (key) => localStorage.removeItem(key)
  };
  let state = loadState();
  let chartSvg = "";
  let analysis = null;
  let currentBrandId = null;
  let currentEditId = null;

  function loadState() {
    const initial = defaults();
    if (!localStateApi) return initial;
    const result = localStateApi.readPlan(storageAdapter, STORAGE_KEY, initial);
    storageIssue = result.issue;
    const saved = result.state;
    return { ...initial, ...saved, profile: { ...initial.profile, ...saved.profile, routine: { ...initial.profile.routine, ...(safeObject(saved.profile.routine) ? saved.profile.routine : {}) } }, medicines: saved.medicines };
  }

  function saveState() {
    if (storageIssue) { $("#save-status").textContent = storageIssue; return false; }
    const result = localStateApi.writePlan(storageAdapter, STORAGE_KEY, state);
    $("#save-status").textContent = result.ok ? "Saved in this browser" : result.issue;
    return result.ok;
  }

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = String(text);
    return element;
  }

  function setProfileInputs() {
    const profile = state.profile;
    $("#profile-label").value = profile.displayLabel || "";
    for (const key of ["wake", "breakfast", "lunch", "dinner", "sleep"]) $("#time-" + key).value = profile.routine[key] || "";
    $("#adult-context").checked = Boolean(profile.adultReferenceContext);
    $("#reference-date").value = state.referenceDate || todayLocal();
  }

  function readProfileInputs() {
    state.profile.displayLabel = $("#profile-label").value.trim();
    state.profile.timezone = "Asia/Kolkata";
    state.profile.adultReferenceContext = $("#adult-context").checked;
    state.profile.routine = {};
    for (const key of ["wake", "breakfast", "lunch", "dinner", "sleep"]) state.profile.routine[key] = $("#time-" + key).value;
    state.referenceDate = $("#reference-date").value || todayLocal();
  }

  function populateBrandOptions() {
    const datalist = $("#brand-options");
    datalist.replaceChildren();
    for (const item of db.listKnownBrands()) {
      for (const name of [item.brand, ...item.aliases]) {
        const option = node("option");
        option.value = name;
        datalist.append(option);
      }
    }
  }

  function foodDraftFromNote(note) {
    const text = String(note || "").toLowerCase();
    if (text.includes("before breakfast")) return "EMPTY_STOMACH";
    if (text.includes("with food; follow prescription")) return "WITH_FOOD";
    return "UNRESOLVED";
  }

  function describeBrandReference() {
    $("#brand-reference").classList.remove("validation-error");
    const item = db.lookupBrand($("#brand-input").value);
    if (!item) {
      if (currentBrandId) {
        $("#medicine-name").value = $("#brand-input").value.trim();
        $("#ingredients-input").value = "";
        $("#meal-rule").value = "UNRESOLVED";
        $("#confirm-food-rule").checked = false;
      }
      currentBrandId = null;
      $("#medicine-name").value = $("#brand-input").value.trim();
      $("#brand-reference").textContent = "No exact product reference selected. For a custom entry, type active ingredient names and strengths from the package; unknown details remain unresolved.";
      return;
    }
    currentBrandId = item.id;
    const ingredients = item.ingredients.map((ingredient) => `${ingredient.name} ${ingredient.amountPerUnit} ${ingredient.unit}/unit`).join(" + ");
    const note = item.foodTimingGuidance;
    const sourceLine = `${item.brand}: ${ingredients}. Timing note: ${note} Source: ${item.provenance.url}. This listing is not pack verification.`;
    $("#brand-reference").textContent = sourceLine;
    $("#medicine-name").value = item.brand;
    $("#ingredients-input").value = item.ingredients.map((ingredient) => `${ingredient.name}:${ingredient.amountPerUnit}${ingredient.unit}`).join(", ");
    const draft = foodDraftFromNote(note);
    if (draft !== "UNRESOLVED") $("#meal-rule").value = draft;
    else $("#meal-rule").value = "UNRESOLVED";
    $("#confirm-food-rule").checked = false;
  }

  function parseIngredients(input) {
    const text = String(input || "").trim();
    if (!text) return [];
    return text.split(",").map((part) => {
      const match = part.trim().match(/^(.+?)\s*:\s*(\d+(?:\.\d+)?)\s*(mg|mcg|iu)?$/i);
      if (!match) throw new Error(`Cannot read ingredient “${part.trim()}”. Use name:amount and a label unit such as mg, mcg, or IU.`);
      const name = match[1].trim();
      const value = Number(match[2]);
      const unit = (match[3] || "mg").toLowerCase() === "iu" ? "IU" : (match[3] || "mg").toLowerCase();
      return { ingredientId: ids(name), displayName: name, strength: { value, unit, basis: "per_unit" }, matchStatus: "user_entered", sourceNote: "Entered from the package by caregiver" };
    });
  }

  function parseTaperPhases(text, frequency) {
    const lines = String(text || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (!lines.length) return [];
    return lines.map((line, index) => {
      const parts = line.split(",").map((part) => Number(part.trim()));
      if ((parts.length !== 2 && parts.length !== 3) || parts.some((value) => !Number.isFinite(value)) || !Number.isInteger(parts[0]) || parts[0] < 1 || parts[1] < 0 || (parts.length === 3 && (!Number.isInteger(parts[2]) || parts[2] < 1))) {
        throw new Error(`Taper phase line ${index + 1} must be days, dose each time[, doses per day].`);
      }
      if (parts.length === 2 && (!Number.isInteger(frequency) || frequency < 1)) throw new Error(`Taper phase line ${index + 1} needs an explicit base frequency or a third doses-per-day value.`);
      return { id: `phase-${index + 1}`, days: parts[0], dosePerIntake: parts[1], frequencyPerDay: parts[2] || frequency, directionsText: "Caregiver-entered phase; verify against prescription." };
    });
  }

  function addMedicine(event) {
    event.preventDefault();
    const brand = db.lookupBrand($("#brand-input").value);
    let ingredients;
    let phases;
    try {
      ingredients = parseIngredients($("#ingredients-input").value);
      phases = parseTaperPhases($("#taper-phases").value, Number($("#frequency").value));
    } catch (error) {
      $("#brand-reference").textContent = error.message;
      $("#brand-reference").classList.add("validation-error");
      return;
    }
    $("#brand-reference").classList.remove("validation-error");
    const frequencyValue = $("#frequency").value;
    const doseValue = $("#dose-amount").value;
    const stockValue = $("#stock-count").value;
    const spacingValue = $("#spacing").value;
    const courseDaysValue = $("#course-days").value;
    const courseStartValue = $("#course-start").value;
    const medicineName = $("#medicine-name").value.trim();
    if (!medicineName) return;
    if ((phases.length || courseDaysValue) && !courseStartValue) {
      $("#brand-reference").textContent = "Enter the course start date before calculating a course or strip forecast.";
      $("#brand-reference").classList.add("validation-error");
      return;
    }
    const nowId = `med-${Date.now()}-${state.medicines.length + 1}`;
    const mealRule = $("#meal-rule").value;
    const medicine = {
      schemaVersion: 1,
      id: nowId,
      displayName: medicineName,
      brandName: brand ? brand.brand : $("#brand-input").value.trim() || null,
      referenceBrandId: brand?.id || null,
      referenceSource: brand?.provenance || null,
      referenceFoodNote: brand?.foodTimingGuidance || null,
      activeIngredients: ingredients,
      dose: { amount: doseValue ? Number(doseValue) : null, unit: $("#dose-unit").value, directionsText: "Caregiver-entered; verify with prescription.", mealRule },
      dosePerIntake: doseValue ? Number(doseValue) : null,
      doseUnit: $("#dose-unit").value,
      frequencyPerDay: frequencyValue ? Number(frequencyValue) : null,
      minimumSpacingHours: spacingValue ? Number(spacingValue) : null,
      mealRule,
      mealRuleConfirmed: $("#confirm-food-rule").checked,
      fixedLocalTimes: [],
      courseStartDate: courseStartValue || null,
      courseDays: courseDaysValue ? Number(courseDaysValue) : null,
      taperPhases: phases,
      inventory: stockValue === "" ? null : { currentUnits: Number(stockValue), unit: $("#dose-unit").value }
    };
    if (currentEditId) {
      const index = state.medicines.findIndex((item) => item.id === currentEditId);
      if (index >= 0) medicine.id = currentEditId;
      if (index >= 0) state.medicines[index] = medicine;
      else state.medicines.push(medicine);
    } else state.medicines.push(medicine);
    currentEditId = null;
    $("#save-medicine-button").textContent = "Add medicine to plan";
    saveState();
    $("#medicine-form").reset();
    $("#brand-reference").textContent = "Choose a product to see its reference composition. Check the physical pack before relying on any match.";
    renderAll();
  }

  function presetMedicine({ brand, name, dose, unit, frequency, spacing = 0, mealRule = "ANYTIME", stock = null, start = null, days = null, phases = [] }) {
    const reference = brand ? db.lookupBrand(brand) : null;
    return {
      schemaVersion: 1,
      id: `demo-${ids(name)}-${state.medicines.length + 1}`,
      displayName: name,
      brandName: reference ? reference.brand : (brand || null),
      referenceBrandId: reference?.id || null,
      referenceSource: reference?.provenance || null,
      referenceFoodNote: reference?.foodTimingGuidance || null,
      activeIngredients: reference ? reference.ingredients.map((ingredient) => ({ ingredientId: ingredient.id, displayName: ingredient.name, strength: { value: ingredient.amountPerUnit, unit: ingredient.unit, basis: "per_unit" }, matchStatus: "reference_listing_requires_label_check", sourceNote: reference.provenance.url })) : [],
      dose: { amount: dose, unit, directionsText: "Synthetic demo only; not a treatment instruction.", mealRule },
      dosePerIntake: dose,
      doseUnit: unit,
      frequencyPerDay: frequency,
      minimumSpacingHours: spacing,
      mealRule,
      mealRuleConfirmed: true,
      fixedLocalTimes: [],
      courseStartDate: start,
      courseDays: days,
      taperPhases: phases,
      inventory: stock === null ? null : { currentUnits: stock, unit }
    };
  }

  function loadPreset(kind) {
    storageIssue = null;
    if (kind === "overlap") {
      state = defaults();
      state.profile.displayLabel = "Synthetic elder demo";
      state.profile.adultReferenceContext = true;
      state.medicines = [
        presetMedicine({ brand: "Dolo 650", name: "Dolo 650", dose: 1, unit: "tablet", frequency: 3, mealRule: "ANYTIME" }),
        presetMedicine({ brand: "Combiflam", name: "Combiflam", dose: 1, unit: "tablet", frequency: 2, mealRule: "WITH_FOOD" })
      ];
    } else {
      state = defaults();
      state.profile.displayLabel = "Synthetic caregiver demo";
      state.profile.adultReferenceContext = false;
      const date = state.referenceDate;
      state.medicines = [
        presetMedicine({ brand: "Pan-D 30/40", name: "Pan-D 30/40", dose: 1, unit: "capsule", frequency: 1, mealRule: "EMPTY_STOMACH", start: date, days: 9, stock: 6 }),
        presetMedicine({ name: "Example taper item", dose: 2, unit: "tablet", frequency: 2, spacing: 8, mealRule: "AFTER_FOOD", start: date, stock: 10, phases: [
          { id: "phase-1", days: 3, dosePerIntake: 2, frequencyPerDay: 2 },
          { id: "phase-2", days: 3, dosePerIntake: 1, frequencyPerDay: 2 },
          { id: "phase-3", days: 3, dosePerIntake: 0.5, frequencyPerDay: 2 }
        ] })
      ];
    }
    setProfileInputs();
    saveState();
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function schedulerInputs() {
    return state.medicines.map((medicine) => ({
      ...medicine,
      mealRule: medicine.mealRuleConfirmed ? medicine.mealRule : "UNRESOLVED",
      schedule: { frequencyPerDay: medicine.frequencyPerDay, minimumSpacingHours: medicine.minimumSpacingHours, fixedLocalTimes: medicine.fixedLocalTimes || [] }
    }));
  }

  function renderMedicines() {
    const host = $("#medicine-list");
    host.replaceChildren();
    $("#medicine-count").textContent = `${state.medicines.length} ${state.medicines.length === 1 ? "item" : "items"}`;
    if (!state.medicines.length) {
      host.className = "medicine-list empty-state";
      host.textContent = "No medicines yet. Add an entry or load a synthetic demo.";
      return;
    }
    host.className = "medicine-list";
    state.medicines.forEach((medicine, index) => {
      const card = node("article", "medicine-item");
      const head = node("div", "medicine-item-head");
      const title = node("h3", "", medicine.displayName || "Unnamed medicine");
      const actions = node("div", "medicine-actions");
      const edit = node("button", "remove-button", "Edit");
      edit.type = "button";
      edit.setAttribute("aria-label", `Edit ${medicine.displayName || "medicine"}`);
      edit.addEventListener("click", () => editMedicine(medicine));
      const remove = node("button", "remove-button", "Remove");
      remove.type = "button";
      remove.setAttribute("aria-label", `Remove ${medicine.displayName || "medicine"}`);
      remove.addEventListener("click", () => { state.medicines.splice(index, 1); if (currentEditId === medicine.id) { currentEditId = null; $("#medicine-form").reset(); } saveState(); renderAll(); });
      actions.append(edit, remove);
      head.append(title, actions);
      card.append(head);
      const details = [];
      if (medicine.frequencyPerDay) details.push(`${medicine.frequencyPerDay} dose(s)/day`);
      if (medicine.dosePerIntake !== null && medicine.dosePerIntake !== undefined) details.push(`${medicine.dosePerIntake} ${medicine.doseUnit || "unit"} each time`);
      if (medicine.mealRule) details.push(medicine.mealRuleConfirmed ? medicine.mealRule.replace(/_/g, " ") : "meal rule needs confirmation");
      card.append(node("p", "medicine-meta", details.join(" · ") || "Some directions are unresolved; verify the source prescription."));
      if (medicine.activeIngredients?.length) card.append(node("p", "medicine-salts", `Active salts: ${medicine.activeIngredients.map((ingredient) => `${ingredient.displayName || ingredient.ingredientId} ${ingredient.strength?.value ?? "?"} ${ingredient.strength?.unit || ""}/unit`).join(" + ")}`));
      if (medicine.referenceFoodNote) card.append(node("p", "medicine-meta", `Source note: ${medicine.referenceFoodNote} Verify against the pack.`));
      host.append(card);
    });
  }

  function editMedicine(medicine) {
    currentEditId = medicine.id;
    $("#brand-input").value = medicine.brandName || "";
    currentBrandId = db.lookupBrand($("#brand-input").value)?.id || null;
    if (currentBrandId) describeBrandReference();
    $("#medicine-name").value = medicine.displayName || "";
    $("#ingredients-input").value = list(medicine.activeIngredients).map((item) => `${item.displayName || item.ingredientId}:${item.strength?.value ?? ""}${item.strength?.unit || ""}`).join(", ");
    $("#dose-amount").value = medicine.dosePerIntake ?? medicine.dose?.amount ?? "";
    $("#dose-unit").value = medicine.doseUnit || medicine.dose?.unit || "tablet";
    $("#frequency").value = medicine.frequencyPerDay ?? "";
    $("#spacing").value = medicine.minimumSpacingHours ?? "";
    $("#meal-rule").value = medicine.mealRule || "UNRESOLVED";
    $("#confirm-food-rule").checked = Boolean(medicine.mealRuleConfirmed);
    $("#stock-count").value = medicine.inventory?.currentUnits ?? "";
    $("#course-start").value = medicine.courseStartDate || "";
    $("#course-days").value = medicine.courseDays ?? "";
    $("#taper-phases").value = list(medicine.taperPhases).map((phase) => `${phase.days}, ${phase.dosePerIntake}, ${phase.frequencyPerDay}`).join("\n");
    $("#save-medicine-button").textContent = "Save medicine changes";
    $("#medicine-form").scrollIntoView({ behavior: "smooth", block: "center" });
    $("#medicine-name").focus();
  }

  function renderAlerts(result, scheduleResult) {
    const host = $("#alerts-list");
    host.replaceChildren();
    const alerts = [...list(result.alerts), ...list(result.unresolved)];
    $("#alert-count").textContent = `${alerts.length} ${alerts.length === 1 ? "prompt" : "prompts"}`;
    if (!alerts.length) {
      host.append(node("p", "empty-state", "No alert was generated from the entered information. This is not a safety clearance."));
      return;
    }
    for (const alert of alerts) {
      const duplicate = String(alert.kind || "").includes("duplicate");
      const card = node("article", `alert-card${duplicate ? " duplicate" : ""}`);
      card.append(node("h3", "", alert.title || (duplicate ? "Possible duplicate active salt" : alert.kind === "cannot_verify" ? "Cannot verify with current details" : "Review needed")));
      card.append(node("p", "", alert.explanation || alert.reason || "Check the listed information against the prescription and package."));
      if (alert.medicineNames?.length) card.append(node("p", "", `Entries: ${alert.medicineNames.join(" + ")}`));
      if (Number.isFinite(alert.plannedTotalMg)) card.append(node("p", "", `Entered planned total: ${alert.plannedTotalMg} mg${Number.isFinite(alert.referenceMaximumMg) ? ` · cited reference: ${alert.referenceMaximumMg} mg` : ""}`));
      if (alert.referenceUrl) {
        const source = node("a", "", "Open cited reference");
        source.href = alert.referenceUrl;
        source.target = "_blank";
        source.rel = "noreferrer";
        card.append(source);
      }
      for (const reference of list(alert.sources)) {
        if (!reference.url) continue;
        const source = node("a", "", `Source listing: ${reference.brand || "medicine reference"}`);
        source.href = reference.url;
        source.target = "_blank";
        source.rel = "noreferrer";
        card.append(source, node("span", "slot-detail", "Confirm the exact pack label."));
      }
      host.append(card);
    }
    for (const conflict of list(scheduleResult.conflicts)) {
      const card = node("article", "alert-card");
      card.append(node("h3", "", "Schedule conflict"), node("p", "", conflict.reason || conflict.kind));
      host.append(card);
    }
  }

  function renderSchedule(result) {
    const host = $("#schedule-grid");
    host.replaceChildren();
    const periods = [{ name: "Morning", test: (hour) => hour < 12 }, { name: "Afternoon", test: (hour) => hour >= 12 && hour < 17 }, { name: "Evening", test: (hour) => hour >= 17 && hour < 21 }, { name: "Night", test: (hour) => hour >= 21 }];
    const slots = list(result.slots);
    $("#schedule-status").textContent = result.conflicts.length ? `${result.conflicts.length} conflict(s)` : result.unresolved.length ? `${result.unresolved.length} unresolved` : `${slots.length} placed`;
    $("#schedule-status").className = `count-badge ${result.conflicts.length || result.unresolved.length ? "" : "neutral"}`;
    const conflicts = $("#schedule-conflicts");
    conflicts.replaceChildren();
    for (const item of [...list(result.conflicts), ...list(result.unresolved)]) {
      conflicts.append(node("div", "conflict-card", `${item.medicine || "Plan"}: ${item.reason || item.kind}`));
    }
    for (const period of periods) {
      const column = node("section", "day-column");
      column.append(node("h3", "", period.name));
      const relevant = slots.filter((slot) => period.test(Number(String(slot.localTime || "00").slice(0, 2))));
      if (!relevant.length) column.append(node("p", "slot-detail", "No placed doses"));
      for (const slot of relevant) {
        const card = node("article", `slot-card${slot.status === "unresolved" ? " unresolved" : ""}`);
        card.append(node("span", "slot-time", slot.localTime || "Time unresolved"));
        card.append(node("span", "slot-name", slot.medicineName || slot.displayName || "Medicine"));
        const dose = [slot.doseAmount, slot.doseUnit].filter((value) => value !== null && value !== undefined && value !== "").join(" ");
        if (dose) card.append(node("span", "slot-detail", dose));
        if (slot.mealRule && slot.mealRule !== "ANYTIME") {
          const anchorTime = slot.mealAnchor ? state.profile.routine[slot.mealAnchor] : null;
          const anchorLabel = slot.mealAnchor ? `${slot.mealAnchor}${anchorTime ? ` ${anchorTime}` : ""}` : "";
          card.append(node("span", "meal-badge", `${slot.mealRule.replace(/_/g, " ")}${anchorLabel ? ` · ${anchorLabel}` : ""}`));
        }
        if (slot.status === "unresolved") card.append(node("span", "slot-detail", slot.issues?.[0]?.message || "Dose details need review"));
        column.append(card);
      }
      host.append(column);
    }
  }

  function renderStock() {
    const host = $("#stock-list");
    host.replaceChildren();
    const courses = state.medicines.filter((medicine) => medicine.courseDays || (Array.isArray(medicine.taperPhases) && medicine.taperPhases.length));
    if (!courses.length) {
      host.append(node("p", "empty-state", "Add a course length or explicit taper phases and stock count to get an estimate."));
      return [];
    }
    const statuses = [];
    for (const medicine of courses) {
      const result = taper.evaluateCourseAndStock(medicine, state.referenceDate);
      statuses.push({ ...result, medicineName: medicine.displayName, medicineEntryId: medicine.id });
      const card = node("article", `stock-item${result.lowStockRefillWarning ? " warning" : ""}`);
      card.append(node("h3", "", medicine.displayName));
      if (result.status === "unresolved") card.append(node("p", "", `Cannot estimate: ${result.issues?.map((issue) => issue.message).join("; ") || "review course details"}`));
      else {
        card.append(node("p", "", `Course day ${result.currentDayNumber} · ${result.status.replace(/_/g, " ")}`));
        card.append(node("p", "", `Current phase dose: ${result.activePhaseDosePerIntake ?? "—"} each time × ${result.activePhaseFrequencyPerDay ?? "—"}/day`));
        card.append(node("p", "", `Remaining entered course amount: ${result.remainingCourseTablets} unit(s)`));
        if (medicine.inventory?.currentUnits !== undefined && result.projectedStripDepletionDate) card.append(node("p", "", `Entered strip estimate: ${medicine.inventory.currentUnits} · projected depletion/refill date ${result.projectedStripDepletionDate} (${result.daysOfStockRemaining} day(s) of stock)`));
        else card.append(node("p", "", "Stock count missing; depletion date not calculated."));
        if (result.lowStockRefillWarning) card.append(node("p", "", "Low-stock logistics reminder: estimated stock is 3 days or less."));
        card.append(node("p", "", `Course dates from entered phases: ${result.startDate} to ${result.endDate}`));
      }
      host.append(card);
    }
    return statuses;
  }

  function updateChart(scheduleResult, alerts, stocks) {
    chartSvg = exportsApi.generateFridgeChartSVG(state.profile.displayLabel || "Household medicine plan", scheduleResult, alerts, stocks, new Date().toISOString());
    const preview = $("#chart-preview");
    preview.srcdoc = chartSvg;
  }

  function renderAll(persist = true) {
    renderMedicines();
    const medInputs = schedulerInputs();
    const options = state.profile.adultReferenceContext ? { patientAgeYears: 18 } : {};
    const saltResult = guard.analyzeRegimen(state.medicines, options);
    const scheduleResult = scheduler.buildDailySchedule(medInputs, { routine: state.profile.routine, timezone: state.profile.timezone });
    analysis = { saltResult, scheduleResult };
    renderAlerts(saltResult, scheduleResult);
    renderSchedule(scheduleResult);
    const stockStatuses = renderStock();
    updateChart(scheduleResult, [...saltResult.alerts, ...saltResult.unresolved, ...scheduleResult.conflicts], stockStatuses);
    if (persist) saveState();
  }

  function download(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadChart() {
    if (!chartSvg) return;
    download("aushadhicheck-caregiver-chart.svg", chartSvg, "image/svg+xml;charset=utf-8");
  }

  function printChart() {
    const frame = $("#chart-preview");
    try { frame.contentWindow.focus(); frame.contentWindow.print(); }
    catch { window.print(); }
  }

  function downloadCalendar() {
    const result = analysis?.scheduleResult || { slots: [] };
    const calendar = exportsApi.generateICS(state.profile.displayLabel || "", { ...result, startDate: state.referenceDate, timezone: state.profile.timezone, generatedAt: new Date().toISOString() }, 7);
    download("aushadhicheck-reminders.ics", calendar, "text/calendar;charset=utf-8");
  }

  function downloadBackup() {
    download("aushadhicheck-local-backup.json", JSON.stringify(state, null, 2), "application/json;charset=utf-8");
  }

  async function importBackup(file) {
    if (!file) return;
    try {
      const imported = JSON.parse(await file.text());
      if (!localStateApi.isValidPlan(imported)) throw new Error("This file is not a supported AushadhiCheck local backup.");
      if (!window.confirm("Replace the current local plan with the contents of this backup?")) return;
      storageIssue = null;
      state = { ...defaults(), ...imported, profile: { ...defaults().profile, ...imported.profile, routine: { ...defaults().profile.routine, ...(safeObject(imported.profile.routine) ? imported.profile.routine : {}) } }, medicines: imported.medicines };
      setProfileInputs();
      saveState();
      renderAll();
    } catch (error) {
      window.alert(`Import failed: ${error.message}`);
    } finally {
      $("#import-json").value = "";
    }
  }

  function updateOfflineStatus() {
    const status = $("#offline-status");
    status.textContent = navigator.onLine ? "Offline-ready · network available" : "Offline mode · local data only";
  }

  async function registerServiceWorker() {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) {
      $("#offline-status").textContent = navigator.onLine ? "Local app · PWA cache needs localhost or HTTPS" : "Offline mode · PWA cache unavailable here";
      return;
    }
    try {
      const registration = await navigator.serviceWorker.register("./sw.js", { scope: "./" });
      $("#offline-status").textContent = registration.active ? (navigator.onLine ? "Offline cache ready" : "Offline mode · cached app") : "Caching app assets for offline use…";
      if (registration.installing) registration.installing.addEventListener("statechange", (event) => {
        if (event.target.state === "redundant") $("#offline-status").textContent = "Local app · offline cache installation failed";
      });
      navigator.serviceWorker.ready.then(() => { $("#offline-status").textContent = navigator.onLine ? "Offline cache ready" : "Offline mode · cached app"; });
    } catch {
      $("#offline-status").textContent = "Local app · service worker could not register";
    }
  }

  function bindEvents() {
    $("#medicine-form").addEventListener("submit", addMedicine);
    $("#medicine-form").addEventListener("reset", () => setTimeout(() => {
      currentBrandId = null;
      currentEditId = null;
      $("#save-medicine-button").textContent = "Add medicine to plan";
      $("#brand-reference").textContent = "Choose a product to see its reference composition. Check the physical pack before relying on any match.";
      $("#confirm-food-rule").checked = false;
    }, 0));
    $("#brand-input").addEventListener("input", describeBrandReference);
    $("#brand-input").addEventListener("change", describeBrandReference);
    for (const selector of ["#profile-label", "#time-wake", "#time-breakfast", "#time-lunch", "#time-dinner", "#time-sleep", "#adult-context", "#reference-date"]) {
      $(selector).addEventListener("input", () => { readProfileInputs(); saveState(); renderAll(); });
      $(selector).addEventListener("change", () => { readProfileInputs(); saveState(); renderAll(); });
    }
    document.querySelectorAll("[data-preset]").forEach((button) => button.addEventListener("click", () => loadPreset(button.dataset.preset)));
    $("#download-svg").addEventListener("click", downloadChart);
    $("#print-chart").addEventListener("click", printChart);
    $("#download-ics").addEventListener("click", downloadCalendar);
    $("#download-json").addEventListener("click", downloadBackup);
    $("#import-json").addEventListener("change", (event) => importBackup(event.target.files[0]));
    $("#clear-data").addEventListener("click", () => {
      if (!window.confirm("Delete this AushadhiCheck plan from this browser profile? This cannot be undone unless you exported a backup.")) return;
      const cleared = localStateApi.clearPlan(storageAdapter, STORAGE_KEY);
      storageIssue = cleared.ok ? null : cleared.issue;
      state = defaults();
      setProfileInputs();
      renderAll(false);
      $("#save-status").textContent = cleared.ok ? "Local plan deleted from this browser" : cleared.issue;
    });
    window.addEventListener("online", updateOfflineStatus);
    window.addEventListener("offline", updateOfflineStatus);
  }

  function initialize() {
    if (!db || !guard || !scheduler || !taper || !exportsApi || !localStateApi) {
      document.body.prepend(node("div", "startup-error", "AushadhiCheck engine scripts did not load. Serve the repository root so public/ and src/lib/ are available together."));
      return;
    }
    populateBrandOptions();
    setProfileInputs();
    bindEvents();
    renderAll();
    updateOfflineStatus();
    registerServiceWorker();
  }

  initialize();
})();
