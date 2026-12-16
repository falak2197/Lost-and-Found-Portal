import { apiUrl } from "./apiUrl";

const baseUrl = (apiUrl || "http://localhost:3000").replace(/\/+$/, "");
export const TOKEN_KEY = "lostfound.v1.token";

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    throw new Error("Could not access your session. Check browser storage and try again.");
  }
}

export function saveToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

// Pass an API path such as /api/items and an optional JSON body.
export async function api(path, { method = "GET", body, signal } = {}) {
  const token = getToken();
  const headers = { Accept: "application/json", "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;

  const response = await fetch(baseUrl + path, {
    method, headers, signal, body: JSON.stringify(body),
  });

  if (response.status === 204) return null;
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const message = data?.error || "Request failed (HTTP " + response.status + ").";
    // A delayed response from an older session must not sign out a new user.
    if (response.status === 401 && getToken() === token) {
      clearToken();
      window.dispatchEvent(new CustomEvent("auth:expired", { detail: message }));
    }
    throw new Error(message);
  }
  return response.json();
}
