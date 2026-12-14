import { readRecords, updateRecords } from "../utils/storage";
import { validateContactForm } from "../utils/validation";
import { listProfiles, requireUser } from "./profiles";
import { publicListing } from "./items";

export async function adminOverview() {
  const students = listProfiles();
  const records = readRecords();
  return { students, items: records.items.map(publicListing),
    moderationReports: records.reports, contactMessages: records.messages };
}

export async function reportListing({ itemId, reason }) {
  const user = requireUser();
  if (reason.trim().length < 5) throw new Error("Please explain your concern.");
  updateRecords(records => {
    const item = records.items.find(row => row.id === itemId);
    if (!item) throw new Error("Item not found.");
    records.reports.unshift({ id: crypto.randomUUID(), itemId, itemName: item.itemName,
      reportedUserId: item.ownerId, reportedBy: user.id, reporterEmail: user.email,
      reason: reason.trim(), createdAt: new Date().toISOString(), status: "Open" });
  });
}

export async function review(id, status, flagged) {
  const user = requireUser(true);
  updateRecords(records => {
    const report = records.reports.find(r => r.id === id);
    if (!report) throw new Error("Moderation report not found.");
    const item = records.items.find(i => i.id === report.itemId);
    if (item && flagged != null) item.flagged = Boolean(flagged);
    report.status = status;
    report.reviewedBy = user.id;
  });
}

export async function sendMessage({ name, email, subject, message }) {
  const user = requireUser();
  const validation = validateContactForm({ name, email, subject, message });
  if (!validation.valid) throw new Error(validation.error);
  const entry = { id: crypto.randomUUID(), senderId: user.id, name, email, subject, message,
    createdAt: new Date().toISOString() };
  updateRecords(records => records.messages.unshift(entry));
  return entry;
}
