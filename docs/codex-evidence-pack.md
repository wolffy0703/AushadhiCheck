# AushadhiCheck — Codex Evidence Pack

**Submission-ready project record.** This Markdown file summarizes the project, its eight-stage lifecycle, repository evidence, verification, and safety boundaries. It is intentionally text-only and well under 10 MB.

## Project metadata

| Field | Value |
| --- | --- |
| Project title | AushadhiCheck |
| Author | Vishal Shelar (`wolffy0703`) |
| Workshop attendance date | 26 Dec 2026 |
| GitHub repository | <https://github.com/wolffy0703/AushadhiCheck> |
| Live URL / GitHub Pages target | <https://wolffy0703.github.io/AushadhiCheck/> |
| Product | Offline-first browser-native prescription and medicine-strip household organizer |
| Safety boundary | Informational and organizational only; not diagnosis, prescribing, or clinical approval |

## Lifecycle record

Git hashes and author timestamps below are taken from the repository history (`git log --stat --reverse` and `git log --reverse --format="%H %aI %s"`). Times are shown in the commit's recorded India Standard Time offset, UTC+05:30. Stage 3 was delivered in two commits. Stage 5 also has a separate PR merge commit.

| Stage / commit | Recorded time (IST) | Prompt summary | Codex outputs and decisions | Files produced or changed |
| --- | --- | --- | --- | --- |
| **1. Understand** — `4eb4eb913d33488c96b08f924fb102cc2dfe4089` | 2026-12-27 18:03:32 +05:30 | Define the Indian household medicine-management problem, caregiver personas, non-diagnostic scope, privacy promise, and requirements. Initialize the repository and `main`. | Wrote the problem brief around multi-medicine coordination, brand-name duplicate salts, meal timing, tapers, and physical strip stock. Set the household organizer boundary and synthetic-data/privacy expectations. | `.gitignore`; `docs/01-understand.md` |
| **2. Plan** — `1c9d3e2e0194a2ea33786c6bb714b40f4e15989f` | 2026-12-27 18:06:50 +05:30 | Specify schemas, the five engine modules, architecture, coding guardrails, and a reusable safety-audit skill. | Defined zero-dependency Node/browser architecture, explicit unresolved states, deterministic calculations, strict non-diagnostic behavior, and the `node --test` expectation. | `AGENTS.md`; `docs/02-plan.md`; `docs/architecture.svg`; `.codex/skills/safety-audit/SKILL.md` |
| **3. Build — core engines** — `29e25a4615e1bb21c23bf85ae9d20fa081654fe6` | 2026-12-27 18:21:58 +05:30 | Build UMD-compatible salt reference, duplicate and threshold analysis, constraint scheduler, taper and inventory forecasts, and pure export generators. | Implemented the five no-runtime-dependency domain modules and an initial Node test file. Kept input ambiguity and constraints in structured results. | `package.json`; `src/lib/saltDatabase.js`; `src/lib/saltGuard.js`; `src/lib/doseScheduler.js`; `src/lib/taperEngine.js`; `src/lib/exportGenerators.js`; `test/engines.test.js` |
| **3. Build — offline UI** — `faf37267eab9f3d6a22cb2c8941ba7ab0e1a5d1a` | 2026-12-27 18:38:35 +05:30 | Build the responsive static caregiver UI, demo plans, browser persistence, exports, and PWA assets using the existing UMD modules. | Added the browser workflow and local PWA cache, with no external runtime API key or server component. | `public/index.html`; `public/css/style.css`; `public/js/app.js`; `public/manifest.webmanifest`; `public/sw.js`; adjustments to `src/lib/exportGenerators.js` and `test/engines.test.js`; `test/public-ui.test.js` |
| **4. Test** — `31b1b105930618da00dad66838ed89dc7ef4b0b1` | 2026-12-27 20:31:42 +05:30 | Add deterministic unit and edge-case coverage for each domain engine using Node built-ins and synthetic data. | Added tests for brand matching, salt aggregation, schedule constraints, course phases and inventory, and SVG/ICS behavior. | `test/doseScheduler.test.js`; `test/exportGenerators.test.js`; `test/saltDatabase.test.js`; `test/saltGuard.test.js`; `test/taperEngine.test.js` |
| **5. Review** — `7441349dee3b4482d6f2ee9c56f364d9e1871c89` | 2026-12-27 20:42:54 +05:30 | Apply the safety-audit skill, harden real edge cases, and integrate preset, engine, and caregiver export behavior. | Added structural local-storage corruption handling; made invalid dose units, missing course start dates, XML/ICS escaping, and invalid calendar dates remain unresolved or safe; refreshed PWA caching; added a synthetic end-to-end flow. | `public/js/localState.js`; updates to `public/index.html`, `public/js/app.js`, `public/sw.js`, `src/lib/doseScheduler.js`, `src/lib/exportGenerators.js`, `src/lib/saltGuard.js`, `src/lib/taperEngine.js`; `test/integration.test.js`; `test/localState.test.js`; updates to engine/UI tests |
| **5. Review — PR merge** — `a16ea03af08dddd6fa306bc4ad4d8c5b0eab93bb` | 2026-12-28 13:53:13 +05:30 | Merge the Stage 5 review branch. | Git records GitHub Pull Request **#1**, merging `feat/stage5-safety-and-e2e-review` into `main`. The project workshop record identifies `@codex review` as part of this review workflow. | Merge of the Stage 5 files listed above |
| **6. Document** — `b781f6c96739731c2153f9e8989477d875386f1f` | 2026-12-28 13:55:40 +05:30 | Write judge-ready project overview and a simple caregiver guide. | Documented feature scope, local verification, lifecycle progression, and the three-step demo/entry/export workflow with the safety boundary. | `README.md`; `docs/USER-GUIDE.md` |
| **7. Ship** — `86eeca3ed0ca73ebf665c2034f1f02d1e9d71927` | 2026-12-28 14:04:11 +05:30 | Prepare root entry and repository-relative asset paths for GitHub Pages subpath deployment. | Added a root redirect with a visible fallback and the live-demo URL. Existing app, manifest, and service-worker asset paths were checked as relative to the `/AushadhiCheck/public/` deployment path. | `index.html`; `README.md` |
| **8. Automate** — `9d2ea674cbf89e7837ba578bc627a0cb2a1fd254` | 2026-12-28 14:13:29 +05:30 | Add Node 24 GitHub Actions CI, inspect the complete commit history and workspace artifacts, and generate this evidence pack. | Configure push/PR-to-main and weekly CI; run `node --check` on all core/UI/service-worker scripts and `node --test`; record project metadata, stage decisions, outputs, and safety evidence. | `.github/workflows/ci.yml`; `docs/codex-evidence-pack.md` |

### Prompt-to-output progression

1. **Understand:** identify the household coordination problem and define what the tool must never claim.
2. **Plan:** convert that brief into schemas, engine boundaries, repository conventions, and a safety review method.
3. **Build:** implement pure domain calculations first, then wire them into an offline browser interface and exports.
4. **Test:** verify normal, invalid, boundary, conflict, deterministic, and export cases with synthetic fixtures.
5. **Review:** audit safety and privacy paths, harden storage/export/scheduling edge cases, then connect the flow in an integration test and merge PR #1.
6. **Document:** explain project value, setup, lifecycle, and caregiver steps.
7. **Ship:** make the GitHub Pages root URL open the app and retain working paths below the repository subpath.
8. **Automate:** put syntax and regression checks on a recurring and change-triggered CI workflow; preserve this complete project record.

## Model and capability summary

The following workshop/session details were supplied for this submission and are recorded here as project-owner-provided metadata; they are not encoded in Git commit objects:

- **Model:** `6 Luna`
- **Reasoning effort:** High
- **Repository setup:** `/init`-style repository onboarding and `AGENTS.md` guardrails
- **Custom skill:** `.codex/skills/safety-audit/SKILL.md`, used to review medicine rules, disclaimers, deterministic behavior, local storage, and offline compatibility
- **Pull request:** GitHub PR **#1** merged Stage 5; the workshop record specifies `@codex review`
- **Test verification:** Node built-in `node:test`; latest local verification in this stage reports **48/48 passing**
- **Static deployment:** GitHub Pages configured for `https://wolffy0703.github.io/AushadhiCheck/`; root `index.html` redirects to the app under `public/`
- **CI automation:** `.github/workflows/ci.yml` uses Node.js 24, runs syntax checks and `node --test` on pushes and pull requests targeting `main`, plus a weekly schedule

## Verification record

### Local checks

- Runtime: Node.js `v24.19.0` in the Stage 8 workspace.
- Test command: `node --test`.
- Result: **48 tests, 48 passed, 0 failed, 0 cancelled, 0 skipped, 0 todo**.
- Syntax checks: `node --check` passed for `src/lib/*.js`, `public/js/app.js`, and `public/sw.js`.
- Dependency footprint: no external runtime dependencies; the repository test command uses Node's built-in runner and assertions.

### Safety, privacy, and offline evidence

- **Non-diagnostic scope:** the browser UI has a prominent safety banner and footer. The salt guard, scheduler, and taper engine return informational disclaimers. SVG and `.ics` outputs include safety language and limits on interpreting reminders.
- **No clinical clearance:** unknown or malformed entries are unresolved; schedule conflicts remain visible; alerts and an absence of alerts are not described as clinical approval.
- **Synthetic data:** demo presets and tests use synthetic examples. No real patient records are included in the project fixtures.
- **External APIs and credentials:** source/UI/test inspection found no third-party API integration, API key, password, or client-secret requirement. The service worker's `fetch()` is a same-origin asset cache/network fallback; it is not a call to a medicine API or remote patient-data service. Curated reference provenance links are metadata, not runtime API calls.
- **Local storage:** household data is stored through the browser-local validated storage adapter. Corrupt or unsupported saved data is preserved until the user imports, deletes, or explicitly replaces it; it is not silently treated as a valid plan.
- **Offline PWA:** the service worker precaches the HTML, CSS, JS, manifest, and local engine files and scopes its asset fetch/cache behavior to the app's own origin. The app needs no service backend or external API key.
- **XSS/export handling:** UI rendering uses text-safe DOM APIs; generated SVG escapes text and removes invalid XML characters; ICS text escapes line breaks and separators, and event creation validates dates and timestamps.
- **Privacy limits:** local browser storage and exported JSON are accessible to someone with access to that browser profile or file. A printed chart and calendar events can also be shared by their recipient. The app does not claim device-level encryption.

### CI behavior and limits

The workflow is defined in `.github/workflows/ci.yml`. Its first hosted run occurs after this commit is pushed and GitHub Actions processes the event; the passing result above is from local execution. CI verifies code syntax and software behavior only. Neither local tests nor CI establish clinical validity of medicine references, schedules, or treatment choices.

## Workspace artifact inventory

| Artifact | Evidence role |
| --- | --- |
| `docs/01-understand.md` | Stage 1 problem, personas, safety/privacy boundary, and requirements |
| `AGENTS.md` | Architecture, conventions, deterministic rules, and testing guardrails |
| `docs/02-plan.md` | Stage 2 schemas, module plan, and implementation contract |
| `docs/architecture.svg` | Offline UI, local persistence, five engines, tests, and data-flow diagram |
| `.codex/skills/safety-audit/SKILL.md` | Reusable safety/privacy/offline audit workflow |
| `src/lib/` | Salt reference, salt guard, scheduler, taper/stock engine, and export generator |
| `public/` | Browser UI, CSS, validated storage adapter, manifest, service worker, and root redirect |
| `test/` | Engine, export, storage, UI-asset, and integration tests |
| `README.md` | Value proposition, feature map, diagram, local setup, and lifecycle table |
| `docs/USER-GUIDE.md` | Three-step caregiver guide |
| `.github/workflows/ci.yml` | Node 24 syntax and test automation |

## Repository provenance

All pre-Stage-8 commits, including the PR merge, are listed above with their exact hash, author timestamp, subject, and changed file groups, as emitted by `git log --stat --reverse`. The Stage 8 implementation commit above is the requested automation/evidence commit. This final pack revision records its repository-generated hash and author timestamp; the revision is committed immediately afterward so the submitted file contains exact Stage 8 provenance.

