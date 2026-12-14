import { renderHook, act } from "@testing-library/react";
import { AuthProvider, useAuth } from "../src/context/AuthContext";
import { setupAdmin } from "../scripts/setup-admin";
import { keys } from "../src/utils/storage";
import { register, login, restoreSession, saveProfile, suspendStudent, listProfiles } from "../src/services/profiles";

const email = "student+demo@gmail.com";
const fields = { email, name: "Student", phone: "123456789", studentId: "123",
  department: "CSE", year: "1st Year", role: "admin", password: "example-test-only" };
const provider = () => renderHook(useAuth, { wrapper: AuthProvider });

test("unique salts and hashes for identical passwords, no plaintext, no implicit privileges", async () => {
  localStorage.setItem("lf_portal_users", "previous records");
  const a = await register({ ...fields, setupAdmin: true });
  await register({ ...fields, email: "other@campus.edu" });
  expect(a.role).toBe("student");
  expect(a).not.toHaveProperty("hash");
  const raw = localStorage.getItem(keys.users);
  expect(raw).not.toContain(fields.password);
  const [first, second] = JSON.parse(raw);
  expect(atob(first.salt)).toHaveLength(16);
  expect(atob(first.hash)).toHaveLength(32);
  expect(first.salt).not.toBe(second.salt);
  expect(first.hash).not.toBe(second.hash);
  expect(localStorage.getItem("lf_portal_users")).toBe("previous records");
});

test("duplicate addresses are rejected after case and space normalization", async () => {
  await register(fields);
  await expect(register({ ...fields, email: " " + email.toUpperCase() + " " })).rejects.toThrow(/already/);
  expect(JSON.parse(localStorage.getItem(keys.users))).toHaveLength(1);
});

test("incorrect credentials never establish a session", async () => {
  await register(fields);
  await expect(login(email, "wrong")).rejects.toThrow(/Incorrect/);
  await expect(login("unknown@example.org", fields.password)).rejects.toThrow(/Incorrect/);
  expect(restoreSession()).toBeNull();
});

test("local login, profile persistence, provider remount and logout", async () => {
  const first = provider();
  await first.result.current.register(fields);
  expect(first.result.current.user).toBeNull();
  await act(async () => { await first.result.current.login(email.toUpperCase(), fields.password); });
  expect(first.result.current.isSignedIn).toBe(true);
  act(() => { first.result.current.updateUserProfile({ name: "New", role: "admin", email: "h@test.org" }); });
  first.unmount();
  const next = provider();
  expect(next.result.current.user).toMatchObject({ name: "New", email, role: "student" });
  act(() => next.result.current.logout());
  expect(restoreSession()).toBeNull();
  expect(() => saveProfile(fields)).toThrow(/Authentication/);
});

test.each(["no-domain", "a@bad..com", "a b@mail.com"])("invalid address %s", async address => {
  await expect(register({ ...fields, email: address })).rejects.toThrow(/valid email/);
  await expect(login(address, "x")).rejects.toThrow(/valid email/);
});

test("separately provisioned admin can suspend a student", async () => {
  const { id } = await register(fields);
  const admin = { ...fields, email: "admin@example.org", setupAdmin: true };
  expect((await register(admin)).role).toBe("student");
  expect(() => setupAdmin("missing@example.org")).toThrow(/active account/);
  setupAdmin(admin.email);
  expect(() => setupAdmin(email)).toThrow(/already exists/);
  await login(admin.email, fields.password);
  expect(listProfiles()[0]).not.toHaveProperty("hash");
  suspendStudent(id, true);
  await expect(login(email, fields.password)).rejects.toThrow(/suspended/);
  suspendStudent(id, false);
  await login(email, fields.password);
  expect(() => listProfiles()).toThrow(/Admin/);
  expect(() => suspendStudent(id, true)).toThrow(/Admin/);
});

test("corrupt account data fails closed and survives registration", async () => {
  localStorage.setItem(keys.users, "{broken");
  await expect(register(fields)).rejects.toThrow(/preserved/);
  expect(localStorage.getItem(keys.users)).toBe("{broken");
});

test("blocked storage produces an actionable error", () => {
  jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
  const { result } = provider();
  expect(result.current.authError).toMatch(/storage/i);
  expect(result.current.isSignedIn).toBe(false);
});
