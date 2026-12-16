import { campusDate } from "../utils/campus";
import { keys, readLocal } from "../utils/storage";

export function logAction(records, user, action, target, description) {
  if (user.role !== "admin") return;
  records.logs.unshift({ id: crypto.randomUUID(), adminId: user.id, action, target,
    description, createdAt: new Date().toISOString() });
}

export function notify(records, recipient, text) {
  const ids = recipient === "admin"
    ? readLocal(keys.users, []).filter(u => u.role === "admin").map(u => u.id)
    : [recipient];
  for (const userId of ids) {
    records.notifications.unshift({ id: crypto.randomUUID(), userId, text,
      read: false, createdAt: new Date().toISOString() });
  }
}

export function published(entry, today = campusDate()) {
  return entry.published && entry.start <= today && (!entry.end || today <= entry.end);
}

export function alertsFor(records, userId) {
  const notices = records.announcements.filter(a => published(a) && a.type === "Important")
    .map(a => ({ id: a.id, text: a.title + " - " + a.description, createdAt: a.start,
      read: a.readBy.includes(userId) }));
  return [...notices, ...records.notifications.filter(n => n.userId === userId)]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
