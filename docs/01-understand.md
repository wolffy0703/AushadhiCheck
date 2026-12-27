# Stage 1 — Understand

## Product context

AushadhiCheck is an offline-first, browser-native Prescription & Medicine-Strip Safety Engine for everyday Indian households. Stage 1 defines the household problem, the people it serves, the product boundary, and the behaviors the next stages must build and verify. It organizes information supplied by a household; it does not decide what treatment a person should receive.

## Core everyday problem

Households often coordinate several medicines for an elder or child using paper prescriptions, loose medicine strips, family memory, and informal reminders. This makes it difficult to keep a reliable picture of:

- Which medicine is due, how much to take, and at what time, across multiple prescriptions and caregivers.
- Whether different Indian brand names contain the same active ingredient. For example, Dolo 650 and Crocin may both contain paracetamol; the exact product and strength must be checked from its label rather than inferred from the brand name alone.
- Pre-meal or post-meal instructions and minimum spacing between doses.
- A tapering course in which the dose changes by phase or date, instead of remaining constant.
- How many usable doses remain in the physical strips or packs at home, and when the household may need to arrange a refill.

The intended outcome is a clearer, shareable household record and schedule that surfaces conflicts and uncertainty for human review. It is not a clinical recommendation.

## Target users

### Family caregiver

A family member coordinating medicines for an elder or child. They need to enter or transcribe instructions, reconcile stock at home, understand the day’s schedule, and share a legible plan with other caregivers. They may not know generic ingredient names and must be able to mark details as unknown instead of guessing.

### Elderly patient

A patient who wants a simple view of what is due and whether it is associated with a meal. The interface should use plain language, large readable print output, and avoid requiring a smartphone notification or internet connection for the core workflow.

### Pharmacist or doctor quick review

A licensed professional who may quickly review a caregiver-prepared list for transcription mistakes, duplicate ingredients, or schedule conflicts. The product must make it clear that the list is user-entered and unverified, and must not present its output as professional approval or replace a consultation.

## Safety scope and privacy guarantees

- **Non-diagnostic, informational and organizational only.** AushadhiCheck does not diagnose, prescribe, select a medicine, change a dose, recommend stopping/starting treatment, or determine whether a medicine is clinically appropriate.
- Users enter and verify all medicine names, strengths, active ingredients, directions, and course dates against the prescription and package. Unknown details remain unknown and are flagged for a pharmacist or doctor; the app must not fill them by inference.
- Duplicate ingredient and dose-limit checks are conservative prompts based on user-entered data and a clearly identified reference dataset/rule set. They are not proof of safety. Uncertain identity, missing strength, or incomplete directions must produce an unresolved warning rather than a green/clear result.
- The app must show a plain-language disclaimer wherever schedules, alerts, or exports could be mistaken for medical advice: follow the prescriber’s instructions; confirm uncertainties with a qualified professional; do not use the tool to change treatment.
- **100% offline operation and browser-local storage.** Core data entry, checks, scheduling, printing, and export work without network access. Data stays on the current device/browser profile. No account, telemetry, analytics, remote sync, or external API calls are part of this stage’s scope. The UI must explain that clearing browser data or changing devices may remove the record, and provide a deliberate local export/backup path in a later stage.
- **Zero external API keys.** No API key or third-party service is required or embedded.
- **Zero real patient data in development, demos, tests, screenshots, and repository fixtures.** Use synthetic examples only. Avoid collecting identifiers not needed for organizing a medicine plan.

## Functional requirements

### 1. Active-salt duplicate and daily maximum guard

- Allow each medicine entry to hold the prescribed brand/display name, active ingredient(s), strength, dose amount, route/form, frequency, and source/verification status.
- Compare active ingredients across entries, not only brand names, and flag likely duplicates even when the brands differ.
- Aggregate the user-entered planned amount over a configurable 24-hour window and compare it with an explicitly sourced, versioned reference maximum where available.
- Show the arithmetic, units, assumptions, ingredient identity, reference/source, and uncertainty behind each alert. Never silently assume tablet strength, combination-product composition, patient-specific allowance, or missing dose instructions.
- Treat a missing/ambiguous ingredient, strength, unit, or reference as “cannot verify”; do not show “safe” or suppress a warning on that basis.
- Provide a clear path to mark a warning as reviewed by a human without treating that action as clinical clearance.

### 2. Constraint-based daily dose scheduler

- Build a day view from user-entered dose instructions and constraints, including wake and sleep windows, meal windows, pre/post-meal requirements, minimum spacing, fixed times, and allowed time ranges.
- Place flexible doses only when all entered constraints can be satisfied. Preserve prescribed times and phase dates as entered.
- Detect impossible or underspecified schedules and explain the conflicting constraints; do not invent a workaround or alter the prescription.
- Handle overnight schedules, daylight-saving/time-zone changes where applicable, missed-dose situations, and overlapping medicines explicitly. For missed doses, direct the user to the prescription/professional rather than calculating a catch-up dose.
- Make the schedule understandable in local time and printable without requiring browser notifications.

### 3. Multi-phase taper and strip countdown engine

- Represent courses as dated phases, each with its own user-entered dose/frequency, start/end rule, and transition to the next phase. Support gradual step-downs and differing phase lengths.
- Validate date continuity and surface gaps, overlaps, ambiguous end dates, and inconsistent quantities for review. Never extrapolate a taper phase.
- Track physical stock by medicine/strength/form, pack or strip size, opening balance, additions, and recorded doses. Calculate an estimated remaining count and show the inputs used.
- Account for stock adjustments, damaged/lost tablets, part strips, and manual recounts. Stock shortage is a logistics warning, not permission to reduce, substitute, or stop treatment.
- Countdown estimates must distinguish scheduled consumption from confirmed administration; missed/unconfirmed doses must not be silently deducted as consumed.

### 4. Printable A4 Caregiver Fridge Chart (SVG)

- Generate a self-contained, print-ready A4 SVG from the selected household plan, with patient-chosen display label, date range, readable medicine/time/meal columns, taper phase markers, and a prominent informational disclaimer.
- Support portrait layout and ensure content is not clipped when printed. Use legible type, sufficient contrast, and a text alternative or selectable SVG text.
- Include only the data needed for the chart. Do not expose unnecessary identifiers.
- Label the chart as user-entered and show its generated date/time so stale copies can be recognized.

### 5. `.ics` calendar export

- Export selected scheduled doses as a standards-based `.ics` file with clear event names, local-time handling, and meal/spacing notes where appropriate.
- Include stable event identifiers and updates/cancellations when re-exporting a changed plan, without embedding patient identifiers by default.
- State that calendar events are reminders based on user-entered instructions and may not fire offline or on every device. The app must not claim delivery or administration based on an event.
- Do not include unsupported dose changes or create catch-up events for missed doses.

## Cross-cutting behavior and edge cases

- Support multiple people and caregivers on one device while making the selected person and plan unmistakable; keep records local and provide a deliberate way to remove them.
- Handle brand-name collisions, combination medicines with multiple active ingredients, alternate spellings, unit conversions, liquids, split tablets, and strength-per-unit versus dose-total distinctly. Require human verification when mapping is uncertain.
- Prevent accidental duplicate entries from being treated as separate confirmed medicines without review, while preserving the original user-entered records.
- Explain all warnings in plain language, distinguish data-entry uncertainty from a detected conflict, and provide the specific fields a user should verify.
- Keep an audit-friendly edit history for plan changes within the local record, including who/when if caregivers choose to enter that information; do not imply it proves a dose was taken.
- Core workflows remain usable offline, keyboard-accessible, and printable. A fresh browser profile with no network must be able to open and use the app after its files have been made available locally.

## Stage 1 success criteria

Stage 1 is complete when the team can explain the household problem, name the primary users, state the non-diagnostic boundary and offline privacy promise, and turn every requirement above into observable acceptance criteria in the next stage. Any feature that cannot safely distinguish verified instructions from assumptions remains unresolved and must be surfaced for human review.
