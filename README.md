# Lost-and-Found-Portal

A React web application where campus students and staff can report lost or found items by posting details and compressed verification images, search and filter active listings, find potential matches using the built-in Similar Item Finder, and manage item resolutions. It runs **100% client-side using React and browser `localStorage`** with zero backend or cloud database dependencies.

## Architecture (React + LocalStorage)

All portal state and persistence are managed centrally through `src/utils/storage.js` and exposed via React Contexts (`src/context/AuthContext.jsx` and `src/context/ItemContext.jsx`):

- **Authentication & Profiles (`lf_portal_users`, `lf_portal_current_user_id`)**: Local signup, login, logout, duplicate email prevention, profile updates, and role-based access (`student` vs. `admin`).
- **Lost & Found Items (`lf_portal_items`, `lf_portal_private_item_details`)**: Public listings are separated from private verification details (serial numbers, identifying marks, compressed Base64 photos, and contact info).
- **Similar Item Finder (`src/utils/similarItems.js`)**: Compares item name similarity, category, location, and date proximity deterministically to rank matching items (`0–100%`).
- **Moderation & Helpdesk (`lf_portal_moderation_reports`, `lf_portal_contact_messages`)**: Suspicious item reports, admin review status, user suspension toggles, and contact form messages.
- **Quota Handling**: Image uploads are resized and compressed via HTML5 Canvas (`src/utils/imageUtils.js`) before Base64 serialization, and `writeStorage` catches `QuotaExceededError` gracefully.

> **Note:** LocalStorage-based authentication is intended for college project/demo purposes and is not production-grade security.

## Demo Accounts (Seeded on First Run)

- **Student Account:** `student@college.edu` / `student123`
- **Staff Admin Account:** `admin@college.edu` / `admin123`

## Getting Started

```bash
npm install
npm run dev
```

To build for production:

```bash
npm run build
```

### Optional Campus Customization

Copy `.env.example` to `.env` if you want to customize `VITE_COLLEGE_EMAIL_DOMAIN` or `VITE_COLLEGE_NAME`.
