const baseUrl = (import.meta.env.VITE_API_URL || "http://localhost:3000").replace(/\/+$/, "");
export const TOKEN_KEY = "lostfound.v1.token";

// Pass an API path such as /api/items and an optional JSON body.
export async function api(path, { method = "GET", body, signal } = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = { Accept: "application/json", "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;

  const response = await fetch(baseUrl + path, {
    method, headers, signal, body: JSON.stringify(body),
  });

  // A delayed response from an older session must not sign out a new user.
  if (response.status === 401 && localStorage.getItem(TOKEN_KEY) === token) {
    localStorage.removeItem(TOKEN_KEY);
    window.dispatchEvent(new Event("auth:expired"));
  }

  if (response.status === 204) return null;
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error || "Request failed (HTTP " + response.status + ").");
  }
  return response.json();
}
