# Stage 2 — Plan

## Goal and delivery shape

Stage 2 converts the Stage 1 household problem and safety boundary into an implementable contract. Stage 3 will build five zero-dependency engines in `src/lib/` plus a static, offline browser interface in `public/`. Domain logic must run directly in Node.js using built-in modules and `node:test`; browser storage, printing, and downloads stay at the UI boundary. The app requires no server, build pipeline, third-party package, external API key, or runtime network connection.

The planned data contracts below use JSON-compatible values. IDs are opaque stable strings. Timestamps use ISO 8601 with an explicit UTC offset or `Z`; local clock times use `HH:mm` 24-hour form. Quantities include explicit units. Unknown information is represented as `null` plus a status/reason, never as an inferred value. Schema versioning is required for persisted records and reference data.

## Data schemas

### `MedicineEntry`

One household-entered medicine/course record. Combination products have one active-salt record per ingredient.

```js
{
  schemaVersion: 1,
  id: "med_opaque_id",
  householdProfileId: "person_opaque_id",
  displayName: "Dolo 650",
  brandName: "Dolo 650",                  // string | null
  form: "tablet",                         // string | null; user-entered
  route: "oral",                          // string | null; user-entered
  activeIngredients: [{
    ingredientId: "paracetamol",          // canonical ID | null
    displayName: "paracetamol",            // string | null
    strength: { value: 650, unit: "mg", basis: "per_unit" } | null,
    matchStatus: "verified_label",         // verified_label | user_entered | unresolved
    sourceNote: "Package label checked"    // string | null
  }],
  dose: {
    amount: 1,
    unit: "tablet",                         // tablet | capsule | mL | mg | other explicit unit
    amountMgPerAdministration: null,        // number | null; only if explicitly derivable and unit-safe
    directionsText: "As written by prescriber",
    mealRule: "after_food"                  // before_food | after_food | empty_stomach | bedtime | none | unresolved
  },
  schedule: {
    frequencyPerDay: 2,                      // integer | null
    minimumSpacingHours: 8,                  // number | null
    fixedLocalTimes: [],                     // HH:mm[]
    allowedLocalWindow: { start: "07:00", end: "21:00" } | null
  },
  course: {
    startDate: "2026-12-01",                // YYYY-MM-DD | null
    phases: [{
      id: "phase_1",
      startDate: "2026-12-01",
      endDateInclusive: "2026-12-03",       // YYYY-MM-DD | null only when explicitly ongoing/unknown
      doseAmount: 1,
      doseUnit: "tablet",
      frequencyPerDay: 2,
      directionsText: "User-transcribed phase directions"
    }],
    endDate: "2026-12-03"                   // YYYY-MM-DD | null
  },
  source: {
    kind: "prescription",                  // prescription | package | caregiver_note | other
    transcribedBy: "Caregiver",            // string | null
    verifiedByProfessional: false,          // boolean; never means app-approved
    note: null
  },
  createdAt: "2026-12-01T09:00:00+05:30",
  updatedAt: "2026-12-01T09:00:00+05:30"
}
```

Validation: require a stable ID, display name, and explicit source. A dose, active ingredient, strength, or schedule may remain unknown, but then dependent calculations must be unresolved. Do not infer ingredient or strength from brand text. Combination ingredients must remain individually addressable for duplicate and cumulative checks.

### `HouseholdProfile`

```js
{
  schemaVersion: 1,
  id: "person_opaque_id",
  displayLabel: "Grandparent",             // user-chosen, optional, no legal name required
  timezone: "Asia/Kolkata",                // IANA zone; explicit
  routine: {
    wake: "06:30",
    breakfast: "08:00",
    lunch: "13:00",
    dinner: "20:00",
    sleep: "22:00"
  },
  mealWindows: {
    breakfast: { start: "07:30", end: "08:30" },
    lunch: { start: "12:30", end: "13:30" },
    dinner: { start: "19:30", end: "20:30" }
  },
  createdAt: "2026-12-01T09:00:00+05:30",
  updatedAt: "2026-12-01T09:00:00+05:30"
}
```

Routine values are local times. Meal windows are optional explicit ranges; a point meal time alone must not imply a window. Validate syntax and order and report overnight or contradictory windows for review rather than silently rearranging them.

### `ScheduleSlot`

A proposed or fixed dose occurrence, derived from user-entered instructions.

```js
{
  schemaVersion: 1,
  id: "slot_opaque_id",
  medicineEntryId: "med_opaque_id",
  phaseId: "phase_1",                      // string | null
  localDate: "2026-12-01",                 // YYYY-MM-DD in profile timezone
  localTime: "08:00",                      // HH:mm
  timezone: "Asia/Kolkata",
  startsAt: "2026-12-01T08:00:00+05:30",   // resolved offset timestamp | null if unresolved
  doseAmount: 1,
  doseUnit: "tablet",
  mealRule: "after_food",
  mealAnchor: "breakfast",                 // breakfast | lunch | dinner | null
  minimumSpacingHours: 8,                   // number | null
  status: "scheduled",                     // scheduled | conflict | unresolved | skipped | recorded_taken
  constraintIds: ["after_food", "min_spacing"],
  issues: []                                // structured issue objects; empty only when constraints resolve
}
```

The scheduler must not generate a catch-up slot. For daylight-saving gaps/ambiguities, return an unresolved issue unless an explicit disambiguation policy is supplied. `recorded_taken` is a user-recorded event, not proof of administration.

### `SaltConflictAlert`

```js
{
  schemaVersion: 1,
  id: "alert_opaque_id",
  kind: "duplicate_active_ingredient",     // duplicate_active_ingredient | daily_reference_limit | cannot_verify
  ingredientId: "paracetamol",             // string | null
  medicineEntryIds: ["med_a", "med_b"],
  windowStart: "2026-12-01T00:00:00+05:30",
  windowEnd: "2026-12-02T00:00:00+05:30",
  plannedTotalMg: 1300,                     // number | null; only when inputs/units support it
  referenceMaximumMg: null,                 // number | null; sourced dataset value only
  referenceId: null,                        // string | null
  referenceVersion: "dataset-version",
  status: "needs_review",                  // needs_review | cannot_verify | reviewed_by_user
  explanation: "Possible same active ingredient across entries; verify labels and directions.",
  inputAssumptions: [],                     // explicit machine-readable assumptions; should usually be empty
  createdAt: "2026-12-01T09:00:00+05:30",
  reviewedAt: null
}
```

No numeric maximum should be emitted without a sourced, versioned reference and sufficient patient/product context. A user review changes workflow state only; it is not clinical clearance.

### `StripInventoryStatus`

```js
{
  schemaVersion: 1,
  medicineEntryId: "med_opaque_id",
  unit: "tablet",
  openingBalance: 10,
  additions: [{ date: "2026-12-01", quantity: 10, note: "New strip" }],
  adjustments: [{ date: "2026-12-01", delta: -1, reason: "Damaged" }],
  confirmedTaken: [{ scheduleSlotId: "slot_1", dateTime: "2026-12-01T08:00:00+05:30", quantity: 1 }],
  scheduledRemainingEstimate: 8,             // number | null
  confirmedRemainingEstimate: 19,           // number | null
  projectedDepletionDate: "2026-12-10",     // YYYY-MM-DD | null
  estimateBasis: "confirmed_taken",        // confirmed_taken | planned_schedule | unresolved
  issues: [],
  updatedAt: "2026-12-01T09:00:00+05:30"
}
```

Store event inputs as the source of truth; derived counts are reproducible projections. Do not subtract an unconfirmed scheduled dose from confirmed stock. A negative or inconsistent balance is an issue, not a command to change treatment.

## Stage 3 modules

### `src/lib/saltDatabase.js`

Export a curated, versioned, provenance-bearing reference dataset and lookup helpers. Candidate Indian brand entries include Dolo 650, Crocin, Calpol, Sumo, Combiflam, Pan-D, Augmentin, Azithral, Telma, Glycomet, Ecosprin, and Shelcal. This list is a research queue, not a claim about any product’s composition. Brand variants, strengths, combinations, and formulations must only be recorded after label/source verification. Each entry needs canonical ingredient IDs, applicable form/strength, source URL or bibliographic citation, checked date, dataset version, and confidence/match status. Do not include a daily maximum unless a reliable source explicitly supports a clearly scoped reference; never imply an individual patient limit.

### `src/lib/saltGuard.js`

Implement deterministic duplicate active-salt detection and cumulative daily mg checks over an explicit rolling 24-hour window. Accept medicine entries, planned dose occurrences, and the exact dataset version as inputs. Return structured alerts with arithmetic, units, source provenance, and unresolved reasons. Do not infer compositions, convert incompatible units, or return “safe” when data/reference is missing.

### `src/lib/doseScheduler.js`

Implement a deterministic constraint-based day scheduler for `Before Food`, `After Food`, `Empty Stomach`, `Bedtime`, fixed windows, and minimum hour spacing. Inputs include a profile/timezone, explicit meal windows, prescriptions/phases, scheduling horizon, and any deterministic tie-break policy. Preserve fixed instructions. Return slots plus explicit conflicts/unresolved cases; never change prescribed dose or frequency to fit.

### `src/lib/taperEngine.js`

Implement multi-phase course validation and projection from explicitly dated phases. Detect gaps, overlaps, ambiguous transitions, and invalid quantities. Project planned consumption and strip depletion/refill date estimates from explicit inventory events, distinguishing scheduled from confirmed use. Refills are logistics estimates only; no treatment changes.

### `src/lib/exportGenerators.js`

Implement pure generators returning a self-contained portrait A4 Caregiver Fridge Chart SVG string and a standards-based `.ics` reminder string. SVG must have accessible selectable text, readable layout, generation timestamp, minimal selected data, and prominent disclaimer. ICS must handle stable UIDs, explicit timezone semantics, changed/cancelled events, and disclaimers in human-readable descriptions. No patient identifiers by default; reminders do not claim delivery or administration.

## Implementation order and acceptance gates

1. Define shared validation, date/time, units, and structured issue conventions. Keep dependencies at zero.
2. Add the provenance/version model and reviewed synthetic fixtures for the salt database. Dataset entries stay unresolved until their product identity/source is verified.
3. Implement salt matching and arithmetic, then scheduler constraint solving, then taper/inventory projections, then exports.
4. Build the browser UI and local persistence boundary in `public/`; verify the static files work with networking disabled and no server/API dependency.
5. Run `node --test`. Each rule has synthetic happy-path, boundary, malformed-input, conflict, and repeatability cases. Tests demonstrate software behavior only, not clinical validity.
6. Review generated chart/calendar output for safety copy, data minimization, local-time behavior, and non-clinical wording before release.

## Offline and privacy guardrails

LocalStorage or IndexedDB is the only planned persistence. Version stored records, handle migration failures visibly, and offer user-controlled deletion. Keep domain modules independent of storage. Do not add analytics, remote calls, account flows, remote fonts, CDN scripts, or API keys. Explain that records are local to a browser profile and can be lost if its data is cleared. Use synthetic-only fixtures.

## Risks and unresolved product questions for later stages

- Medicine brand names and formulations vary; the reference dataset needs source review and ongoing versioning. Until verified, matching is unresolved.
- There is no universally applicable maximum dose independent of formulation, age, weight, indication, comorbidities, and clinician instructions. Do not encode simplistic patient limits as individualized safety decisions.
- Meal and spacing language can be ambiguous. The UI should preserve source wording and ask the user to resolve ambiguity rather than translate it into invented timing.
- Browser storage is local to a profile and can be cleared; backup/export and multi-device sharing need deliberate privacy decisions in a later stage.
- Calendar timezone behavior varies by consumer. Export semantics need test fixtures for India local time and daylight-saving transitions without assuming reminders will fire.
