# Campus Lost & Found Portal · FEE-II final evaluation

**Course 25CSE0203 · PBE-III · 40 marks**  
The [course handout](docs/CHO_FEE-2_25CSE0203.pdf) sections 6, 11–13 and the [evaluation notice](docs/Rubrics%20PBEIII%20B2025%20AIML.pdf) pages 1–2 define the syllabus and marking bands. The technical criteria carry 30 marks. Individual viva and presentation require live assessment. This guide identifies evidence, without assigning marks.

## Rubric map

| Criterion | Maximum | Demonstration and source evidence |
|---|---:|---|
| HTML5, CSS3, responsive design and JavaScript · CLO01–02 | 8 | Resize the page, use the keyboard menu, skip link, labels and dialog. Show Flexbox, Grid, breakpoints and reduced motion in src/styles/global.css and src/styles/items.css. Explain controlled events, ES modules, FileReader, canvas, promises and validation using src/components/ReportItemForm.jsx, src/utils/imageUtils.js and src/utils/validation.js. |
| React architecture, routing and state · CLO03–04 | 10 | src/App.jsx combines guards, Outlet, lazy routes, Suspense and 404 handling. src/pages/ReportRoute.jsx reads itemId. src/context/AuthContext.jsx and src/context/ItemContext.jsx expose shared state via useContext. src/hooks/useListingFilters.js uses useState and useMemo. useEffect manages session and feed cleanup, useCallback stabilizes reload, and src/hooks/useDialogFocus.js uses refs for keyboard control. FormInput, ItemCard and ItemDetailsModal are reusable components. |
| REST and async workflows · CLO05 | 5 | Trace src/services/api.js and src/services/items.js from authenticated fetch through GET, POST, PATCH and DELETE. Point out pagination, aborting stale reads, error handling, retry, loading, empty and success states. src/services/moderation.js handles review and messages. Private details and proof use separate permissions under supabase/schema.sql. |
| Testing, quality, GitHub and deployment · CLO06 | 7 | Demonstrate tests/routes.test.jsx, tests/storage.test.js, tests/auth.test.jsx and tests/permissions.test.jsx. Show package.json scripts, jest.config.cjs, vite.config.js, vercel.json and README.md. Show genuine Git history, remote submission and live URL only when available. Hosting and remote submission remain unverified. |
| Individual technical viva and contribution | 5 | Each member should identify their own actual commits, trace one feature through its components and service, and explain one failure, fix and test. Be ready to distinguish React guards from database authorization. Commit counts alone cannot establish contribution. |
| Presentation | 5 | Explain the campus problem, objectives, stack and tradeoffs for understanding and communication (2). Give a structured working demonstration (2). Keep the delivery concise and answer questions professionally (1). |

## General email update

The academic context remains Chitkara University FEE-II. Portal access now accepts valid personal and institutional addresses. Supabase confirms inbox access only. The application does not verify university affiliation. All campuses share listings. Staff permissions come from the protected profile role.

The updated suite passed 60 tests in 8 suites and the production build passed. See src/utils/campus.js, src/utils/validation.js, src/context/AuthContext.jsx, src/services/profiles.js and tests/auth.test.jsx. An isolated PostgreSQL migration check preserved an existing account and exercised Gmail, Chitkara and another institutional domain, invalid input, confirmation, student defaults and role restrictions. Hosted migration and live email delivery are pending.

## Historical evidence from Phase 4

- **Automated** — npm test and npm run coverage each passed 53 tests in 8 suites. Coverage across src JavaScript and JSX was 56.04% statements, 50.76% branches, 53.86% functions and 56.30% lines. Network tests use fixtures. See tests/discovery.test.js, tests/validation.test.js, tests/ReportItemForm.test.jsx and tests/Contact.test.jsx in addition to the suites above.
- **Production build** — npm run build passed. The entry JS is about 193 kB minified. Supabase is a separate 232 kB chunk. The largest JS chunk is deferred TensorFlow core at about 485 kB. The 500 kB warning threshold was retained. Initial JS includes more than the entry file. The existing hero JPEG is still about 2.69 MB.
- **Headless Chrome** — The production preview used simulated Supabase responses and synthetic accounts. At 320, 390, 768, 1024 and 1440 CSS pixels, 14 routes showed no document-level horizontal overflow or unlabeled input, select or textarea elements in the checked states. Routes covered home, about, contact, login, signup, both lists and report forms, profile, admin, lost detail, edit and an unknown URL. This was a layout check, not a physical device or screen-reader audit.
- **Chrome interactions** — Checked menu Escape, a signed-out redirect, empty search, category filtering, detail navigation, matching, editing, resolution, profile history, found-report creation, deletion and the staff accounts tab. No TensorFlow or MobileNet asset requests were observed on those initial routes.
- **Real local inference** — Chrome processed a synthetic phone-icon PNG, displayed the preview and loaded MobileNet after the AI button was clicked. The model incorrectly predicted Digital Clock at 92% confidence. This demonstrates inference and the need for manual correction. It provides no accuracy benchmark. The model score differs from the deterministic report similarity score.
- **Earlier checks** — The Phase 3 hosted read-only check found email signups enabled, automatic confirmation off and anonymous item/profile reads rejected. Isolated PostgreSQL checks exercised policies with simulated roles. Neither establishes hosted authenticated CRUD or delivery of email.

## Remaining manual checks with authorized accounts

Use fictional belongings, no sensitive proof, and separate browser profiles for two confirmed accounts from different domains. Use staff controls only with an authorized staff account.

- [ ] After applying [the email migration](supabase/allow_general_email.sql), register and confirm a Gmail account and an institutional account. Verify both start as students. Check login, reload, profile update, logout, protected redirect and password recovery. Verify SMTP delivery and callback URLs.
- [ ] Student A submits a report with a sample photo. Student B refreshes, finds it and sees only the public fields. Confirm B cannot open the editor, private proof or admin tools.
- [ ] B submits a corresponding opposite-type report. Compare suggestions. A edits the original, refreshes and checks the photo. Resolve it and confirm it moves to history. Delete the test report and confirm removal in both sessions.
- [ ] Submit a flag and helpdesk message. Staff confirm receipt, review the flag and verify authorized access. Avoid suspending real accounts during a demonstration.
- [ ] After release approval, verify direct hosted detail and edit links, browser reload, 404 and recovery redirects. Check actual phone layout and keyboard navigation.

## Short viva sequence

1. **30 seconds** — Explain why campus users need searchable descriptions while proof and contacts stay private.
2. **60 seconds** — Show a protected route, confirmed session and controlled report form. Demonstrate invalid input and the optional AI suggestion.
3. **90 seconds** — Create, search, sort and match a synthetic report. Open its URL, edit it, resolve it and show profile history. Demonstrate deletion on a disposable report. Show HTTP methods and status codes only. Conceal tokens, headers and personal data.
4. **45 seconds** — Explain the role checks, loading and retry behavior. Show tests and the production build. Discuss one change each member made personally.

## Limitations and submission

The client retrieves the full feed in pages, then searches in memory. Refresh or refocus for remote changes. Multiple REST and Storage operations are not atomic. Cleanup may require checking the profile after a network interruption. Editing covers public fields. Recognition requires network access on first use. Actual email delivery, hosted account workflows, live deployment, contribution and presentation have not been certified.

The notice requires GitHub submission, regular updates and significant personal contribution. Use actual evidence and observe the university's academic integrity rules. Do not claim simulated checks as a live multi-user demonstration.
