import { validateListing, validateReportForm } from "../src/utils/validation.js";
import { check, fields, findItem, owner, publicListing } from "./checks.js";
import { stamp, log, notify } from "./store.js";

function listing(body, type) {
  const values = fields(body, "itemName category location locationCode date time description");
  for (const key of ["itemName", "location", "description", "category"]) values[key] = values[key].trim();
  const result = validateListing(values, type);
  check(result.valid, result.error);
  return values;
}

function resolve(db, item, user) {
  check(item.status !== "Resolved", "Already resolved.");
  item.status = "Resolved";
  item.resolvedBy = user.id;
  item.resolvedAt = new Date().toISOString();
  log(db, user, "Report resolved", item.id, item.itemName);
  notify(db, item.ownerId, "Resolved: " + item.itemName);
  for (const claim of db.claims) {
    if (claim.itemId === item.id && claim.status === "Pending") {
      claim.status = "Closed";
      notify(db, claim.claimantId, "Claim closed after recovery: " + item.itemName);
    }
  }
  return publicListing(item);
}

export function itemRoutes(app, store) {
  const path = "/api/items/:id";
  app.get("/api/items", (req, res) => {
    res.json(req.db.items.filter(item => !item.archived).map(publicListing));
  });
  app.get(path, (req, res) => res.json(publicListing(findItem(req.db, req.params.id))));
  app.get(path + "/proof", owner, (req, res) => res.json(findItem(req.db, req.itemId).proof));

  app.post("/api/items", (req, res) => {
    const { type } = req.body;
    check(["lost", "found"].includes(type), "Invalid report type.");
    const values = listing(req.body, type);
    const proof = fields(req.body, "exactBrandModel serialNumber identifyingMarks privateDescription contactName contactEmail contactPhone");
    const result = validateReportForm({ ...values, ...proof }, type);
    check(result.valid, result.error);
    const image = req.body.imageData ?? "";
    check(typeof image === "string" && (!image || /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image)), "Invalid photo.");
    proof.privateImageUrl = image;
    const item = { ...values, ...stamp(), ownerId: req.user.id, type,
      status: type === "found" ? "Found" : "Lost", flagged: false, proof };
    store.update(db => {
      db.items.unshift(item);
      notify(db, "admin", "New " + type + " report: " + item.itemName);
    });
    res.status(201).json(publicListing(item));
  });

  app.put(path, owner, (req, res) => {
    res.json(store.update(db => {
      const item = findItem(db, req.itemId);
      Object.assign(item, listing(req.body, item.type), { updatedAt: new Date().toISOString() });
      log(db, req.user, "Report edited", item.id, item.itemName);
      if (req.user.id !== item.ownerId) notify(db, item.ownerId, "Report updated: " + item.itemName);
      return publicListing(item);
    }));
  });
  app.post(path + "/resolve", owner, (req, res) => {
    res.json(store.update(db => resolve(db, findItem(db, req.itemId), req.user)));
  });
  app.delete(path, owner, (req, res) => {
    store.update(db => {
      const item = findItem(db, req.itemId);
      log(db, req.user, "Report deleted", item.id, item.itemName);
      notify(db, item.ownerId, "Report removed: " + item.itemName);
      for (const claim of db.claims) {
        if (claim.itemId === item.id) notify(db, claim.claimantId, "Claim removed with report: " + item.itemName);
      }
      db.items = db.items.filter(row => row.id !== item.id);
      db.claims = db.claims.filter(row => row.itemId !== item.id);
      for (const report of db.reports) if (report.itemId === item.id) report.itemId = null;
    });
    res.sendStatus(204);
  });

  app.get("/api/claims", (req, res) => {
    const { user, db } = req;
    const owned = new Set(db.items.filter(i => i.ownerId === user.id).map(i => i.id));
    res.json(db.claims.filter(c => user.role === "admin" || c.claimantId === user.id || owned.has(c.itemId)));
  });

  app.post(path + "/claims", (req, res) => {
    const { user, db } = req;
    const item = findItem(db, req.params.id);
    check(item.ownerId !== user.id && item.status === "Found", "This report cannot be claimed.");
    const { reason } = fields(req.body, "reason", 500);
    check(reason.trim().length >= 5, "Describe an identifying detail.");
    check(!db.claims.some(c => c.itemId === item.id && c.claimantId === user.id), "You already submitted a claim.");
    const claim = { ...stamp(), itemId: item.id, itemName: item.itemName, claimantId: user.id,
      claimantName: user.name, reason: reason.trim(), status: "Pending" };
    store.update(records => {
      notify(records, "admin", "New claim: " + item.itemName);
      notify(records, item.ownerId, "New ownership claim: " + item.itemName);
      records.claims.unshift(claim);
    });
    res.status(201).json(claim);
  });

  function loadClaim(req, res, next) {
    req.claim = req.db.claims.find(c => c.id === req.params.id);
    check(req.claim, "Claim unavailable.", 404);
    next();
  }

  app.patch("/api/claims/:id", loadClaim, owner, (req, res) => {
    const { accept, note = "" } = req.body;
    check(typeof accept === "boolean" && typeof note === "string" && note.length <= 500, "Invalid review.");
    res.json(store.update(db => {
      const claim = db.claims.find(c => c.id === req.claim.id);
      const item = findItem(db, claim.itemId);
      check(claim.status === "Pending", "Claim unavailable.");
      check(item.status === "Found" && !db.claims.some(c => c.itemId === item.id && c.status === "Accepted"),
        "This item already has a decision.");
      check(claim.claimantId !== req.user.id, "You cannot review your own claim.", 403);
      claim.status = accept ? "Accepted" : "Rejected";
      claim.reviewedBy = req.user.id;
      claim.reviewedAt = new Date().toISOString();
      claim.note = note.trim();
      const action = accept ? "Claim approved" : "Claim rejected";
      log(db, req.user, action, claim.id, item.itemName);
      notify(db, claim.claimantId, [action, item.itemName, claim.note].filter(Boolean).join(" - "));
      if (accept) resolve(db, item, req.user);
      return claim;
    }));
  });
}
