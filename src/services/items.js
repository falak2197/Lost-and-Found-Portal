import { readRecords, updateRecords } from "../utils/storage";
import { validateListing, validateReportForm } from "../utils/validation";
import { logAction, notify } from "./events";
import { requireUser } from "./profiles";

export function publicListing({ proof, ...item }) {
  return item;
}

function listing(fields) {
  const result = validateListing(fields, fields.type);
  if (!result.valid) throw new Error(result.error);
  const { itemName, category, location, locationCode, date, time, description } = fields;
  return { itemName: itemName.trim(), category, location: location.trim(),
    locationCode: locationCode || "", date, time: time || "", description: description.trim() };
}

function findItem(records, id, user) {
  const item = records.items.find(row => row.id === id);
  if (!item || item.archived) throw new Error("Item not found.");
  if (user && item.ownerId !== user.id && user.role !== "admin") {
    throw new Error("Unauthorized: Owner or admin required.");
  }
  return item;
}

export async function listItems() {
  requireUser();
  return readRecords().items.filter(item => !item.archived).map(publicListing);
}

export async function createReport(type, fields) {
  const user = requireUser();
  if (!["lost", "found"].includes(type)) throw new Error("Invalid report type.");
  const validation = validateReportForm(fields, type);
  if (!validation.valid) throw new Error(validation.error);
  const { exactBrandModel, serialNumber, identifyingMarks, privateDescription,
    contactName, contactEmail, contactPhone, imageData } = fields;
  const item = {
    ...listing(fields), id: crypto.randomUUID(), ownerId: user.id, type,
    status: type === "found" ? "Found" : "Lost", flagged: false,
    createdAt: new Date().toISOString(),
    proof: { exactBrandModel, serialNumber, identifyingMarks, privateDescription,
      contactName, contactEmail, contactPhone, privateImageUrl: imageData || "" },
  };
  return updateRecords(records => {
    records.items.unshift(item);
    notify(records, "admin", "New " + type + " report: " + item.itemName);
    return publicListing(item);
  });
}

export async function privateDetails(id) {
  return findItem(readRecords(), id, requireUser()).proof;
}

export async function editReport(id, fields) {
  const user = requireUser();
  return updateRecords(records => {
    const item = findItem(records, id, user);
    Object.assign(item, listing(fields), { updatedAt: new Date().toISOString() });
    logAction(records, user, "Report edited", id, item.itemName);
    if (user.id !== item.ownerId) notify(records, item.ownerId, "Report updated: " + item.itemName);
    return publicListing(item);
  });
}

function resolve(records, item, user) {
  if (item.status === "Resolved") throw new Error("Already resolved.");
  item.status = "Resolved";
  logAction(records, user, "Report resolved", item.id, item.itemName);
  notify(records, item.ownerId, "Resolved: " + item.itemName);
  item.resolvedBy = user.id;
  item.resolvedAt = new Date().toISOString();
  for (const claim of records.claims) {
    if (claim.itemId === item.id && claim.status === "Pending") {
      claim.status = "Closed";
      notify(records, claim.claimantId, "Claim closed after recovery: " + item.itemName);
    }
  }
  return publicListing(item);
}

export async function resolveReport(id) {
  const user = requireUser();
  return updateRecords(records => resolve(records, findItem(records, id, user), user));
}

export async function deleteReport(id) {
  const user = requireUser();
  updateRecords(records => {
    const item = findItem(records, id, user);
    logAction(records, user, "Report deleted", id, item.itemName);
    notify(records, item.ownerId, "Report removed: " + item.itemName);
    for (const c of records.claims.filter(c => c.itemId === id)) {
      notify(records, c.claimantId, "Claim removed with report: " + item.itemName);
    }
    records.items = records.items.filter(item => item.id !== id);
    records.claims = records.claims.filter(claim => claim.itemId !== id);
    for (const report of records.reports) {
      if (report.itemId === id) report.itemId = null;
    }
  });
}

export function listClaims() {
  const user = requireUser();
  const { claims, items } = readRecords();
  const owned = new Set(items.filter(item => item.ownerId === user.id).map(item => item.id));
  return claims.filter(c => user.role === "admin" || c.claimantId === user.id || owned.has(c.itemId));
}

export function submitClaim(itemId, reason) {
  const user = requireUser();
  updateRecords(records => {
    const item = findItem(records, itemId);
    if (item.ownerId === user.id || item.status !== "Found") throw new Error("This report cannot be claimed.");
    if (typeof reason !== "string" || reason.trim().length < 5 || reason.length > 500) throw new Error("Describe an identifying detail.");
    if (records.claims.some(c => c.itemId === itemId && c.claimantId === user.id)) {
      throw new Error("You already submitted a claim.");
    }
    notify(records, "admin", "New claim: " + item.itemName);
    notify(records, item.ownerId, "New ownership claim: " + item.itemName);
    records.claims.unshift({ id: crypto.randomUUID(), itemId, itemName: item.itemName,
      claimantId: user.id, claimantName: user.name, reason: reason.trim(),
      status: "Pending", createdAt: new Date().toISOString() });
  });
}

export function reviewClaim(id, accept, note = "") {
  if (typeof accept !== "boolean" || typeof note !== "string" || note.length > 500) throw new Error("Invalid review.");
  const user = requireUser();
  updateRecords(records => {
    const claim = records.claims.find(c => c.id === id);
    if (!claim || claim.status !== "Pending") throw new Error("Claim unavailable.");
    const item = findItem(records, claim.itemId, user);
    if (item.status !== "Found" || records.claims.some(c => c.itemId === item.id && c.status === "Accepted")) {
      throw new Error("This item already has a decision.");
    }
    if (claim.claimantId === user.id) throw new Error("You cannot review your own claim.");
    claim.status = accept ? "Accepted" : "Rejected";
    claim.reviewedBy = user.id;
    claim.reviewedAt = new Date().toISOString();
    claim.note = note.trim();
    logAction(records, user, accept ? "Claim approved" : "Claim rejected", id, item.itemName);
    notify(records, claim.claimantId, [accept ? "Claim approved" : "Claim rejected", item.itemName, claim.note].filter(Boolean).join(" - "));
    if (accept) resolve(records, item, user);
  });
}
