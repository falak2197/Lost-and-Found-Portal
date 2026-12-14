import { readRecords, updateRecords } from "../utils/storage";
import { validateListing, validateReportForm } from "../utils/validation";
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
  if (!item) throw new Error("Item not found.");
  if (user && item.ownerId !== user.id && user.role !== "admin") {
    throw new Error("Unauthorized: Owner or admin required.");
  }
  return item;
}

export async function listItems() {
  requireUser();
  return readRecords().items.map(publicListing);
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
    return publicListing(item);
  });
}

function resolve(records, item, user) {
  if (item.status === "Resolved") throw new Error("Already resolved.");
  item.status = "Resolved";
  item.resolvedBy = user.id;
  item.resolvedAt = new Date().toISOString();
  for (const claim of records.claims) {
    if (claim.itemId === item.id && claim.status === "Pending") claim.status = "Closed";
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
    findItem(records, id, user);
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
    if (reason.trim().length < 5) throw new Error("Describe an identifying detail.");
    if (records.claims.some(c => c.itemId === itemId && c.claimantId === user.id)) {
      throw new Error("You already submitted a claim.");
    }
    records.claims.unshift({ id: crypto.randomUUID(), itemId, itemName: item.itemName,
      claimantId: user.id, claimantName: user.name, reason: reason.trim(),
      status: "Pending", createdAt: new Date().toISOString() });
  });
}

export function reviewClaim(id, accept) {
  const user = requireUser();
  updateRecords(records => {
    const claim = records.claims.find(c => c.id === id);
    if (!claim || claim.status !== "Pending") throw new Error("Claim unavailable.");
    const item = findItem(records, claim.itemId, user);
    if (claim.claimantId === user.id) throw new Error("You cannot review your own claim.");
    claim.status = accept ? "Accepted" : "Rejected";
    claim.reviewedBy = user.id;
    if (accept) resolve(records, item, user);
  });
}
