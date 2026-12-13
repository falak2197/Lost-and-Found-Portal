import { renderHook, act, waitFor } from "@testing-library/react";
import { AuthProvider, useAuth } from "../src/context/AuthContext";
import { supabase } from "../src/services/supabase";
import { mockSession } from "./mockSession";

const auth = supabase.auth;
const email = "student@gmail.com";
const fields = { name: "Student", phone: "123456789", studentId: "123",
  department: "CSE", year: "1st Year", role: "admin", suspended: false };
const provider = () => renderHook(useAuth, { wrapper: AuthProvider });

test("cleans up obsolete credentials and preserves reports, signup only sends safe fields", async () => {
  mockSession(null);
  localStorage.setItem("lf_portal_users", "legacy");
  localStorage.setItem("lf_portal_current_user_id", "old");
  localStorage.setItem("lf_portal_items", "[]");
  auth.signUp.mockResolvedValue({ error: null });
  const { result } = provider();
  expect(localStorage.getItem("lf_portal_users")).toBeNull();
  expect(localStorage.getItem("lf_portal_current_user_id")).toBeNull();
  expect(localStorage.getItem("lf_portal_items")).toBe("[]");
  await result.current.register({ ...fields, email, password: "test-only" });
  const payload = auth.signUp.mock.calls[0][0];
  expect(payload.options.data).toEqual({ name: "Student", phone: "123456789",
    department: "CSE", year: "1st Year", student_id: "123" });
  expect(payload.options.emailRedirectTo).toBe(window.location.origin + "/login");
  expect(result.current.user).toBeNull();
  expect(JSON.stringify(localStorage)).not.toContain("test-only");
});

test.each(["student+portal@gmail.com", "a@chitkara.edu.in", "a@students.example.ac.uk", "name@example.org"])(
  "accepts %s for registration, login and recovery without granting privileges", async address => {
    mockSession(null);
    for (const fn of [auth.signUp, auth.signInWithPassword, auth.resetPasswordForEmail]) {
      fn.mockResolvedValue({ error: null });
    }
    const { result } = provider();
    await result.current.register({ ...fields, email: address, password: "test-only" });
    await act(async () => { await result.current.login(" " + address.toUpperCase() + " ", "test-only"); });
    await result.current.resetPassword(address);
    const payload = auth.signUp.mock.calls[0][0];
    expect(payload.email).toBe(address);
    expect(payload.options.data).not.toHaveProperty("role");
    expect(auth.signInWithPassword.mock.calls[0][0].email).toBe(address);
    expect(auth.resetPasswordForEmail.mock.calls[0][0]).toBe(address);
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.isVerifiedStudent).toBe(false);
  }
);

test.each(["bad@", "two@@gmail.com", "a@bad..org"])(
  "rejects %s before any auth request", async address => {
    mockSession(null);
    const { result } = provider();
    await expect(result.current.login(address, "test")).rejects.toThrow(/valid email/);
    await expect(result.current.register({ ...fields, email: address })).rejects.toThrow(/valid email/);
    await expect(result.current.resetPassword(address)).rejects.toThrow(/valid email/);
    expect(auth.signUp).not.toHaveBeenCalled();
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
    expect(auth.resetPasswordForEmail).not.toHaveBeenCalled();
  }
);

test.each([[{}, false], [{ suspended: true }, true], [{ email: "outside@example.org" }, true]])(
  "fails closed for invalid profile %j and confirmation %s", async (row, confirmed) => {
    mockSession("student", row, confirmed);
    const { result } = provider();
    await waitFor(() => expect(result.current.authLoading).toBe(false));
    expect(result.current.isVerifiedStudent).toBe(false);
    expect(result.current.authError).toBeTruthy();
  }
);

test("restores from verified identity, ignores metadata role and limits profile edits", async () => {
  const { query, unsubscribe, emit } = mockSession("student");
  const { result, unmount } = provider();
  await waitFor(() => expect(result.current.isVerifiedStudent).toBe(true));
  expect(result.current.isAdmin).toBe(false);
  await act(async () => { await result.current.updateUserProfile(fields); });
  expect(query.update.mock.calls[0][0]).not.toHaveProperty("role");
  expect(query.update.mock.calls[0][0]).not.toHaveProperty("suspended");
  act(() => emit("SIGNED_OUT", null));
  expect(result.current.user).toBeNull();
  unmount();
  expect(unsubscribe).toHaveBeenCalled();
});

test("login waits for a session event before granting access", async () => {
  const { emit } = mockSession("user");
  const { result } = provider();
  await waitFor(() => expect(result.current.user).toBeTruthy());
  act(() => emit("SIGNED_OUT", null));
  auth.signInWithPassword.mockResolvedValue({ error: null });
  await act(async () => { await result.current.login(email.toUpperCase(), "example"); });
  expect(auth.signInWithPassword).toHaveBeenCalledWith({ email, password: "example" });
  expect(result.current.user).toBeNull();
  act(() => emit("SIGNED_IN", { user: { id: "user" } }));
  await waitFor(() => expect(result.current.user?.uid).toBe("user"));
});

test("reset sends a recovery link, updates password and logs out", async () => {
  mockSession("student");
  auth.resetPasswordForEmail.mockResolvedValue({ error: null });
  auth.updateUser.mockResolvedValue({ error: null });
  auth.signOut.mockResolvedValue({ error: null });
  const { result } = provider();
  await waitFor(() => expect(result.current.user).toBeTruthy());
  await result.current.resetPassword(email);
  expect(auth.resetPasswordForEmail).toHaveBeenCalledWith(email, {
    redirectTo: window.location.origin + "/reset-password",
  });
  await act(async () => { await result.current.changePassword("example-only"); });
  expect(auth.updateUser).toHaveBeenCalledWith({ password: "example-only" });
  expect(auth.signOut).toHaveBeenCalled();
  expect(result.current.user).toBeNull();
});
