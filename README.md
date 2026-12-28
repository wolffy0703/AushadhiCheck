# AushadhiCheck

**An offline-first household organizer for prescription schedules and medicine-strip stock.** AushadhiCheck helps Indian families put user-entered medicine details, meal timing, duplicate-salt prompts, taper phases, and strip counts into one local plan.

**Live demo:** [https://wolffy0703.github.io/AushadhiCheck/](https://wolffy0703.github.io/AushadhiCheck/)

> **Household safety notice:** AushadhiCheck is informational and organizational only. It does not diagnose, prescribe, approve a regimen, or tell anyone to start, stop, change, or catch up on a dose. Follow the prescriber's instructions, check each physical medicine pack, and ask a qualified health professional about uncertainty. Alerts and schedules are not clinical clearance.

## Features

- **Active-salt duplicate and reference-threshold guard** expands known products into listed active ingredients, totals entered daily amounts where possible, and surfaces duplicate or reference-context uncertainty for human review.
- **Constraint-based meal and timing scheduler** lays out entries around the household's wake, meal, and sleep times while preserving entered meal rules and minimum spacing. Unworkable constraints remain visible as conflicts.
- **Multi-phase taper and strip depletion forecaster** applies explicitly entered course phases and stock counts to estimate remaining course quantity and a possible strip depletion date.
- **Printable A4 Caregiver Fridge Chart SVG** provides a large-print household view with schedule, warnings, stock estimates, and a safety disclaimer.
- **`.ics` calendar export** creates dated reminders for importing into a calendar app. Calendar reminders do not confirm that a dose was taken and may not fire offline.
- **Offline browser use and local backup** keep the household plan in browser storage. No account, external API key, or runtime service is required. JSON backup export and import are available in the UI.
- **One-click synthetic demos** make the overlap alert and taper/meal scheduling flows easy to explore without real patient data.

## Architecture

![AushadhiCheck offline architecture](docs/architecture.svg)

| Folder | Responsibility |
| --- | --- |
| `src/lib/` | Zero-dependency UMD engines for the salt reference database, salt guard, dose scheduler, taper and stock forecast, and SVG/ICS exports. |
| `public/` | Static browser UI, CSS, validated local-storage adapter, web app manifest, and service worker cache. |
| `test/` | Deterministic Node built-in unit, edge-case, UI asset, and end-to-end integration tests using synthetic fixtures. |
| `.codex/skills/` | Reusable project workflows, including the safety-audit skill. |
| `docs/` | Understand and plan briefs, architecture diagram, and caregiver user guide. |

The browser UI loads the same `src/lib/` modules that Node tests require. Domain calculations take their inputs explicitly; browser storage, printing, and downloads stay at the UI boundary.

## Run locally

Requirements: Node.js for tests. No package installation is needed; there are no runtime dependencies.

From the repository root, run the complete test suite:

```sh
node --test
```

The Stage 5 suite has **48 passing tests**. Tests verify software behavior with synthetic records; they do not establish clinical validity.

To open the UI directly, open `public/index.html` in a browser. Browser storage and the core interface work locally; service-worker offline caching requires a secure context such as `localhost` or HTTPS. For that, start Python's built-in static server from the repository root:

```sh
python -m http.server 8000
```

Then open [http://localhost:8000/public/](http://localhost:8000/public/). Stop the server with `Ctrl+C`. The application itself has no server-side component and makes no API calls.

## Eight-stage Codex lifecycle

| Stage | Focus | AushadhiCheck milestone |
| --- | --- | --- |
| 1. Understand | Define the household problem and safety boundary | Problem brief and target users in `docs/01-understand.md`. |
| 2. Plan | Set schemas, architecture, and repository guardrails | `AGENTS.md`, technical plan, architecture SVG, and safety-audit skill. |
| 3. Build | Implement the product | Core engines in `src/lib/` and offline browser UI in `public/`. |
| 4. Test | Exercise expected behavior and edge cases | Built-in Node test suite under `test/`. |
| 5. Review | Audit safety and connect full workflows | Safety hardening and caregiver-flow integration test. |
| 6. Document | Explain the product and how to use it | This README and `docs/USER-GUIDE.md`. |
| 7. Ship | Prepare a reviewed release | Next lifecycle stage. |
| 8. Automate | Make repeatable checks and maintenance easier | Next lifecycle stage. |

## More information

- [Caregiver user guide](docs/USER-GUIDE.md)
- [Stage 1 problem brief](docs/01-understand.md)
- [Stage 2 technical plan](docs/02-plan.md)
- [Architecture diagram](docs/architecture.svg)

