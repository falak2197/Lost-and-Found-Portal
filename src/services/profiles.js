import { logAction } from "./events";
import { keys, readLocal, writeLocal, updateRecords } from "../utils/storage";
import { isValidEmail } from "../utils/campus";
import { isValidPhone } from "../utils/validation";

const accounts = () => readLocal(keys.users, []);
const encode = bytes => btoa(String.fromCharCode(...bytes));
const iterations = 600000;

async function derive(password, salt) {
  if (!crypto.subtle) throw new Error("Open LostFound over HTTPS to sign in.");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password),
    "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2", hash: "SHA-256", salt, iterations,
  }, key, 256);
  return encode(new Uint8Array(bits));
}

function profile({ hash, salt, ...fields }) {
  return { ...fields, uid: fields.id };
}

function editable(fields) {
  const { name, phone, studentId, department, year } = fields;
  if (!name?.trim() || !isValidPhone(phone)) throw new Error("Enter a name and valid phone number.");
  return { name: name.trim(), phone: phone.trim(), studentId: studentId?.trim() || "",
    department: department?.trim() || "", year: year?.trim() || "" };
}

function normalize(email) {
  const clean = email.trim().toLowerCase();
  if (!isValidEmail(clean)) throw new Error("Enter a valid email address.");
  return clean;
}

export async function register(fields) {
  const email = normalize(fields.email);
  const details = editable(fields);
  if (!fields.password || fields.password.length < 6) throw new Error("Use at least six characters.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(fields.password, salt);
  // Read after the asynchronous derivation so concurrent submissions see earlier writes.
  const users = accounts();
  if (users.some(u => u.email === email)) throw new Error("This email is already registered.");
  const account = { ...details, email, id: crypto.randomUUID(), role: "student",
    suspended: false, createdAt: new Date().toISOString(), salt: encode(salt), hash };
  writeLocal(keys.users, [...users, account]);
  return profile(account);
}

export async function login(address, password) {
  const email = normalize(address);
  const account = accounts().find(u => u.email === email);
  if (!account || await derive(password, Uint8Array.from(atob(account.salt), c => c.charCodeAt(0))) !== account.hash) {
    throw new Error("Incorrect email or password.");
  }
  const current = accounts().find(u => u.id === account.id);
  if (!current || current.suspended) throw new Error("Account unavailable or suspended.");
  writeLocal(keys.session, current.id);
  return profile(current);
}

export function restoreSession() {
  let id;
  try {
    id = JSON.parse(localStorage.getItem(keys.session));
  } catch {
    throw new Error("Could not restore your session. Check browser storage or sign in again.");
  }
  if (!id) return null;
  const account = accounts().find(u => u.id === id);
  return account && !account.suspended ? profile(account) : null;
}

export function logout() {
  localStorage.removeItem(keys.session);
}

export function requireUser(admin = false) {
  const user = restoreSession();
  if (!user) throw new Error("Authentication required.");
  if (admin && user.role !== "admin") throw new Error("Admin authorization required.");
  return user;
}

export function saveProfile(fields) {
  const user = requireUser();
  const users = accounts();
  const account = users.find(u => u.id === user.id);
  Object.assign(account, editable({ ...account, ...fields }));
  writeLocal(keys.users, users);
  return profile(account);
}

export function listProfiles() {
  requireUser(true);
  return accounts().map(profile);
}

export function suspendStudent(id, suspended) {
  if (typeof suspended !== "boolean") throw new Error("Invalid account status.");
  changeStudent(id, suspended ? "Suspended" : "Reactivated", student => {
    student.suspended = suspended;
  });
}

export function removeStudent(id) {
  changeStudent(id, "Removed", (student, users) => users.splice(users.indexOf(student), 1));
}

function changeStudent(id, action, change) {
  const admin = requireUser(true);
  const users = accounts();
  const student = users.find(u => u.id === id && u.role === "student");
  if (!student) throw new Error("Student not found.");
  const previous = accounts();
  change(student, users);
  writeLocal(keys.users, users);
  try {
    updateRecords(records => logAction(records, admin, "Account " + action, id, action + " student account"));
  } catch (error) {
    writeLocal(keys.users, previous);
    throw error;
  }
}
