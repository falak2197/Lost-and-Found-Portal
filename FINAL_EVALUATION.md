# LostFound frontend evaluation

14 December 2026 | Chitkara University FEE-II (25CSE0203) | PBE-III | 40 marks

The academic references are the course handout and the 11 December 2026 evaluation notice in docs. The application is generic and does not establish institutional affiliation. This guide describes the standalone version. Earlier audit estimates and hosted-service checks do not apply to it.

## Rubric evidence

| Criterion | Maximum | Demonstrable evidence |
|---|---:|---|
| HTML5, CSS3, JavaScript and responsiveness | 8 | src/styles/global.css and page styles demonstrate Grid, Flexbox, breakpoints and reduced motion. Navbar, FormInput and useDialogFocus demonstrate labels, keyboard events, focus and refs. src/utils/imageUtils.js uses promises, FileReader and canvas. |
| React architecture, routing and state | 10 | src/App.jsx uses BrowserRouter, lazy imports, Suspense, nested routes, protected routes and a 404. ReportRoute uses URL parameters. AuthContext and ItemContext share state. ReportItemForm and ClaimPanel use controlled fields. useListingFilters and useSimilarItems use memoization. Session restoration, event listener cleanup and callbacks demonstrate useEffect and useCallback. |
| REST API and asynchronous workflows | 5 | **Gap**. The standalone app makes no REST requests for accounts or CRUD. Web Crypto, image compression, model loading, asynchronous handlers, pending states and errors demonstrate asynchronous JavaScript. LocalStorage is synchronous. Promise wrappers and model downloads do not establish REST integration. The absent-API band is 0-1. |
| Testing, quality, GitHub and deployment | 7 | Jest, React Testing Library, validation and production code splitting are implemented. package.json, vite.config.js, tests and vercel.json provide evidence. Show actual GitHub history, submission and a working hosted URL only if available. |
| Individual technical viva and contribution | 5 | Each student should identify their own commits and explain a feature, design decision, defect and regression test independently. |
| Presentation | 5 | Explain the problem and workflow (2), demonstrate the portal coherently (2) and communicate professionally (1). |

No marks are guaranteed. The notice requires regular GitHub updates, submission and significant personal contribution. Preserve genuine evidence and follow the university's academic integrity and attendance requirements.

## Verified on the standalone version

- npm test passed 71 tests in 9 suites. tests/auth.test.jsx uses Node Web Crypto in jsdom to check salted hashing, duplicate rejection, sign-in, restoration, profile edits, suspension and error handling.
- tests/storage.test.js covers local CRUD, private field omission, claim decisions, contact and moderation state, malformed records and quota failures. Other suites cover validation, filters, matching, image races, route guards, keyboard behavior and permissions. Some UI tests isolate components with fixtures.
- npm run build passed with 1,025 transformed modules. The dependency lock and compiled JavaScript scan found no remaining hosted SDK references. No backend configuration is required.
- tests/workspace.test.jsx covers role restrictions, account state, archiving, claim decisions, inbox actions, notifications, scheduled announcements, analytics, export contents, backup validation, quota failure and confirmation cancellation. The admin workspace uses AdminDashboard.jsx, Management.jsx and AdminTools.jsx under src/pages. See src/services/workspace.js, events.js and dataTools.js for the corresponding operations.
- An isolated Chrome development session used synthetic accounts for registration, login, contact, report creation, suspension and reactivation, archiving and restoration, in-app replies, notice publication and a JSON round trip. The test captured the download in memory and restored it via the file input. It did not verify saving files to disk. Workspace sections were checked for horizontal overflow at 360, 768 and 1440 pixels. Live AI inference was not rerun.
- The restored interface uses the top navigation from 202bdb4 and keeps sidebar expansion specific to the administrator workspace. Route tests cover both layouts and active report counts. Headless Chrome checks covered navigation, registration, sign-in, report creation, claims, history and administrator access. Layout checks at 320, 390, 768, 1024 and 1440 pixels found no page-level horizontal overflow on the tested screens. Live MobileNet inference was not repeated.
- After the signup change, isolated Chrome sessions exercised public and legacy pages, route guards, the 404 page, Gmail registration, login, both reporting forms, detail and edit routes, claim submission and acceptance, resolved history and separate administrator setup. The production preview covered lost report creation and both nested lost routes. The development server covered the other browser checks. Live model inference was not retested.
- Before the signup change, a headless Chrome production preview used real browser storage and synthetic data without service mocks. Three accounts exercised registration, login, logout, found-report creation, ownership claim, acceptance, resolved history and access to the admin accounts tab. The stored account list did not contain the submitted plaintext password.

## Short viva sequence

1. Explain the single-browser scope and register two sample students. Register a third student and follow the separate administrator setup in README.md on the development server. Switch accounts by logging out on the same origin.
2. Submit a found report. Show validation, compression and optional identification. Explain that a model prediction is only a suggestion.
3. Search and sort as the second account, compare opposite-type reports and open a dynamic detail URL. Submit a claim. Demonstrate that the peer UI omits proof and edit actions.
4. As the owner, edit the public description and accept the claim. Show history after reload. Use a disposable report to demonstrate deletion.
5. Demonstrate a moderation decision and inbox message as admin. Show the test summary and production build. Explain why a local role check is bypassable and which rubric criterion requires a real REST service.

## Remaining checks and limitations

- Manually check a real phone, screen reader and target browser quota. Recheck real MobileNet inference with representative sample photos and network failure. The earlier browser inference run was on a previous version and did not prove accuracy.
- The portal has no cross-device data sharing, email verification, password reset, server authorization or remote recovery. Do not use real personal information or valuable passwords. LocalStorage can be inspected, altered, blocked or erased.
- Live deployment and remote Git submission were not performed during this migration. After approval verify HTTPS, direct route refresh and local persistence on the actual hosting origin. No deployment secrets are required.

## Historical checks (earlier versions only)

The original baseline audit on 13 December 2026 at `ada73b2` recorded these results. They do not describe the current build.

| Command | Original result |
|---|---|
| `npm.cmd ls --depth=0` | Installed direct dependencies listed successfully. Node v24.21.0. |
| `npm.cmd run build` | Passed in 7.91 seconds, 1,344 modules transformed. Main JS 271.99 kB, CSS 51.16 kB, hero 2,688.74 kB. Minified graph_model 651.32 kB and dist JS 1,281.32 kB exceed Vite's 500 kB warning threshold. Deferred files are not all initial payload. |
| `npm.cmd test --if-present` | No test script. No repository test suite executed. Only dev, build and preview scripts exist. |

The earlier AI recognition checkpoint recorded the following checks. They were not repeated as part of the current copy review.

- `npm.cmd run build`: Passed (exit code 0, 13.34s).
- Automated Chrome verification (`verify-browser.mjs`): Passed (exit code 0).
