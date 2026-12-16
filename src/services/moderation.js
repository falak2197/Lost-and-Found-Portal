import { api } from "./api";

export async function adminOverview(signal) {
  return api("/api/admin/overview", { signal });
}

export async function reportListing({ itemId, reason }) {
  return api("/api/reports", { method: "POST", body: { itemId, reason } });
}

export async function review(id, status, flagged) {
  return api("/api/admin/reports/" + encodeURIComponent(id), {
    method: "PATCH", body: { status, flagged },
  });
}

export async function sendMessage({ name, email, subject, message }) {
  return api("/api/messages", { method: "POST", body: { name, email, subject, message } });
}
