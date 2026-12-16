import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import request from "supertest";
import { createApp } from "./app.js";
import { demoEmail, demoPassword, seedAdmin } from "./seedAdmin.js";

const dir = mkdtempSync(join(tmpdir(), "portal-api-"));
const file = join(dir, "records.json");
const secret = randomBytes(32).toString("hex");
const password = randomBytes(12).toString("hex");
const signup = { name: "Test", phone: "1234567890", studentId: "123", department: "CS",
  year: "1", email: "owner@example.org", password, role: "admin" };
const listing = { type: "found", itemName: "Watch", category: "Other", location: "Hall",
  date: "2025-01-01", description: "Blue strap", serialNumber: "secret-serial",
  identifyingMarks: "Initials", contactName: signup.name, contactEmail: signup.email, contactPhone: signup.phone };
const reason = { reason: "Engraved initials" };
const tokens = {};
let api, snapshot;
const start = () => request(createApp({ file, secret }));
const call = (who, method, url, body) => api[method]("/api/" + url).auth(tokens[who], { type: "bearer" }).send(body);
const create = async (type = "found") => (await call("owner", "post", "items", { ...listing, type }).expect(201)).body.id;

beforeAll(async () => {
  api = start();
  const registration = await api.post("/api/auth/register").send(signup).expect(201);
  expect(registration.body.role).toBe("student");
  expect(registration.body).not.toHaveProperty("hash");
  const db = JSON.parse(readFileSync(file, "utf8"));
  expect(db.users[0].hash).toMatch(/^\$2/);
  expect(JSON.stringify(db)).not.toContain(password);
  // Fixture accounts share the synthetic password. Only the fixture grants admin.
  for (const id of ["peer", "other", "admin"]) {
    db.users.push({ ...db.users[0], id, email: id + "@example.org", role: id === "admin" ? "admin" : "student" });
  }
  snapshot = JSON.stringify(db);
  writeFileSync(file, snapshot);
  api = start();
  for (const { email } of db.users) {
    const login = await api.post("/api/auth/login").send({ email, password }).expect(200);
    tokens[email.split("@")[0]] = login.body.token;
  }
}, 15000);
beforeEach(() => {
  writeFileSync(file, snapshot);
  api = start();
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

test("startup seeds one demo admin and preserves the account on restart", async () => {
  await seedAdmin(file, demoEmail, demoPassword);
  const seeded = readFileSync(file, "utf8");
  await seedAdmin(file, demoEmail, password);
  expect(readFileSync(file, "utf8")).toBe(seeded);
  api = start();
  const login = await api.post("/api/auth/login")
    .send({ email: demoEmail, password: demoPassword }).expect(200);
  expect(login.body.user).toMatchObject({ name: "Administrator", role: "admin", suspended: false });
  expect(login.body.user).not.toHaveProperty("hash");
  await api.get("/api/admin/overview").auth(login.body.token, { type: "bearer" }).expect(200);
  await call("owner", "get", "admin/overview").expect(403);
  await api.post("/api/auth/register").send({ ...signup, email: demoEmail }).expect(400);
  await api.post("/api/auth/login").send({ email: demoEmail, password }).expect(401);
  await api.post("/api/auth/login").send({ email: "other@lostfound", password }).expect(400);
});

test("only the configured admin address gets the login exception", async () => {
  const adminEmail = "staff@campus";
  await seedAdmin(file, adminEmail, password);
  const custom = request(createApp({ file, secret, adminEmail }));
  await custom.post("/api/auth/login").send({ email: adminEmail, password }).expect(200);
  await custom.post("/api/auth/login").send({ email: demoEmail, password }).expect(400);
  await custom.post("/api/auth/register").send({ ...signup, email: adminEmail }).expect(400);
});

test("registration, invalid credentials, bearer authentication and role checks", async () => {
  await api.post("/api/auth/register").send({ ...signup, email: signup.email.toUpperCase() }).expect(400);
  await api.post("/api/auth/login").send({ ...signup, password: "incorrect" }).expect(401);
  await api.get("/api/items").expect(401);
  await api.get("/api/auth/me").set("Authorization", "Bearer invalid").expect(401);
  const me = await call("owner", "get", "auth/me").expect(200);
  expect(me.body.email).toBe(signup.email);
  expect(me.body).not.toHaveProperty("hash");
  await call("peer", "get", "admin/overview").expect(403);
});

test("profile updates validate editable fields and preserve account identity and privileges", async () => {
  await api.put("/api/auth/me").send({ name: "New" }).expect(401);
  for (const invalid of [{ name: " " }, { phone: "bad" }, { year: [] }, { role: "admin" }]) {
    await call("peer", "put", "auth/me", invalid).expect(400);
  }
  const result = await call("peer", "put", "auth/me", {
    name: " Updated ", department: "Design", id: "admin", role: "admin",
    email: "admin@example.org", suspended: true, hash: "ignored",
  }).expect(200);
  expect(result.body).toMatchObject({ id: "peer", uid: "peer", role: "student", name: "Updated",
    department: "Design", email: "peer@example.org", suspended: false, phone: signup.phone });
  expect(result.body).not.toHaveProperty("hash");
  api = start();
  await call("peer", "get", "auth/me").expect(200, result.body);
  await call("peer", "get", "admin/overview").expect(403);
  expect((await call("admin", "get", "auth/me")).body.name).toBe(signup.name);
});

test("private proof, persistence, owner permissions and protected fields", async () => {
  const path = "items/" + await create();
  api = start();
  for (const url of ["items", path, "admin/overview"]) {
    const result = await call("admin", "get", url).expect(200);
    expect(result.text).not.toContain("secret-serial");
    expect(result.text).not.toContain('"hash"');
  }
  for (const who of ["owner", "admin"]) {
    const result = await call(who, "get", path + "/proof").expect(200);
    expect(result.body.serialNumber).toBe(listing.serialNumber);
  }
  await call("peer", "get", path + "/proof").expect(403);
  await call("peer", "put", path, listing).expect(403);
  await call("peer", "delete", path).expect(403);
  await call("peer", "post", path + "/resolve").expect(403);
  const edited = await call("owner", "put", path, { ...listing, itemName: "Clock", ownerId: "peer", status: "Resolved" }).expect(200);
  expect(edited.body).toMatchObject({ itemName: "Clock", status: "Found" });
  expect(edited.body.ownerId).not.toBe("peer");
});

test("bad inputs and missing records produce JSON errors", async () => {
  const result = await call("peer", "post", "items", { ...listing, location: {} }).expect(400);
  expect(result.body.error).toBeTruthy();
  await call("peer", "get", "items/missing").expect(404);
  await call("peer", "post", "messages", {}).expect(400);
});

test("claim eligibility, visibility, rejection and duplicate prevention", async () => {
  const path = "items/" + await create() + "/claims";
  await call("owner", "post", path, reason).expect(400);
  await call("peer", "post", "items/" + await create("lost") + "/claims", reason).expect(400);
  await call("peer", "post", path, { reason: "abc" }).expect(400);
  const claim = await call("peer", "post", path, reason).expect(201);
  await call("other", "get", "claims").expect(200, []);
  const review = "claims/" + claim.body.id;
  await call("other", "patch", review, { accept: true }).expect(403);
  await call("owner", "patch", review, { accept: false }).expect(200);
  await call("peer", "post", path, reason).expect(400);
  await call("other", "post", path, reason).expect(201);
});

test("acceptance resolves, closes competing claims and deletion cascades", async () => {
  const path = "items/" + await create();
  const claim = await call("peer", "post", path + "/claims", reason).expect(201);
  await call("other", "post", path + "/claims", reason).expect(201);
  await call("owner", "patch", "claims/" + claim.body.id, { accept: true }).expect(200);
  api = start();
  expect((await call("owner", "get", "claims")).body.map(c => c.status)).toEqual(["Closed", "Accepted"]);
  expect((await call("peer", "get", path)).body.status).toBe("Resolved");
  await call("owner", "post", path + "/resolve").expect(400);
  await call("admin", "delete", path).expect(204);
  await call("admin", "get", "claims").expect(200, []);
  await call("owner", "get", path + "/proof").expect(404);
});

test("admin cannot approve own claim and manual recovery closes it", async () => {
  const path = "items/" + await create();
  const claim = await call("admin", "post", path + "/claims", reason).expect(201);
  await call("admin", "patch", "claims/" + claim.body.id, { accept: true }).expect(403);
  await call("owner", "post", path + "/resolve").expect(200);
  expect((await call("admin", "get", "claims")).body[0].status).toBe("Closed");
});

test("moderation, linked messages and suspension of an active session", async () => {
  const itemId = await create();
  const report = await call("peer", "post", "reports", { itemId, ...reason }).expect(201);
  const path = "admin/reports/" + report.body.id;
  const decision = { status: "Reviewed", flagged: true };
  await call("peer", "patch", path, decision).expect(403);
  await call("admin", "patch", path, decision).expect(200);
  expect((await call("owner", "get", "items/" + itemId)).body.flagged).toBe(true);
  const message = await call("peer", "post", "messages", { name: "Peer", email: signup.email,
    subject: "Help", message: "Please check this", senderId: "admin" }).expect(201);
  expect(message.body.senderId).toBe("peer");
  await call("admin", "patch", "admin/users/peer/suspend", { suspended: true }).expect(200);
  await call("peer", "get", "items").expect(403);
  await api.post("/api/auth/login").send({ email: "peer@example.org", password }).expect(403);
});
