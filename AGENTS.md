# AushadhiCheck Repository Guide

## Mission and safety boundary

AushadhiCheck is an offline-first household organizer for user-entered prescription and medicine-strip information. It is informational and organizational only. It must never diagnose, prescribe, choose or substitute a medicine, approve a regimen, change a dose, calculate a missed-dose catch-up, or tell someone to start or stop treatment. Keep this boundary visible in the UI and every generated artifact that could be mistaken for instructions. Flag uncertainty for review by a qualified professional.

Use synthetic data only in source, tests, examples, screenshots, and documentation. Do not add real patient details.

## Architecture

- `src/lib/` contains zero-dependency JavaScript engines. Modules are plain ECMAScript modules with deterministic, side-effect-free domain functions wherever possible.
- `public/` contains the browser-native HTML, CSS, and vanilla JavaScript UI. It should deploy as static files and run with no application server or external API keys. Core behavior must work without network access.
- Persist household data only in browser-local LocalStorage or IndexedDB. Storage adapters belong at the UI boundary; pure domain engines receive data as arguments and return results. Do not add telemetry, remote sync, analytics, or network requests.
- Use Node.js built-in `node:test` and `node:assert/strict` for tests. The domain engines must run directly under Node without a DOM, bundler, install step, or browser globals.
- Keep exports such as SVG and `.ics` generation as pure functions that return strings. Browser download/print actions are handled by the UI.

## Coding conventions

- Use modern vanilla JavaScript, ES modules, two-space indentation, semicolons, and `const` by default. Use `let` only when reassignment is needed.
- Prefer small named functions, explicit inputs/outputs, descriptive identifiers, and narrow module responsibilities. Avoid hidden mutable module state and implicit current time; pass dates, timezone assumptions, and reference versions explicitly.
- Validate external/user-entered values at boundaries. Preserve original input and report structured validation issues; do not silently coerce missing, ambiguous, or invalid medicine data into a confident result.
- Represent dates/times and units explicitly. Avoid locale-dependent parsing and rounding. Document units in names or schema fields, and use stable ordering for generated output.
- Keep browser-only APIs out of `src/lib/`. No dependencies, build tools, CDN assets, remote fonts, or external API keys without changing the architecture plan first.

## Deterministic pure-function rules

- Salt checking, dose arithmetic, scheduling, taper evaluation, inventory projection, and export generation must be deterministic for the same input and explicit reference data.
- Do not read the clock, browser storage, random values, network, or global configuration inside a domain calculation. Pass a reference timestamp, timezone, data version, and configuration as arguments when relevant.
- Return structured results, including unresolved/invalid states and reasons. Never treat unknown ingredient identity, strength, units, meal timing, or course phase as a safe/clear outcome.
- Scheduling must preserve all stated prescription constraints or return a conflict. It must not modify dose, frequency, or phase dates to make a schedule fit. Taper logic must only apply explicit phases and dates.
- Salt matching must retain evidence/provenance and distinguish exact verified matches from uncertain aliases. A duplicate or maximum-dose alert is a prompt for human review, not a clinical conclusion.
- Keep calculations in explicit units and define time-window semantics. Tests must cover boundaries, rounding, overlapping windows, and unresolved input paths.

## Test expectations

- Run the suite with `node --test` from the repository root. Tests use only Node built-ins and synthetic fixtures.
- Each new or changed domain rule needs tests for ordinary cases, boundary cases, malformed or missing data, conflicts, and deterministic repeatability.
- Add regression coverage for any fixed bug. Do not use network access, real patient data, or browser globals in domain tests.
- UI changes should be checked for offline operation, accessible labels and keyboard flow, visible safety disclaimers, and accurate representation of unresolved states.
- Tests verify software behavior only. They do not establish clinical validity or replace review of the underlying references and rules.
