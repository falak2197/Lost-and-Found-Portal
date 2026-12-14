import { keys, readLocal, writeLocal } from "../src/utils/storage.js";

// Operator utility for the development server. Never imported by the application.
export function setupAdmin(email) {
  const users = readLocal(keys.users, []);
  if (users.some(user => user.role === "admin")) throw new Error("An administrator already exists.");
  const account = users.find(user => user.email === email.trim().toLowerCase());
  if (!account || account.suspended) throw new Error("Choose an active account.");
  account.role = "admin";
  writeLocal(keys.users, users);
}
