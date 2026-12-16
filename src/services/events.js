import { campusDate } from "../utils/campus";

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
