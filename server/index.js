import "dotenv/config";
import { createApp } from "./app.js";

const port = Number(process.env.PORT || 3000);
createApp({
  secret: process.env.JWT_SECRET,
  origin: process.env.CLIENT_ORIGIN,
  file: new URL("./data/records.json", import.meta.url),
}).listen(port, () => console.log("Campus API listening on port", port));
