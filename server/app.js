import express from "express";
import cors from "cors";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { isValidPhone, validateSignupForm, validateLoginForm } from "../src/utils/validation.js";
import { openStore, stamp } from "./store.js";
import { check, fields, profile } from "./checks.js";
import { itemRoutes } from "./items.js";
import { moderationRoutes } from "./moderation.js";
import { demoEmail } from "./seedAdmin.js";

export function createApp({ file, secret, origin = "http://localhost:5173", adminEmail = demoEmail }) {
  if (!secret || Buffer.byteLength(secret.trim()) < 32) throw new Error("Configure JWT_SECRET in server/.env");
  const store = openStore(file);
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin }), express.json({ limit: "2mb" }));
  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    req.body ??= {};
    check(typeof req.body === "object" && !Array.isArray(req.body), "Expected a JSON object.");
    next();
  });

  function credentials(body, allowedEmail) {
    const { email, password } = fields(body, "email password", 320);
    const result = validateLoginForm({ email, password }, allowedEmail);
    check(result.valid, result.error);
    check(Buffer.byteLength(password) <= 72, "Password exceeds bcrypt's 72-byte limit.");
    return { email: email.trim().toLowerCase(), password };
  }

  app.post("/api/auth/register", async (req, res) => {
    const { email, password } = credentials(req.body);
    const details = fields(req.body, "name phone studentId department year", 200);
    for (const key of Object.keys(details)) details[key] = details[key].trim();
    const result = validateSignupForm({ ...details, email, password,
      confirmPassword: req.body.confirmPassword ?? password, terms: (req.body.terms ?? true) === true });
    check(result.valid, result.error);
    const hash = await bcrypt.hash(password, 12);
    const account = { ...stamp(), ...details, email, hash, role: "student", suspended: false };
    store.update(db => {
      check(!db.users.some(u => u.email === email), "This email is already registered.");
      db.users.push(account);
    });
    res.status(201).json(profile(account));
  });

  app.post("/api/auth/login", async (req, res) => {
    const { email, password } = credentials(req.body, adminEmail);
    const account = store.data.users.find(u => u.email === email);
    check(account && await bcrypt.compare(password, account.hash), "Incorrect email or password.", 401);
    const user = store.data.users.find(u => u.id === account.id);
    check(user && !user.suspended, "Account unavailable or suspended.", 403);
    const token = jwt.sign({}, secret, { subject: user.id, expiresIn: "8h" });
    res.json({ token, user: profile(user) });
  });

  app.use("/api", (req, res, next) => {
    const token = /^Bearer (\S+)$/i.exec(req.get("Authorization") || "")?.[1];
    let payload;
    try {
      payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
    } catch {
      return res.status(401).json({ error: "Authentication required." });
    }
    req.db = store.data;
    req.user = req.db.users.find(u => u.id === payload.sub);
    check(req.user, "Authentication required.", 401);
    check(!req.user.suspended, "Account suspended.", 403);
    next();
  });
  app.get("/api/auth/me", (req, res) => res.json(profile(req.user)));
  app.put("/api/auth/me", (req, res) => {
    const editable = "name phone studentId department year";
    check(editable.split(" ").some(key => Object.hasOwn(req.body, key)), "No profile fields supplied.");
    const details = fields({ ...req.user, ...req.body }, editable, 200);
    for (const key of Object.keys(details)) details[key] = details[key].trim();
    check(details.name && isValidPhone(details.phone), "Enter a name and valid phone number.");
    const updated = store.update(db => {
      const account = db.users.find(u => u.id === req.user.id);
      Object.assign(account, details);
      return profile(account);
    });
    res.json(updated);
  });
  itemRoutes(app, store);
  moderationRoutes(app, store);
  app.use((req, res) => res.status(404).json({ error: "Route not found." }));
  app.use((err, req, res, next) => {
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    const message = status === 500 ? "Server error." : "Invalid request body or URL.";
    res.status(status).json({ error: err.exposeMessage ? err.message : message });
  });
  return app;
}
