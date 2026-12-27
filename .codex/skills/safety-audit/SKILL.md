# Safety Audit Skill

Use this skill whenever adding or changing a medicine rule, safety alert, scheduler behavior, taper/inventory calculation, medicine-related UI, or generated caregiver output in AushadhiCheck.

## Audit steps

1. **Read context first.** Review `AGENTS.md`, `docs/01-understand.md`, and `docs/02-plan.md` sections relevant to the change. Keep the product informational and organizational. It must not diagnose, prescribe, select/substitute a medicine, approve a regimen, change a dose, or advise starting/stopping treatment.
2. **Check the disclaimer.** Confirm that the affected screen, alert, SVG, or `.ics` output makes clear that data is user-entered and unverified where appropriate, that the output is not medical advice or clinical approval, and that uncertainty should be confirmed with a qualified professional. Do not imply that a review click or absence of alerts means safe use.
3. **Trace every medicine fact.** For ingredient mappings, strength, units, or reference maxima, require explicit provenance, version, scope, and checked date. Do not infer composition from a brand name or introduce a universal patient limit. Missing/ambiguous source data must remain unresolved and visible.
4. **Inspect deterministic math.** Domain calculations must be pure functions with explicit time, timezone, units, reference dataset, and configuration inputs. Check arithmetic, interval boundaries, rounding, phase transitions, spacing, duplicate aggregation, and null/malformed inputs. The same inputs must return the same structured output.
5. **Check constraints and failure paths.** Schedulers may only satisfy entered constraints or report a conflict. Taper logic may only use explicit phases. Do not generate missed-dose catch-up instructions. Do not subtract unconfirmed doses as confirmed stock use. Explain why unresolved or conflicting results occur.
6. **Check offline behavior.** `src/lib/` must not depend on browser globals, network, storage, current clock, randomness, third-party packages, CDN resources, or external API keys. UI and exports must work from local static files. Browser storage stays local and must not silently sync.
7. **Check data minimization and access.** Use synthetic test data only. Avoid identifiers not necessary for organizing the plan. Generated SVG/ICS should omit patient identifiers by default.
8. **Require tests.** Add `node:test` coverage for normal, boundary, invalid/missing, conflicting, and deterministic repeatability cases. Use Node built-ins and synthetic fixtures only. Run `node --test` when asked to verify; tests do not establish clinical validity.
9. **Report findings plainly.** Summarize the change, safety/privacy risks found, tests run, and unresolved decisions. If an unsafe inference or missing reference is present, recommend preserving an unresolved state and requiring human review rather than weakening the guardrail.

## Review checklist

- [ ] No diagnosis, prescribing, substitution, dose adjustment, or treatment stop/start advice
- [ ] Disclaimer appears in context and output and does not imply clinical approval
- [ ] Medicine data and limits have traceable provenance/version/scope
- [ ] Unknown or ambiguous data cannot become a green/clear state
- [ ] Calculations use explicit units and time semantics and are deterministic
- [ ] Scheduling/taper logic preserves entered instructions or surfaces conflict
- [ ] Offline static operation, local-only storage, and zero external API keys remain intact
- [ ] No real patient data or unnecessary identifiers are introduced
- [ ] Synthetic `node:test` coverage addresses boundaries and failure paths
