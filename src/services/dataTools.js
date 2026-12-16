import { getCategoryLabel, readRecords, updateRecords } from "../utils/storage";
import { campusDate } from "../utils/campus";
import { validateReportForm, validateContactForm } from "../utils/validation";
import { logAction } from "./events";
import { requireUser } from "./profiles";
import { priorities, validDate, validNotice } from "./workspace";

export function inRange(timestamp, from, to) {
  if (!from && !to) return true;
  if (!timestamp || !Number.isFinite(Date.parse(timestamp))) return false;
  const day = campusDate(new Date(timestamp));
  return (!from || day >= from) && (!to || day <= to);
}

export function analytics(data, from, to) {
  const range = rows => rows.filter(row => inRange(row.createdAt, from, to));
  const items = range(data.items);
  const recovered = items.filter(i => i.status === "Resolved").length;
  const group = (rows, key) => {
    const counts = new Map();
    for (const row of rows) {
      const name = key(row);
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    return [...counts].sort(([a], [b]) => a.localeCompare(b));
  };
  const month = row => stamp(row.createdAt) ? campusDate(new Date(row.createdAt)).slice(0, 7) : "Unknown";
  return {
    rate: items.length ? Math.round(100 * recovered / items.length) + "%" : "No reports",
    charts: {
      "Monthly reports": group(items, month),
      "Report types": group(items, i => i.type),
      Categories: group(items, i => getCategoryLabel(i.category)),
      Locations: group(items, i => i.location),
      "Claim decisions": group(range(data.claims), c => c.status === "Accepted" ? "Approved" : c.status),
      "Message resolution": group(range(data.contactMessages), m => m.resolved ? "Resolved" : "Open"),
      "Monthly registrations": group(range(data.students.filter(u => stamp(u.createdAt))), month),
    },
  };
}

export const collections = ["items", "claims", "reports", "messages", "announcements", "notifications"];
const text = v => typeof v === "string" && v.trim().length > 0;
const stamp = v => text(v) && validDate(v.slice(0,10)) && Number.isFinite(Date.parse(v));
const identifier = v => typeof v === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(v);
function check(ok) {
  if (!ok) throw new Error("Incompatible backup. Check its version, fields and record relationships.");
}

// Reject unknown properties, including account or session fields, at every level.
function shape(row, fields, nested = []) {
  const allowed = fields.split(" ");
  check(row && typeof row === "object" && !Array.isArray(row));
  for (const [key, value] of Object.entries(row)) {
    check(allowed.includes(key) && (nested.includes(key) || typeof value === "string"));
  }
}
function flags(row, fields) {
  check(fields.every(k => !(k in row) || typeof row[k] === "boolean"));
}

export function validateBackup(file) {
  requireUser(true);
  shape(file, "version date records", ["version", "records"]);
  check(file.version === 1 && stamp(file.date));
  const r = file.records;
  shape(r, collections.join(" "), collections);
  const ids = new Set();
  for (const name of collections) {
    check(Array.isArray(r[name]));
    for (const row of r[name]) {
      check(identifier(row?.id) && !ids.has(row.id));
      ids.add(row.id);
      if (name !== "announcements") check(stamp(row.createdAt));
    }
  }
  const items = new Map();
  for (const i of r.items) {
    shape(i, "id ownerId type itemName category location locationCode date time description status flagged archived createdAt proof updatedAt resolvedAt resolvedBy", ["proof","archived","flagged"]);
    flags(i, ["archived","flagged"]);
    shape(i.proof, "exactBrandModel serialNumber identifyingMarks privateDescription contactName contactEmail contactPhone privateImageUrl");
    check(text(i.itemName) && text(i.category) && text(i.location) && text(i.description));
    check(identifier(i.ownerId) && ["lost","found"].includes(i.type) &&
      [i.type === "lost" ? "Lost" : "Found", "Resolved"].includes(i.status) &&
      validDate(i.date) && validateReportForm({ ...i, ...i.proof }, i.type).valid);
    const image = i.proof.privateImageUrl;
    check(!image || /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/]+=*$/i.test(image));
    items.set(i.id, i);
  }
  const winners = new Set();
  const pairs = new Set();
  for (const c of r.claims) {
    shape(c, "id itemId itemName claimantId claimantName status reason createdAt reviewedBy reviewedAt note");
    const item = items.get(c.itemId);
    const pair = c.itemId + ":" + c.claimantId;
    check(item?.type === "found" && identifier(c.claimantId) && c.claimantId !== item.ownerId &&
      text(c.claimantName) && text(c.itemName) && text(c.reason) && !pairs.has(pair) &&
      ["Accepted","Rejected","Pending","Closed"].includes(c.status));
    pairs.add(pair);
    if (c.status === "Closed") check(item.status === "Resolved");
    if (c.status === "Pending") check(item.status === "Found");
    if (c.status === "Accepted") {
      check(item.status === "Resolved" && !winners.has(item.id));
      winners.add(item.id);
    }
  }
  for (const f of r.reports) {
    shape(f, "id itemId itemName reportedUserId reportedBy reporterEmail reason createdAt status reviewedBy", ["itemId"]);
    check(identifier(f.reportedBy) && identifier(f.reportedUserId) && text(f.reporterEmail));
    check((f.itemId === null || items.has(f.itemId)) && text(f.reason) && text(f.itemName) &&
      ["Open","Reviewed","Dismissed"].includes(f.status));
  }
  for (const m of r.messages) {
    shape(m, "id name email subject message createdAt senderId read archived resolved priority replies notes", ["read","archived","resolved","replies","senderId"]);
    flags(m, ["read","archived","resolved"]);
    check((m.senderId == null || identifier(m.senderId)) && ["name","email","subject","message"].every(k => text(m[k])) &&
      validateContactForm(m).valid && priorities.includes(m.priority ?? "Normal") && Array.isArray(m.replies ?? []));
    for (const reply of m.replies ?? []) {
      shape(reply, "text createdAt adminId");
      check(text(reply.text) && stamp(reply.createdAt) && identifier(reply.adminId));
    }
  }
  for (const a of r.announcements) {
    shape(a, "id title type description start end published readBy dismissedBy", ["published","readBy","dismissedBy"]);
    check(validNotice(a) && [a.readBy,a.dismissedBy].every(list => Array.isArray(list) && list.every(identifier)));
  }
  for (const n of r.notifications) {
    shape(n, "id userId text createdAt read", ["read"]);
    check(identifier(n.userId) && text(n.text) && typeof n.read === "boolean");
  }
  return file;
}

export function backup() {
  requireUser(true);
  const records = readRecords();
  return validateBackup({ version: 1, date: new Date().toISOString(),
    records: Object.fromEntries(collections.map(name => [name, records[name]])) });
}

export function restoreBackup(file) {
  const admin = requireUser(true);
  validateBackup(file);
  updateRecords(records => {
    Object.assign(records, file.records);
    logAction(records, admin, "Restore", file.date, "Replaced supported collections");
  });
}

export function csv(rows) {
  requireUser(true);
  return rows.map(row => row.map(value => {
    let cell = String(value ?? "");
    if (/^\s*[=+@-]/.test(cell)) cell = "'" + cell;
    return '"' + cell.replaceAll('"', '""') + '"';
  }).join(",")).join("\r\n");
}

export function download(kind, data) {
  const user = requireUser(true);
  let content;
  if (kind === "backup") content = JSON.stringify(backup());
  else if (kind === "reports") content = csv([["ID","Name","Type","Category","Location","Date","Status","Archived","Owner"],
    ...data.items.map(i => [i.id,i.itemName,i.type,i.category,i.location,i.date,i.status,!!i.archived,i.ownerId])]);
  else if (kind === "messages") content = csv([["Date","Sender","Email","Subject","Message","Resolved"],
    ...data.contactMessages.map(m => [m.createdAt,m.name,m.email,m.subject,m.message,!!m.resolved])]);
  else if (kind === "analytics") {
    const { charts, rate } = analytics(data);
    content = csv([["Metric","Group","Value"], ["Recovery","All",rate],
      ...Object.entries(charts).flatMap(([title, rows]) => rows.map(row => [title, ...row]))]);
  } else throw new Error("Unknown export.");
  const ext = kind === "backup" ? "json" : "csv";
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(new Blob([content], { type: ext === "json" ? "application/json" : "text/csv" }));
  anchor.download = "lostfound-" + kind + "-" + campusDate() + "." + ext;
  try {
    updateRecords(records => logAction(records, user, "Export", kind, "Requested " + ext + " download"));
    anchor.click();
  } finally { setTimeout(() => URL.revokeObjectURL(anchor.href), 1000); }
}
