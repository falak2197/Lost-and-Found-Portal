import { supabase } from "./supabase";
import { campusEnv } from "../utils/campusEnv";

// The SDK refreshes the session. PostgREST applies RLS using the user's JWT.
export async function request(table, { method = "GET", query = {}, body, signal, returning = false } = {}) {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw new Error("Please sign in again.");
  const url = new URL("/rest/v1/" + table, campusEnv.VITE_SUPABASE_URL);
  url.search = new URLSearchParams(query).toString();
  const response = await fetch(url, {
    method, signal,
    headers: {
      apikey: campusEnv.VITE_SUPABASE_PUBLISHABLE_KEY,
      Authorization: "Bearer " + data.session.access_token,
      "Content-Type": "application/json",
      ...(returning && { Prefer: "return=representation" }),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    if ([401, 403].includes(response.status)) throw new Error("Access denied. Check your account and sign in again.");
    if (response.status === 400) throw new Error("Invalid report or message. Check the required fields and lengths.");
    throw new Error("Request failed (" + response.status + "). Please retry.");
  }
  if (method !== "GET" && !returning) return;
  const rows = await response.json();
  if (returning && rows.length !== 1) throw new Error("Record not found or permission denied.");
  return returning ? rows[0] : rows;
}

// Fetch every page so matches and filters include older reports.
export async function readAll(table, signal) {
  const rows = [];
  const limit = 200;
  while (true) {
    const page = await request(table, {
      signal, query: { order: "created_at.desc,id.desc", limit, offset: rows.length },
    });
    rows.push(...page);
    if (page.length < limit) return rows;
  }
}

export function camelCaseRow(row) {
  return Object.fromEntries(Object.entries(row).map(([key, value]) =>
    [key.replace(/_([a-z])/g, (_, c) => c.toUpperCase()), value]
  ));
}
