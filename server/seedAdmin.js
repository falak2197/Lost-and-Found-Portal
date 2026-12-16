import bcrypt from "bcrypt";
import { openStore, stamp } from "./store.js";

export const demoEmail = "admin@lostfound";
export const demoPassword = "admin 123";

export async function seedAdmin(file, email, password) {
  const store = openStore(file);
  if (store.data.users.some(user => user.email.toLowerCase() === email)) return;
  if (Buffer.byteLength(password) > 72) throw new Error("ADMIN_PASSWORD exceeds bcrypt's 72-byte limit.");
  const hash = await bcrypt.hash(password, 12);
  store.update(db => {
    db.users.push({
      ...stamp(), email, hash, role: "admin", suspended: false, name: "Administrator",
      phone: "", studentId: "", department: "", year: "",
    });
  });
}
