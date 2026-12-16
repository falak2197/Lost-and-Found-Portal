import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

export function openStore(file) {
  const path = file instanceof URL ? fileURLToPath(file) : file;
  mkdirSync(dirname(path), { recursive: true });
  let data = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {
    users: [], items: [], claims: [], reports: [], messages: [],
    notifications: [], logs: [], announcements: [],
  };

  // One server process. Mutations run synchronously and publish only after rename.
  return {
    get data() { return data; },
    update(change) {
      const next = structuredClone(data);
      const result = change(next);
      writeFileSync(path + ".tmp", JSON.stringify(next), { mode: 0o600 });
      renameSync(path + ".tmp", path);
      data = next;
      return result;
    },
  };
}

export const stamp = () => ({ id: crypto.randomUUID(), createdAt: new Date().toISOString() });

export function notify(db, recipient, text) {
  const ids = recipient === "admin"
    ? db.users.filter(u => u.role === "admin").map(u => u.id) : [recipient];
  for (const userId of ids) db.notifications.unshift({ ...stamp(), userId, text, read: false });
}

export function log(db, user, action, target, description) {
  if (user.role === "admin") {
    db.logs.unshift({ ...stamp(), adminId: user.id, action, target, description });
  }
}
