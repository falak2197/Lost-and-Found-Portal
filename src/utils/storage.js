// ============================================================
// storage.js — Campus configuration
// & Shared Formatting Helpers
// ============================================================

import { isValidEmail } from "./campus.js";
import { campusEnv } from "./campusEnv.js";

export const DEFAULT_LOST_PLACEHOLDER =
  "https://placehold.co/400x250/e8f0fe/2563eb?text=Lost+Item";
export const DEFAULT_FOUND_PLACEHOLDER =
  "https://placehold.co/400x250/e8f4f0/16a34a?text=Found+Item";

export const ITEM_STATUSES = ["Lost", "Found", "Resolved"];

export const CATEGORY_OPTIONS = [
  { value: "electronics", label: "Electronics" },
  { value: "documents", label: "ID Cards & Documents" },
  { value: "wallet", label: "Wallet / Purse" },
  { value: "keys", label: "Keys" },
  { value: "bags", label: "Bags & Backpacks" },
  { value: "clothing", label: "Clothing & Accessories" },
  { value: "jewellery", label: "Watches & Jewellery" },
  { value: "books", label: "Books & Stationery" },
  { value: "bottle", label: "Bottle" },
  { value: "other", label: "Other" },
];

export const CAMPUS_LOCATION_OPTIONS = [
  { value: "library", label: "Central Library" },
  { value: "lecture-hall", label: "Academic / Lecture Block" },
  { value: "lab", label: "Computer / Science Lab" },
  { value: "cafeteria", label: "Canteen / Cafeteria" },
  { value: "hostel", label: "Hostel Area" },
  { value: "auditorium", label: "Auditorium / Seminar Hall" },
  { value: "sports", label: "Sports Ground / Gym" },
  { value: "admin-block", label: "Admin Block" },
  { value: "parking", label: "Campus Parking / Gate" },
  { value: "other", label: "Other Campus Area" },
];

export const LOST_LOCATION_OPTIONS = CAMPUS_LOCATION_OPTIONS;
export const FOUND_LOCATION_OPTIONS = CAMPUS_LOCATION_OPTIONS;

export const COLLEGE_NAME =
  (campusEnv?.VITE_COLLEGE_NAME || "Campus Lost & Found").trim();

// Mirrors the mandatory auth.users trigger in supabase/schema.sql.
export function getAllowedCollegeDomains() {
  return ["chitkara.edu.in"];
}

export function isCollegeEmail(email) {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) return false;
  const atIndex = cleanEmail.lastIndexOf("@");
  if (atIndex === -1) return false;

  const domainPart = cleanEmail.slice(atIndex + 1);
  if (!domainPart || !domainPart.includes(".")) return false;

  const allowedDomains = getAllowedCollegeDomains();
  if (allowedDomains.length === 0) {
    return false;
  }

  return allowedDomains.some((allowed) => domainPart === allowed);
}

// ============================================================
// Retire the two obsolete demo auth keys without reading or migrating any passwords.
export function clearLegacyAuth() {
  try {
    window.localStorage.removeItem("lf_portal_users");
    window.localStorage.removeItem("lf_portal_current_user_id");
  } catch {
    // Storage may be blocked. Never fall back to local authentication.
  }
}

export function formatDate(dateStr) {
  if (!dateStr) return "Unknown Date";
  const parts = String(dateStr).split("-");
  if (parts.length < 3) return dateStr;
  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const mIdx = parseInt(parts[1], 10) - 1;
  const monthName = monthNames[mIdx] || parts[1];
  return `${parts[2]} ${monthName} ${parts[0]}`;
}

export function formatDateTime(isoOrTimestamp) {
  if (!isoOrTimestamp) return "N/A";
  let dateObj;
  if (typeof isoOrTimestamp?.toDate === "function") {
    dateObj = isoOrTimestamp.toDate();
  } else {
    dateObj = new Date(isoOrTimestamp);
  }
  if (Number.isNaN(dateObj.getTime())) return String(isoOrTimestamp);
  return dateObj.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getCategoryLabel(cat) {
  const found = CATEGORY_OPTIONS.find((opt) => opt.value === cat);
  return found ? found.label : "Other";
}

export function getLocationLabel(locValue) {
  const found = CAMPUS_LOCATION_OPTIONS.find((opt) => opt.value === locValue);
  return found ? found.label : locValue || "Campus";
}

export function getStatusBadgeClass(status) {
  switch (status) {
    case "Found":
      return "found-badge";
    case "Resolved":
      return "resolved-badge";
    default:
      return "";
  }
}
