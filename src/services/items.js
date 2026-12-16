import { api } from "./api";

const itemPath = id => "/api/items/" + encodeURIComponent(id);

export async function listItems(signal) {
  return api("/api/items", { signal });
}

export async function createReport(type, fields) {
  return api("/api/items", { method: "POST", body: { ...fields, type } });
}

export async function privateDetails(id, signal) {
  return api(itemPath(id) + "/proof", { signal });
}

export async function editReport(id, fields) {
  return api(itemPath(id), { method: "PUT", body: fields });
}

export async function resolveReport(id) {
  return api(itemPath(id) + "/resolve", { method: "POST" });
}

export async function deleteReport(id) {
  return api(itemPath(id), { method: "DELETE" });
}

export async function listClaims(signal) {
  return api("/api/claims", { signal });
}

export async function submitClaim(itemId, reason) {
  return api(itemPath(itemId) + "/claims", { method: "POST", body: { reason } });
}

export async function reviewClaim(id, accept, note = "") {
  return api("/api/claims/" + encodeURIComponent(id), {
    method: "PATCH", body: { accept, note },
  });
}
