import { keys } from "../src/utils/storage";

// UI fixtures only. Authentication tests use real Web Crypto.
export function mockSession(id, overrides = {}) {
  if (!id) return;
  localStorage.setItem(keys.users, JSON.stringify([{
    id, email: "student@example.org", name: "Student", phone: "9876543210",
    role: "student", suspended: false, salt: "fixture", hash: "fixture", ...overrides,
  }]));
  localStorage.setItem(keys.session, JSON.stringify(id));
}
