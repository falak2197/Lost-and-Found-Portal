import dotenv from "dotenv";
import { createApp } from "./app.js";
import { demoEmail, demoPassword, seedAdmin } from "./seedAdmin.js";

dotenv.config({ path: new URL("./.env", import.meta.url) });
const port = Number(process.env.PORT || 3000);
const file = new URL("./data/records.json", import.meta.url);
const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() || demoEmail;
const adminPassword = process.env.ADMIN_PASSWORD || demoPassword;
if (process.env.NODE_ENV === "production" && adminPassword === demoPassword) {
  throw new Error("Set a private ADMIN_PASSWORD before production startup.");
}
await seedAdmin(file, adminEmail, adminPassword);
createApp({
  secret: process.env.JWT_SECRET,
  origin: process.env.CLIENT_ORIGIN,
  file, adminEmail,
}).listen(port, () => console.log("Campus API listening on port", port));
