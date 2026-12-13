import { request, readAll, camelCaseRow } from "./api";
import { listProfiles } from "./profiles";
import { listItems, flagReport } from "./items";

export async function adminOverview() {
  const [students, items, reports, messages] = await Promise.all([
    listProfiles(), listItems(), readAll("moderation_reports"), readAll("contact_messages"),
  ]);
  const moderationReports = reports.map(row => ({
    ...camelCaseRow(row),
    itemName: items.find(item => item.id === row.item_id)?.itemName || "Deleted listing",
    reporterEmail: students.find(student => student.id === row.reported_by)?.email,
  }));
  return { students, items, moderationReports, contactMessages: messages.map(camelCaseRow) };
}

export async function reportListing({ itemId, reportedUserId, reason }) {
  await request("moderation_reports", { method: "POST", body: {
    item_id: itemId, reported_user_id: reportedUserId || null, reason: reason.trim(),
  } });
}

export async function review(id, status, reviewer, itemId, flagged) {
  if (itemId && flagged != null) await flagReport(itemId, flagged);
  await request("moderation_reports", {
    method: "PATCH", returning: true, query: { id: "eq." + id },
    body: { status, reviewed_by: reviewer },
  });
}

export async function sendMessage({ name, email, subject, message }) {
  await request("contact_messages", { method: "POST", body: { name, email, subject, message } });
  return { name };
}
