# Campus Lost & Found Portal · PBE-III audit

13 December 2026 · Front End Engineering-II (25CSE0203) · `final-evaluation-upgrade` · `ada73b2`

**Estimated technical score of 17/30.** The portal can demonstrate a substantial single-browser React workflow. Two students using different devices cannot exchange reports through it. The largest opportunities are demonstrable REST CRUD, automated tests, verified deployment and nested item routes. Use synthetic data only until access controls are enforced outside the browser.

I read the [course handout](docs/CHO_FEE-2_25CSE0203.pdf) (sections 2, 6, 7 and 11–13) and both scanned pages of the [11 December evaluation notice](docs/Rubrics%20PBEIII%20B2025%20AIML.pdf) (CUIET/CSE/AI/2026/186). The notice sets 35 marks for project work and viva plus 5 for presentation. The handout's syllabus percentages are separate from this marking scheme. Both PDFs were present locally in untracked `docs/`.

## 1. Existing architecture

- `index.html` provides language, viewport, metadata, Google Fonts and the React mount. `src/main.jsx` mounts StrictMode and global CSS. Installed versions include React/DOM 18.3.1, React Router DOM 6.30.6, Vite 5.4.21 and React plugin 4.7.0. `package-lock.json` is tracked. `vite.config.js` enables the React plugin.
- `src/App.jsx` wraps BrowserRouter in AuthProvider and ItemProvider. The latter consumes the former. A location effect updates title and scroll. ToastNotification is global. Home, About, Contact, Login, Signup and Loading are public. Loading redirects home after five seconds. LostItems, FoundItems, ReportLost, ReportFound and Profile use VerifiedStudentRoute. AdminDashboard uses AdminRoute. Five legacy HTML paths remain.
- `src/context/AuthContext.jsx` exposes session, profile, role and ownership through useAuth. `src/context/ItemContext.jsx` exposes lists, mutations, moderation, messages and timed feedback through useItems. Both are custom hooks. Page state owns filters, modal selection, forms and tabs. There is no separate hooks folder needed.
- `src/utils/storage.js` supplies campus settings, categories, labels, IDs, seed records and JSON LocalStorage adapters. The current user ID links to a user record. Public fields and private proof are keyed by item ID in separate local collections. Creation writes private data first and attempts rollback on public write failure. The report counter is best effort.
- `src/styles/` contains global, home, about, auth, contact, items, report, portal and loading CSS. These are global stylesheets imported by components/pages. Flexbox, Grid, animations and max-width queries adapt navigation, forms, cards and dashboards. Examples include `global.css` lines 636–688, `items.css` 307–370 and `portal.css` 373–420.

## 2. Implemented features

| Workflow | Source evidence and actual behavior |
|---|---|
| Navigation and feedback | Navbar and Footer supply landmarks and links. Navbar toggles mobile navigation and role-specific actions. FormInput forwards refs to controlled inputs, selects and textareas. ErrorMessage, SuccessMessage, LoadingSpinner and ToastNotification provide feedback with several live regions. |
| Accounts | Signup and Login normalize and validate input, check local duplicates and suspension, and support return navigation. Profile edits student fields and displays report history. |
| Reports | ReportLost and ReportFound reuse ReportItemForm. It collects approximate public details and separate contact/proof fields. imageUtils.js checks image MIME prefix and 10 MiB size, then uses FileReader, Image and canvas to produce JPEG data up to 600×600 at the form's 0.78 quality setting. |
| Discovery | LostItems and FoundItems use SearchBar, FilterSection, memoized filterItems.js, ItemCard and ItemDetailsModal. Search covers name, description, location and category. Date, category and location filters narrow newest-first results. Active lists exclude resolved items. Cards use placeholders. Owners can resolve or delete. |
| Matching | similarItems.js uses normalized text, token/bigram Dice similarity and weights of 50 for name, 25 for category, 15 for location and 10 for date. It excludes self, same-type and resolved candidates by default, ranks by score then recency and returns up to six. SimilarItemsSection renders suggestions. Lost submissions search automatically, found submissions optionally. |
| AI assistance | aiObjectRecognition.js dynamically imports TensorFlow.js 4.22.0 and MobileNet 2.1.1, caches model loading, clears failed loads and classifies three labels locally. Recognition and category confidence thresholds are 10% and 35%. The form supports manual entry, request IDs and abort checks. Classification suggests fields. Matching uses report metadata. Neither establishes ownership. |
| Moderation and support | Students can submit suspicious listing reports. AdminDashboard has report, flag, student and message tabs, inspection, resolution, deletion and suspension controls. Contact saves to the local admin inbox. |

## 3. Confirmed problems and risks

Paths below are relative to `src/` unless otherwise indicated. Findings come from code inspection except where a probe is identified. Conditional failures are described as risks.

| Priority | Evidence | Consequence and correction |
|---|---|---|
| Critical | `context/AuthContext.jsx` register, login and startup effect, `utils/storage.js` initializePortalStorage, `pages/Login.jsx` and root README | Plaintext passwords, seeded admin credentials, role, suspension and current UID are client-controlled. sanitizeUser strips the password only from returned copies. Registration assigns emailVerified immediately. Default domains are placeholders. Replace demo identity with confirmed campus accounts and server-controlled roles before real use. Remove production seeds and demo hints. |
| Critical | `context/ItemContext.jsx` getPrivateItemDetails and markItemResolved versus deleteItem, `components/ItemDetailsModal.jsx` lines 51–82 and 404 | The modal hides private data and resolution actions from peers, but both methods accept any verified student. Deletion checks owner/admin. All local proof, images and contacts remain readable by same-origin code. Enforce owner/admin checks in methods and database/storage policies. Reject missing targets instead of silently succeeding. |
| High | `context/ItemContext.jsx` loadItems, saveContactMessage and fetchAdminData, `pages/Contact.jsx` lines 62–67 | Every operation stays in one browser profile. The success text claims office receipt without transmission. There is no peer claim request or mediated handoff tied to a match. Use truthful status text now and add a shared inbox and consent-based claim workflow later. |
| High | `context/AuthContext.jsx` resetPassword and `pages/Login.jsx` lines 60–65 | Reset only discloses whether an account exists. The UI acknowledges offline mode. Implement recovery email, callback and password update with a generic acknowledgement. |
| High | `utils/storage.js` lines 114–169 and 296–301, AuthProvider startup | Direct storage access can throw before authLoading clears. A partially seeded users array prevents retry. Read failures fall back silently and valid JSON of the wrong shape can reach array methods. Add schema checks, recoverable startup errors and safe migration. Never overwrite unreadable data automatically. |
| High | `context/ItemContext.jsx` deleteItem, updateModerationReport and toggleUserSuspension | Multiple writes can partially succeed. Read-modify-write can lose concurrent changes. No storage listener refreshes an already signed-in tab after suspension. Use transactions, session refresh and server checks on each protected action. Flagged items remain discoverable because filterItems and matching ignore flagged. Decide whether flags mean review or removal. |
| Medium | `utils/validation.js` validateReportForm, `components/ReportItemForm.jsx` lines 21–22, 484–488 and 724–730 | **Node probe** accepted an outside address and a 2099 date. Email checks only require @ and a dot, date only presence. UTC defaults select yesterday in India before 05:30. Use the verified address, campus-local date and reject future dates. Align Profile's nonempty phone check with signup/report validation. |
| Medium | `components/ReportItemForm.jsx` lines 133–164 and 307–311, `utils/imageUtils.js` | File compression has no request ID. A slow first file can overwrite a newer choice or reappear after removal. Submission can reuse old imageData while a replacement loads. Track the latest conversion and block submit while pending. Catch canvas errors inside onload so the promise settles. |
| Medium | `utils/similarItems.js` lines 250–304, both callers of findSimilarItemsFromStorage | **Node probe** gave pen and TV in the same category 25/100 with no other evidence. The threshold admits category alone. Require corroboration or label weak suggestions. Direct storage reads will miss cloud reports after migration. Pass authorized candidates to findSimilarItems and test ranking on labeled examples. |
| Medium | `components/ReportItemForm.jsx` runSimilarSearch and `components/ItemDetailsModal.jsx` handleFindSimilarClick | Both flip loading true then false during synchronous scoring. React can batch away the spinner. Large lists block rendering. Model abort checks also suppress stale results without stopping an already running classify call. Measure latency and handle slow downloads, cancellation and retry explicitly. |
| Medium | `App.jsx`, `pages/LostItems.jsx`, `pages/FoundItems.jsx`, `context/ItemContext.jsx` | Unknown URLs render Home. Details cannot be linked or refreshed directly. List pages duplicate handlers. Each provider render creates new filtered arrays, reducing the benefit of list useMemo even for toast changes. Extract a shared list and memoize derived collections after profiling. |
| Medium | `components/ItemDetailsModal.jsx` lines 103–113 and 209–224, page wrappers and `styles/global.css` | Dialog has Escape and naming but lacks focus entry, containment and return. Pages lack a main landmark. Max-width overrides predominate. Add keyboard focus management, main, reduced-motion support and mobile-first base rules where touched. Preserve the visual design. |
| Medium | Root `package.json`, `vite.config.js`, `AI_RECOGNITION_PROGRESS.md` | No test, lint or CI configuration found. The progress note mentions verify-browser.mjs, absent here. No tracked hosting fallback or live URL evidence found. Direct BrowserRouter refresh depends on host configuration. |

## 4. Syllabus coverage and gaps

- **CLO01–02** cover semantic HTML, mobile-first CSS, ES6+, DOM and browser APIs. Modules, promises, events, JSON, storage, refs and canvas are present. Mobile-first layout evidence, keyboard accessibility and explicit fetch use are weak or absent.
- **CLO03–04** cover components, hooks, routing and reusable state. All five named hooks are present. Add nested routes, URL parameters, a real 404 and shared layout. Context satisfies the rubric's state-management choice. Redux Toolkit and Zustand are syllabus alternatives. User-selected sorting is absent despite automatic ranking.
- **CLO05** covers REST and CRUD. Local create/read/resolve/delete exists. Missing are shared HTTP operations, editable report details, persistent list error/retry, pagination and debounced remote search. Infinite scroll is another taught option. Model downloads and async local wrappers do not demonstrate REST CRUD.
- **CLO06** covers testing, optimization, deployment and presentation. AI code splitting and some memoization exist. Route lazy loading, automated unit/integration/UI tests, reproducible production configuration and verified deployment remain. Handout mini-projects and beyond-syllabus tools are not separate rubric requirements.

## 5. Criterion-wise estimate

| Official criterion | Estimate | Strict rationale |
|---|---:|---|
| HTML5, CSS3, responsive design and ES6+ | 6/8 | Good layout and interaction evidence. Mobile-first consistency and keyboard behavior need demonstration. |
| React architecture, routing and state | 7/10 | Composition, hooks, guards and forms are strong. Flat routes, duplicated listings and authorization gaps limit the score. |
| REST and asynchronous workflows | 0/5 | No application REST request via fetch or Axios. The rubric places absent integration in the 0–1 band. |
| Testing, quality, GitHub and deployment | 4/7 | Organized modules, validation, builds, commits and deferred ML imports. No repeatable suite or verified deployment. |
| Individual viva and contribution | 0–5/5 pending | Requires independent explanation, technical answers and identifiable personal work. |
| Presentation | 0–5/5 pending | Requires observed communication (2), organized demonstration (2) and professional engagement (1). |

**17/30 technical, or 17–27/40 holding technical estimates fixed.** A planning example with 3 in each live component gives 23/40. No live marks have been observed. This is an estimate, not a university result.

Git shows 17 reachable commits from 6 August to 13 December across four author labels, including React migration, matching and AI changes. A GitHub origin exists. Local main and the cached origin/main point to the audited commit. The audit branch has no displayed upstream. Local history cannot prove remote submission, semester regularity or individual ownership. The notice mandates regular GitHub updates, warns of zero for absence at a lab evaluation and zero for direct AI-generated submissions without significant personal contribution. The handout specifies 75% attendance eligibility. Preserve genuine history and be ready to explain each contribution.

## 6. Prioritized improvement roadmap

Implement one approved phase at a time. Run relevant checks and a production build after every phase. These are proposals only.

1. **Protect the demo and establish tests.** Correct receipt and verification claims, close method-level permission gaps, validate contacts/dates and fix image races. Prove denial for peers, correct owner actions and latest-file behavior with repeatable tests. Keep the demo synthetic.
2. **Add shared identity and policies.** Verify campus signup, recovery, logout, suspension and role restrictions. Test anonymous, peer, owner, suspended and staff access against the actual database and private bucket before storing sensitive data.
3. **Demonstrate REST end to end.** Create in one browser, fetch in another, edit, resolve and delete. Demonstrate empty, pending, success, offline, denied and retry states. Add paged search and feed matching from the full eligible candidate set. Persist admin actions and implement a private claim review.
4. **Complete React and UI evidence.** Use a nested layout with an item child route, parameter lookup and accessible modal or detail view. Test deep links, back navigation, unknown IDs, keyboard use and layouts at 320, 375, 768, 1024 and 1440 px.
5. **Prove release readiness.** Cover integrated workflows and failure cases in CI. Optimize hero and deferred chunks, check network timing and profile renders. With separate approval deploy and verify direct route reloads, auth callbacks and production configuration. Record the real URL and build evidence.
6. **Prepare the live assessment.** Present the campus problem, objectives, architecture and tradeoffs. Demo a report, match, denied peer access, resolution and failure recovery. Show a redacted HTTP trace and actual test results. Each member should trace their own commit through UI, state, request, policy and test, explain one bug and answer questions independently.

## 7. Exact file plan

Paths in braces expand to individual filenames. New paths are proposals. Leave unrelated pages and styling intact.

| Phase | Existing files to modify | Proposed additions |
|---|---|---|
| 1 | `package.json`, `package-lock.json`, `src/context/{AuthContext,ItemContext}.jsx`, `src/utils/{storage,validation,imageUtils,similarItems}.js`, `src/components/ReportItemForm.jsx`, `src/pages/{Home,About,Contact,Login,Profile,ReportLost,ReportFound}.jsx`, `README.md` | `jest.config.cjs`, `babel.config.cjs`, `tests/setup.js`, `tests/{validation,similarItems}.test.js`, `tests/{permissions,ReportItemForm}.test.jsx` |
| 2 | `.env.example`, `.gitignore`, both contexts, `src/utils/storage.js`, `src/pages/{Login,Signup,Profile,AdminDashboard}.jsx`, `src/App.jsx`, package manifests | `src/services/supabase.js`, `src/pages/ResetPassword.jsx`, `supabase/migrations/001_portal.sql`, `supabase/tests/access.sql` |
| 3 | ItemContext, ReportItemForm, `src/components/{ItemDetailsModal,SimilarItemsSection,SearchBar,FilterSection}.jsx`, `src/pages/{LostItems,FoundItems,Contact,AdminDashboard,Profile}.jsx`, `src/utils/{filterItems,similarItems}.js` | `src/services/{api,items,moderation,claims}.js`, `src/hooks/useItemSearch.js`, `src/components/ClaimForm.jsx`, `tests/itemsApi.test.js` |
| 4 | `src/App.jsx`, `src/components/{Navbar,Footer,ItemCard,ItemDetailsModal,FormInput}.jsx`, `src/pages/{Home,About,Contact,Login,Signup,LostItems,FoundItems,ReportLost,ReportFound,Profile,AdminDashboard}.jsx`, `src/styles/{global,items,portal,report}.css` | `src/components/{PortalLayout,ItemList}.jsx`, `src/pages/{ItemDetails,NotFound}.jsx`, `tests/routing.test.jsx` |
| 5–6 | `hero.jpg` and its reference in `src/pages/Home.jsx` if changing format, `src/App.jsx`, `src/utils/aiObjectRecognition.js`, `README.md`, `AI_RECOGNITION_PROGRESS.md` | `tests/{auth,reportFlow,recognition}.test.jsx`, `.github/workflows/ci.yml`, one of `vercel.json` or `public/_redirects`, `docs/DEMO.md`, `docs/CONTRIBUTIONS.md` |

## 8. Dependencies and external services

**Supabase is suitable, conditional on correct authorization.** Its [Data REST API](https://supabase.com/docs/guides/api) exposes Postgres resources. Use native fetch for visible GET, POST, PATCH and DELETE workflows under `/rest/v1/`. Use `@supabase/supabase-js` for Auth and Storage. Keep existing Context and UI. Avoid adding a second state library or Axios solely for marks.

- Use [Auth](https://supabase.com/docs/guides/auth) with email confirmation, recovery redirects and a server-side [before-user-created domain check](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook). Obtain the accepted university domains from the institution. Prevent students editing role, verification and suspension columns.
- Separate profiles, listings, private proofs, claims, moderation and messages. Apply least-privilege grants and [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) to every exposed table. Scope reads to active verified users for listings and owners/authorized staff for proof. Check both existing and proposed row ownership on updates. Restrict contact inbox reads to staff. Protect anonymous submission from spam.
- Use [private Storage policies](https://supabase.com/docs/guides/storage/security/access-control) and short-lived access for authorized images. Link public/private inserts transactionally and clean up failed uploads. Start with synthetic records. Never import local plaintext passwords or trust local roles.
- Expose only the project URL and [publishable key](https://supabase.com/docs/guides/api/api-keys) in Vite. Send the signed-in user's access token for authenticated REST calls. Keep privileged keys out of the browser, logs and repository. Check HTTP status explicitly, handle empty bodies, cancel stale queries and retry only safe transient failures. Do not fall back to local admin access on network failure.
- For direct syllabus alignment use Jest, jest-environment-jsdom, babel-jest, @babel/core, @babel/preset-env, @babel/preset-react, @testing-library/react, @testing-library/dom, @testing-library/jest-dom and @testing-library/user-event. Mock model inference and HTTP failures. Run separate real policy checks. Consider MSW for network mocks and ESLint with React Hooks rules. Use one approved Vercel or Netlify host with SPA fallback to index.html.
- Tradeoffs include network availability, confirmation email delivery, service quotas, policy maintenance and institutional data approval. Verify these before adoption. No service was provisioned.

## 9. Verification and remaining limitations

| Check | Observed result |
|---|---|
| `npm.cmd ls --depth=0` | Installed direct dependencies listed successfully. Node v24.21.0. |
| `npm.cmd run build` | Passed in 7.91 seconds, 1,344 modules transformed. Main JS 271.99 kB, CSS 51.16 kB, hero 2,688.74 kB. Minified graph_model 651.32 kB and dist JS 1,281.32 kB exceed Vite's 500 kB warning threshold. Deferred files are not all initial payload. |
| `npm.cmd test --if-present` | No test script. No repository test suite executed. Only dev, build and preview scripts exist. |
| In-memory Node utility probes | validateReportForm accepted the invalid cases above, findSimilarItems returned a category-only match and filterItems excluded a resolved record as designed. These probes do not constitute a regression suite. |

No interactive browser, real-device, screen-reader, live MobileNet accuracy, storage exhaustion, remote GitHub, deployed-host or multi-user verification was performed. External fonts, placehold.co images and model availability need a cold-cache network check. No remote vulnerability scan or dependency advisory review was performed. No source changes, dependency installation, push, merge or deployment occurred. The build generated ignored dist output.
