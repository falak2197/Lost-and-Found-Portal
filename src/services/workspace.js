import { readRecords, updateRecords } from "../utils/storage";
import { listProfiles, requireUser } from "./profiles";
import { alertsFor, logAction, notify, published } from "./events";

export const types = ["General", "Important", "Lost & Found Notice", "Maintenance"];
export const priorities = ["Low", "Normal", "High"];

export function readUpdates() {
  const user = requireUser();
  const records = readRecords();
  return {
    alerts: alertsFor(records, user.id),
    notices: records.announcements.filter(a => published(a) && !a.dismissedBy.includes(user.id)),
  };
}

export function acknowledge(dismissId) {
  const user = requireUser();
  updateRecords(records => {
    for (const n of records.notifications) {
      if (!dismissId && n.userId === user.id) n.read = true;
    }
    for (const a of records.announcements.filter(a => published(a))) {
      if (dismissId && a.id !== dismissId) continue;
      if (!a.readBy.includes(user.id)) a.readBy.push(user.id);
      if (dismissId && !a.dismissedBy.includes(user.id)) a.dismissedBy.push(user.id);
    }
  });
}

export function archiveItem(id, archived) {
  const admin = requireUser(true);
  updateRecords(records => {
    const item = records.items.find(i => i.id === id);
    if (!item || typeof archived !== "boolean") throw new Error("Report unavailable.");
    item.archived = archived;
    const action = archived ? "Report archived" : "Report restored";
    logAction(records, admin, action, id, item.itemName);
    notify(records, item.ownerId, action + " - " + item.itemName);
  });
}

export function manageMessages(ids, action, value = "") {
  const admin = requireUser(true);
  if (!ids.length || typeof value !== "string" || value.length > 2000) throw new Error("Invalid message selection or text.");
  const changes = {
    Read: { read: true }, Unread: { read: false }, Resolve: { resolved: true },
    Reopen: { resolved: false }, Archive: { archived: true }, Restore: { archived: false },
  };
  updateRecords(records => {
    for (const id of new Set(ids)) {
      const message = records.messages.find(m => m.id === id);
      if (!message) throw new Error("Message unavailable.");
      if (Object.hasOwn(changes, action)) Object.assign(message, changes[action]);
      else if (action === "Priority" && priorities.includes(value)) message.priority = value;
      else if (action === "Notes") message.notes = value.trim();
      else if (action === "Reply") {
        if (!value.trim() || !listProfiles().some(u => u.id === message.senderId)) {
          throw new Error("A reply needs text and a linked account.");
        }
        const reply = { text: value.trim(), createdAt: new Date().toISOString(), adminId: admin.id };
        message.replies = [...(message.replies || []), reply];
        message.read = true;
        notify(records, message.senderId, "Reply to " + message.subject + " - " + reply.text);
      } else if (action === "Delete") records.messages = records.messages.filter(m => m.id !== id);
      else throw new Error("Invalid inbox action.");
      logAction(records, admin, "Inbox " + action, id, message.subject);
    }
  });
}

export function validDate(day) {
  return typeof day === "string" && /^\d{4}-\d\d-\d\d$/.test(day) &&
    Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10) === day;
}

export function validNotice(a) {
  return types.includes(a.type) && typeof a.published === "boolean" &&
    typeof a.title === "string" && a.title.trim() && a.title.length <= 120 &&
    typeof a.description === "string" && a.description.trim() && a.description.length <= 2000 &&
    validDate(a.start) && (a.end === "" || (validDate(a.end) && a.end >= a.start));
}

export function saveNotice({ id, title, description, start, end, type, published }) {
  const admin = requireUser(true);
  const entry = { title, description, start, end, type, published };
  if (!validNotice(entry)) throw new Error("Check the title, description and publication dates.");
  updateRecords(records => {
    if (id) {
      const previous = records.announcements.find(a => a.id === id);
      if (!previous) throw new Error("Notice unavailable.");
      Object.assign(previous, entry, { readBy: [], dismissedBy: [] });
    } else {
      id = crypto.randomUUID();
      records.announcements.unshift({ id, ...entry, readBy: [], dismissedBy: [] });
    }
    logAction(records, admin, published ? "Announcement published" : "Announcement draft", id, title);
  });
}

export function removeNotice(id) {
  const admin = requireUser(true);
  updateRecords(records => {
    const entry = records.announcements.find(a => a.id === id);
    if (!entry) throw new Error("Notice unavailable.");
    records.announcements = records.announcements.filter(a => a.id !== id);
    logAction(records, admin, "Announcement deleted", id, entry.title);
  });
}
