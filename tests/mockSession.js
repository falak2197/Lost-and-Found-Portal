import { supabase } from "../src/services/supabase";

export function mockSession(id, overrides = {}, confirmed = true) {
  const email = "student@chitkara.edu.in";
  const identity = { id, email, email_confirmed_at: confirmed ? "2026-01-01" : null,
    user_metadata: { role: "admin" } };
  const row = { id, email, role: "student", suspended: false, name: "Student", ...overrides };
  const unsubscribe = jest.fn();
  let emit;
  supabase.auth.onAuthStateChange.mockImplementation(callback => {
    emit = callback;
    callback("INITIAL_SESSION", id ? { user: identity } : null);
    return { data: { subscription: { unsubscribe } } };
  });
  supabase.auth.getUser.mockResolvedValue({ data: { user: identity } });
  const query = {
    select: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(), maybeSingle: jest.fn().mockResolvedValue({ data: row }),
    single: jest.fn().mockResolvedValue({ data: row }),
  };
  supabase.from.mockReturnValue(query);
  return { query, unsubscribe, emit: (...args) => emit(...args) };
}
