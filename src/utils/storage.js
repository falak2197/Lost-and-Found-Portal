// ============================================================
// storage.js — Centralized LocalStorage Utility, Campus Config
// & Shared Formatting Helpers
// ============================================================

export const DEFAULT_LOST_PLACEHOLDER =
  "https://placehold.co/400x250/e8f0fe/2563eb?text=Lost+Item";
export const DEFAULT_FOUND_PLACEHOLDER =
  "https://placehold.co/400x250/e8f4f0/16a34a?text=Found+Item";

export const ITEM_STATUSES = [
  "Lost",
  "Found",
  "Pending Claim",
  "Claimed",
  "Resolved",
];

export const CLAIM_STATUSES = ["Pending", "Approved", "Rejected"];

export const CATEGORY_OPTIONS = [
  { value: "electronics", label: "Electronics" },
  { value: "documents", label: "ID Cards & Documents" },
  { value: "wallet", label: "Wallet / Purse" },
  { value: "keys", label: "Keys" },
  { value: "bags", label: "Bags & Backpacks" },
  { value: "clothing", label: "Clothing & Accessories" },
  { value: "jewellery", label: "Watches & Jewellery" },
  { value: "books", label: "Books & Stationery" },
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
  (import.meta.env?.VITE_COLLEGE_NAME || "Campus Lost & Found").trim();

const DEFAULT_COLLEGE_DOMAINS = ["college.edu", "yourcollege.edu"];

/**
 * Returns configured college email domains from VITE_COLLEGE_EMAIL_DOMAIN,
 * falling back to standard demo college domains when unset.
 */
export function getAllowedCollegeDomains() {
  const raw = (import.meta.env?.VITE_COLLEGE_EMAIL_DOMAIN || "").trim();
  if (!raw) {
    return DEFAULT_COLLEGE_DOMAINS;
  }
  const parsed = raw
    .split(",")
    .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
  return parsed.length > 0 ? parsed : DEFAULT_COLLEGE_DOMAINS;
}

/**
 * Checks whether custom college domain(s) have been configured in .env.
 */
export function isCollegeDomainConfigured() {
  const raw = (import.meta.env?.VITE_COLLEGE_EMAIL_DOMAIN || "").trim().toLowerCase();
  return Boolean(raw && raw !== "yourcollege.edu");
}

/**
 * Checks whether the provided email belongs to the allowed college email domain(s).
 */
export function isCollegeEmail(email) {
  const cleanEmail = (email || "").trim().toLowerCase();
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
// LocalStorage Keys & Safe JSON Helpers
// ============================================================

export const STORAGE_KEYS = {
  USERS: "lf_portal_users",
  CURRENT_USER_ID: "lf_portal_current_user_id",
  ITEMS: "lf_portal_items",
  PRIVATE_ITEM_DETAILS: "lf_portal_private_item_details",
  CLAIMS: "lf_portal_claims",
  CLAIM_CONTACTS: "lf_portal_claim_contacts",
  MODERATION_REPORTS: "lf_portal_moderation_reports",
  CONTACT_MESSAGES: "lf_portal_contact_messages",
  INITIALIZED: "lf_portal_initialized",
};

function isQuotaError(err) {
  if (!err) return false;
  return (
    err.name === "QuotaExceededError" ||
    err.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    err.code === 22 ||
    err.code === 1014
  );
}

export function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null || raw === undefined || raw === "") {
      return fallback;
    }
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value) {
  try {
    const serialized = JSON.stringify(value);
    window.localStorage.setItem(key, serialized);
  } catch (err) {
    if (isQuotaError(err)) {
      throw new Error(
        "Browser LocalStorage limit reached. Please delete older reports or upload smaller images."
      );
    }
    throw new Error("Unable to save data to browser LocalStorage.");
  }
}

export function removeStorage(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors
  }
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { password: _password, ...safeUser } = user;
  return {
    ...safeUser,
    id: safeUser.uid || safeUser.id,
    uid: safeUser.uid || safeUser.id,
  };
}

/**
 * Seeds initial demo accounts and sample campus items ONLY on the very first run
 * when LocalStorage has not yet been initialized. Never overwrites existing data.
 */
export function initializePortalStorage() {
  if (typeof window === "undefined" || !window.localStorage) return;

  const alreadyInit = window.localStorage.getItem(STORAGE_KEYS.INITIALIZED);
  const existingUsers = readStorage(STORAGE_KEYS.USERS, null);
  if (alreadyInit === "true" || Array.isArray(existingUsers)) {
    return;
  }

  const primaryDomain = getAllowedCollegeDomains()[0] || "college.edu";
  const now = new Date().toISOString();
  const today = now.split("T")[0];

  const adminUid = "usr_admin_demo";
  const studentUid = "usr_student_demo";
  const peerUid = "usr_peer_demo";

  const seedUsers = [
    {
      uid: adminUid,
      id: adminUid,
      name: "Campus Staff Admin",
      email: `admin@${primaryDomain}`,
      password: "admin123",
      studentId: "STAFF-001",
      department: "Student Welfare & Admin",
      year: "Faculty / Staff",
      phone: "9876543210",
      role: "admin",
      suspended: false,
      emailVerified: true,
      reportCount: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      uid: studentUid,
      id: studentUid,
      name: "Aarav Sharma",
      email: `student@${primaryDomain}`,
      password: "student123",
      studentId: "2024CS105",
      department: "Computer Science",
      year: "2nd Year",
      phone: "9876501234",
      role: "student",
      suspended: false,
      emailVerified: true,
      reportCount: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      uid: peerUid,
      id: peerUid,
      name: "Priya Nair",
      email: `priya@${primaryDomain}`,
      password: "priya123",
      studentId: "2023EC042",
      department: "Electronics & Comm.",
      year: "3rd Year",
      phone: "9876511223",
      role: "student",
      suspended: false,
      emailVerified: true,
      reportCount: 2,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const seedItems = [
    {
      id: "item_seed_found_1",
      type: "found",
      ownerId: peerUid,
      itemName: "Wireless Earbuds Charging Case",
      category: "electronics",
      location: "Central Library — 2nd floor reading table",
      locationCode: "library",
      date: today,
      time: "14:30",
      description: "White wireless earbuds charging case found near window seats.",
      status: "Found",
      flagged: false,
      approvedClaimId: null,
      approvedClaimantId: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "item_seed_lost_1",
      type: "lost",
      ownerId: peerUid,
      itemName: "Black Leather Wallet",
      category: "wallet",
      location: "Canteen / Cafeteria — Outdoor seating bench",
      locationCode: "cafeteria",
      date: today,
      time: "12:15",
      description: "Slim black bifold wallet lost during lunch break.",
      status: "Lost",
      flagged: false,
      approvedClaimId: null,
      approvedClaimantId: null,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const seedPrivateDetails = {
    item_seed_found_1: {
      ownerId: peerUid,
      exactBrandModel: "Apple AirPods Pro (2nd Gen)",
      serialNumber: "H4K9Q2",
      identifyingMarks: "Small blue geometric sticker inside the lid",
      privateDescription: "Case battery at 60%, handed over to library reception desk.",
      privateImageUrl: "",
      contactName: "Priya Nair",
      contactEmail: `priya@${primaryDomain}`,
      contactPhone: "9876511223",
      updatedAt: now,
    },
    item_seed_lost_1: {
      ownerId: peerUid,
      exactBrandModel: "Woodland Black Bifold",
      serialNumber: "",
      identifyingMarks: "Contains metro card and a small library receipt",
      privateDescription: "Scratch along the bottom-right corner.",
      privateImageUrl: "",
      contactName: "Priya Nair",
      contactEmail: `priya@${primaryDomain}`,
      contactPhone: "9876511223",
      updatedAt: now,
    },
  };

  writeStorage(STORAGE_KEYS.USERS, seedUsers);
  writeStorage(STORAGE_KEYS.ITEMS, seedItems);
  writeStorage(STORAGE_KEYS.PRIVATE_ITEM_DETAILS, seedPrivateDetails);
  writeStorage(STORAGE_KEYS.CLAIMS, []);
  writeStorage(STORAGE_KEYS.CLAIM_CONTACTS, {});
  writeStorage(STORAGE_KEYS.MODERATION_REPORTS, []);
  writeStorage(STORAGE_KEYS.CONTACT_MESSAGES, []);
  window.localStorage.setItem(STORAGE_KEYS.INITIALIZED, "true");
}

export function getStoredUsers() {
  return readStorage(STORAGE_KEYS.USERS, []);
}

export function saveStoredUsers(users) {
  writeStorage(STORAGE_KEYS.USERS, users);
}

export function getCurrentUserId() {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID) || "";
  } catch {
    return "";
  }
}

export function setCurrentUserId(uid) {
  if (!uid) {
    removeStorage(STORAGE_KEYS.CURRENT_USER_ID);
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, String(uid));
  } catch (err) {
    if (isQuotaError(err)) {
      throw new Error("Browser LocalStorage limit reached.");
    }
  }
}

export function getStoredItems() {
  return readStorage(STORAGE_KEYS.ITEMS, []);
}

export function saveStoredItems(items) {
  writeStorage(STORAGE_KEYS.ITEMS, items);
}

export function getStoredPrivateItemDetailsMap() {
  return readStorage(STORAGE_KEYS.PRIVATE_ITEM_DETAILS, {});
}

export function saveStoredPrivateItemDetailsMap(detailsMap) {
  writeStorage(STORAGE_KEYS.PRIVATE_ITEM_DETAILS, detailsMap);
}

export function getStoredClaims() {
  return readStorage(STORAGE_KEYS.CLAIMS, []);
}

export function saveStoredClaims(claims) {
  writeStorage(STORAGE_KEYS.CLAIMS, claims);
}

export function getStoredClaimContactsMap() {
  return readStorage(STORAGE_KEYS.CLAIM_CONTACTS, {});
}

export function saveStoredClaimContactsMap(contactsMap) {
  writeStorage(STORAGE_KEYS.CLAIM_CONTACTS, contactsMap);
}

export function getStoredModerationReports() {
  return readStorage(STORAGE_KEYS.MODERATION_REPORTS, []);
}

export function saveStoredModerationReports(reports) {
  writeStorage(STORAGE_KEYS.MODERATION_REPORTS, reports);
}

export function getStoredContactMessages() {
  return readStorage(STORAGE_KEYS.CONTACT_MESSAGES, []);
}

export function saveStoredContactMessages(messages) {
  writeStorage(STORAGE_KEYS.CONTACT_MESSAGES, messages);
}

// ============================================================
// Formatting & UI Helpers
// ============================================================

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
    case "Pending Claim":
      return "pending-badge";
    case "Claimed":
      return "claimed-badge";
    case "Resolved":
      return "resolved-badge";
    default:
      return "";
  }
}

export function generateId(prefix = "id") {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
}
