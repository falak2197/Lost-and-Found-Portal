# Campus Lost & Found Portal

A standalone React 18 frontend for demonstrating lost and found workflows. Use Node.js 22 or later, npm and a modern browser with LocalStorage and Web Crypto. No environment files, API keys, mail service, database or backend setup are required.

## Run

~~~sh
npm ci
npm run dev
~~~

Open the localhost address printed by Vite. Use localhost or HTTPS for Web Crypto. A plain HTTP address on another device may lack crypto.subtle. Do not open dist/index.html directly.

~~~sh
npm test
npm run coverage
npm run build
npm run preview
~~~

On Windows, npm.cmd works when PowerShell blocks npm.ps1.

## Try the workflow

1. Register with any valid personal or institutional email. Use synthetic profile details and a unique demo password. There is no email confirmation or password recovery. Registration always creates a student account.
2. Sign in, submit a found report and optionally add a sample photo. Keep identifying details out of public text.
3. Log out. In the same browser profile on the exact same site, register a second student. Find the report by keyword, category, place or date. Sort results and open the detail dialog to claim it with an identifying detail. Check My ownership claims in Profile.
4. Switch back to the finder. Inspect the claim and reject it or accept and resolve. Acceptance closes competing pending claims. Manually resolving also closes pending claims. Resolved reports stay in the owner's history. Deleting a report removes its proof and related claims.
5. Owners and admins can edit public fields. The staff dashboard shows student accounts, reports, flags and local inbox messages. A flag records a review decision. Suspension prevents local sign-in. Messages do not leave the browser.

## Architecture

| Area | Implementation |
|---|---|
| UI and routing | React Router 6, Vite 5, semantic HTML and responsive CSS. src/App.jsx supplies lazy pages, Suspense, protected routes, nested report dialogs, edit routes and a 404 fallback. |
| State | src/context/AuthContext.jsx and ItemContext.jsx expose account and report operations. src/hooks handles filters, similarity, dialog focus and keyboard navigation. |
| Persistence | src/utils/storage.js validates versioned JSON. src/services/profiles.js, items.js and moderation.js implement local operations. src/components/ClaimPanel.jsx handles claims. |
| Images | FileReader and canvas resize images up to 10 MiB into JPEG previews up to 600 by 600 pixels at quality 0.78. Public placeholders are local SVGs. Only the authorized detail UI requests proof. |
| Recognition | TensorFlow.js core, CPU and WebGL backends and MobileNet v2 load on demand. The first inference may require network access for model weights. External web fonts may also use the network. Manual entry works without recognition. |
| Matching | src/utils/similarItems.js scores public report metadata by name, category, location and date. It excludes resolved candidates and category-only matches. The user reviews suggestions. |

## Administrator setup

Run `npm run dev` on localhost. Register the intended administrator as a regular user, then sign out. On that same development origin, an operator can run the following in the browser developer console, replacing the example with the registered address.

```js
const { setupAdmin } = await import("/scripts/setup-admin.js")
setupAdmin("operator@example.org")
```

Sign in again and open `/admin`. The utility promotes one existing active account and refuses a second administrator. It is outside the production bundle. The role applies only to that browser profile and origin. This is a convenience for evaluation, not an access control boundary.

## Administrator workspace

Open `/admin` after setup. Use the sidebar to inspect accounts, lost and found reports, claims, moderation flags, messages, announcements, analytics and activity. The overview counts actual records. Recovery percentage is resolved reports divided by all reports, including archived reports. Active listings exclude resolved and archived records. Analytics filters use creation dates in campus time. Claim approval is stored as `Accepted` for compatibility.

- Suspension is reversible. Removing an account permanently revokes its sign-in. Historical reports, evidence, claims and correspondence retain their original identifiers and may still contain personal information. Re-registering does not reclaim them.
- Archive hides a report until restoration. Deleting a report removes its proof and claims. Accepting a claim resolves the item and closes competing claims.
- Contact still requires sign-in. Replies use the sender account ID, never the editable email address. Unlinked records can be managed without replying. The bell shows account notifications. Signed-in users see live announcements on Home. Important announcements also appear in the bell. Publication and expiry dates are inclusive.
- Data Management exports reports, messages and analytics as CSV. Version 1 JSON includes reports with proof, claims, flags, messages with notes and replies, announcements and notifications. Protect these unencrypted files. Use only trusted backups from the same browser accounts. Restore validates and replaces those collections together after confirmation. It does not restore accounts, sessions or activity history. Export current records first. Deleted account IDs are not reassigned.
- Logs are editable browser records. An export log records the download request, not completion by the browser. Compact display applies until you leave the workspace.

## Storage and security limits

**Browser authentication is a classroom demonstration.** The browser derives a 256-bit PBKDF2-SHA-256 hash using 600,000 iterations and a fresh 16-byte random salt per account. The portal stores no plaintext password. This does not encrypt reports or protect against someone with browser storage access. Never reuse a personal password. Users can inspect or modify local data, roles and session IDs.

- `lostfound.v1.users` stores profiles, account states, roles, salts and hashes.
- `lostfound.v1.session` stores one active local account ID. Tabs on the same origin share the session.
- `lostfound.v1.records` stores reports, proof, claims, moderation records, inbox messages, announcements, notifications and activity history in one snapshot. Failed writes leave the previous snapshot in place. Smaller photos help when quota is low. Concurrent tab writes may conflict.

The portal leaves older storage keys untouched. There is no automatic import, backup or synchronization. Different devices, profiles, protocols, domains and ports have separate data. Clearing site data or ending a private session can lose all records. Browser storage limits vary. This architecture is unsuitable for a real multi-user campus service.

## Static hosting

After approval, select Vite, install with npm ci, build with npm run build and publish dist at the site root over HTTPS. No environment variables are needed. vercel.json retains the SPA fallback. On another static host serve assets normally and rewrite unknown routes to /index.html. Test a hard refresh of a report URL on the deployed origin after creating a local account and report there.

See [FINAL_EVALUATION.md](FINAL_EVALUATION.md) for rubric evidence and limitations.
