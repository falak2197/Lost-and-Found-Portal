import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "",
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId &&
    !firebaseConfig.apiKey.includes("your_firebase")
);

export const COLLEGE_NAME =
  (import.meta.env.VITE_COLLEGE_NAME || "Campus Lost & Found").trim();

export const ENABLE_FIREBASE_STORAGE =
  String(import.meta.env.VITE_ENABLE_FIREBASE_STORAGE || "false").toLowerCase() === "true";

/**
 * Returns configured college email domains from VITE_COLLEGE_EMAIL_DOMAIN.
 * Never invents a domain if not configured.
 */
export function getAllowedCollegeDomains() {
  const raw = (import.meta.env.VITE_COLLEGE_EMAIL_DOMAIN || "").trim();
  if (!raw || raw === "yourcollege.edu") {
    return raw === "yourcollege.edu" ? ["yourcollege.edu"] : [];
  }
  return raw
    .split(",")
    .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
}

/**
 * Checks whether a college domain has been explicitly configured in .env.
 */
export function isCollegeDomainConfigured() {
  const raw = (import.meta.env.VITE_COLLEGE_EMAIL_DOMAIN || "").trim().toLowerCase();
  return Boolean(raw && raw !== "yourcollege.edu");
}

/**
 * Checks whether the provided email belongs to the configured college email domain(s).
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

let app = null;
let auth = null;
let db = null;
let storage = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);
}

export { app, auth, db, storage };
