# Campus Lost & Found Portal

The React 18 portal uses Supabase Auth, PostgREST and private Storage. Reports, verification details, moderation and the admin inbox are shared. Old browser-only reports are neither read nor migrated. Users must sign in to send messages.

## Features and architecture

- **Student workflow** ? Register with a personal or institutional email, confirm it, log in, recover a password and manage your profile. Create lost or found reports, filter by keyword, location, category or date, and sort by recency or name. Owners and admins can edit public fields, resolve and delete. Resolved reports remain in profile history.
- **Privacy and moderation** ? Public cards omit proof and contact information. Authorized detail views request private records and short-lived image links. Staff review suspicious listings, manage student suspension and read messages. Matching does not grant access to proof.
- **Recognition and matching** ? MobileNet v2 suggests a name and category in the browser after an explicit click. The user can ignore or change the suggestion. Similarity ranks opposite-type reports by name, category, location and date. Neither score proves ownership.
- **Stack** ? React 18, React Router 6, JavaScript ES modules, semantic HTML, responsive CSS, Vite 5, Supabase JS 2, PostgREST, TensorFlow.js core, CPU and WebGL backends, converter and MobileNet. Jest 30, jsdom and React Testing Library cover logic and UI.
- **Entry and navigation** ? src/main.jsx mounts React. src/App.jsx loads secondary routes with React.lazy and Suspense. Guards restrict entry, nested routes render through Outlet and unknown URLs have a 404 view.
- **State and requests** ? src/context holds AuthContext and ItemContext. src/services owns authentication, profile and REST operations. src/hooks handles filtering, matching and dialog focus. src/components contains shared forms, feedback, navigation, cards and dialogs. src/pages composes screens. src/utils holds validation, campus settings, image conversion and matching.
- **Build** ? vite.config.js separates Supabase, common helpers and inference code. The full TensorFlow training package is unnecessary. AI code and model weights are fetched on demand. Keep manual entry available on slow networks.

## Data flow

- In `src/services/api.js`, fetch sends the active session to PostgREST. Reports are paged in batches of 200, then filtered and matched in React. Refocus the tab or use Search to refresh.
- Open a listing at /lost-items/:itemId or /found-items/:itemId. Owners and admins can append /edit to change the public fields. Status resolution is separate. The editor never sends contact details or photo data.
- Report creation writes the public listing first, then private details and an optional JPEG. If a later step fails, the frontend attempts cleanup. These requests are not atomic. Check Profile before retrying an interrupted submission. Photo deletion precedes report deletion because the bucket policy requires an existing item.
- The admin inbox stores messages without sending email. Moderation updates the item flag and review status separately. A flag indicates staff review and does not automatically hide the listing.

## Existing project upgrade

Run [supabase/allow_general_email.sql](supabase/allow_general_email.sql) once in Supabase SQL Editor on the original database. Do not rerun schema.sql. The migration replaces only the email trigger function and two format checks. It preserves accounts, reports, fixed account emails and RLS. It checks future inserts and updates without rescanning historical rows. New projects use the updated schema.sql alone.

Keep Email and Confirm email enabled. Remove any separately configured signup domain allowlist if present. Configure custom SMTP for delivery to non-team addresses as described below. Gmail, Chitkara and other institutional or personal addresses use the same email/password flow. A confirmed inbox establishes no institutional affiliation. Every new profile starts as a student regardless of email or signup form selections. Reports are shared across campuses, without institution-specific partitions.

## First-time setup

1. Skip database initialization if the schema is already installed. For a new installation use a fresh dedicated Supabase project. In SQL Editor choose New query, paste all of [schema.sql](supabase/schema.sql) and run it once as postgres. The transaction creates tables, Auth triggers, policies and the private item-proofs bucket. It does not import existing accounts. Stop and investigate any SQL error. Do not disable RLS or add permissive Storage policies.
2. In Authentication → Sign In / Providers enable email and password, allow new signups and enable **Confirm email**. Keep anonymous sign-ins and unused providers off. Keep the default signup and recovery email templates using the confirmation URL. See [Auth configuration](https://supabase.com/docs/guides/auth/general-configuration).
3. In Authentication → URL Configuration set Site URL to `http://localhost:5173`. Add these exact redirect URLs and save. See [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls).
   - `http://localhost:5173/login`
   - `http://localhost:5173/reset-password`
4. Supabase's [default SMTP service](https://supabase.com/docs/guides/auth/auth-smtp) restricts delivery to team addresses. For other students open Authentication → Emails → SMTP Settings, enable custom SMTP, enter the provider's verified sender address and name, host, port, username and password, and save. Keep SMTP credentials exclusively in Supabase. Do not grant students project team access to work around delivery restrictions.
5. Use Node.js 22 or newer. Run `npm ci` on a fresh checkout. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the ignored `.env.local` using the project's Connect dialog. Never use a secret or service-role key. Run `npm run dev -- --port 5173 --strictPort` and use the localhost URL above.
6. Register with a valid address you control. Follow the confirmation email, check profile edits, reload, log out and try Forgot Password. Follow the link, save a new password and sign in again. The first app load removes obsolete local demo user and session keys on that browser origin. Passwords are never migrated. Clear obsolete auth data on any other previously used origins too. Change any previously reused demo password.
7. All new users are students. Only an authorized database administrator should promote a confirmed staff account. After independently confirming the staff member's identity and UUID under Authentication → Users, replace the placeholder below in SQL Editor. Verify exactly one returned row and have the staff member sign out and back in.

```sql
update public.profiles p
set role = 'admin'
from auth.users u
where p.id = u.id and u.id = '<confirmed-staff-uuid>'::uuid
  and u.email_confirmed_at is not null and not p.suspended
returning p.id, p.role;
```

## Verification

Run `npm test`, `npm run coverage` and `npm run build`. Jest mocks Supabase network calls. Before using real data, verify hosted confirmation, recovery, rejection of malformed addresses and unconfirmed access, student versus admin visibility, suspension and private bucket access. A local UI check alone cannot establish RLS behavior.

The database trigger checks email syntax and keeps the account address fixed. SQL policies check the authenticated UID, confirmed email, suspension and database role. Student profile updates cannot change role or suspension. Private proof paths use `<item-uuid>/proof.jpg`. Delete the photo before deleting its report. Keep the bucket private.

## Local commands

Run these from the project root after configuring the environment. Node.js 22 or later and npm are recommended. Use npm.cmd in PowerShell if script execution is restricted.

~~~sh
npm ci
npm run dev -- --port 5173 --strictPort
~~~

In another terminal run the checks and preview the production build.

~~~sh
npm test
npm run coverage
npm run build
npm run preview -- --port 4173 --strictPort
~~~

The optional VITE_PORTAL_NAME controls branding. Vite embeds all VITE_ settings in the frontend at build time. Only use a public project URL, a publishable key and non-sensitive branding. Never paste database passwords, privileged keys or SMTP secrets into a Vite environment variable. Restart Vite after changes. For email links on the preview server add the exact localhost:4173 callback URLs as well.

## Static deployment after approval

1. Use the repository root as the Vercel project root. Select Vite, npm ci, npm run build and output directory dist. The tracked vercel.json supplies the [Vercel SPA rewrite](https://vercel.com/docs/frameworks/frontend/vite#using-vite-to-make-spas) so BrowserRouter deep links survive refresh. Other static hosts must serve real files first and fall back to index.html for client routes.
2. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the host environment before building. Keep the project at the site root. Rebuild if the values change.
3. For the approved HTTPS domain, set the production Site URL in Supabase Authentication and allow the exact /login and /reset-password URLs there. Keep development URLs only as needed. Keep email confirmation, private Storage and RLS enabled.
4. After explicit approval, publish and check direct links, refresh, unknown routes and auth callbacks. Follow [FINAL_EVALUATION.md](FINAL_EVALUATION.md) for the two-account checklist. Record the actual URL and commit only after verification.

The repository contains deployment configuration. It does not establish that a deployment has occurred.
