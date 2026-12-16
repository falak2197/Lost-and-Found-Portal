import { api, getToken, saveToken, clearToken } from "./api";

export async function register(fields) {
  return api("/api/auth/register", { method: "POST", body: fields });
}

export async function login(email, password) {
  const { token, user } = await api("/api/auth/login", {
    method: "POST", body: { email, password },
  });
  saveToken(token);
  return user;
}

export async function restoreSession(signal) {
  const token = getToken();
  if (!token) return null;
  const user = await api("/api/auth/me", { signal });
  if (signal?.aborted || getToken() !== token) return null;
  return user;
}

export function logout() {
  clearToken();
}

export async function saveProfile(fields) {
  const token = getToken();
  const updated = await api("/api/auth/me", { method: "PUT", body: fields });
  if (!token || getToken() !== token) throw new Error("Session changed.");
  return updated;
}

export async function suspendStudent(id, suspended) {
  return api("/api/admin/users/" + encodeURIComponent(id) + "/suspend", {
    method: "PATCH", body: { suspended },
  });
}
