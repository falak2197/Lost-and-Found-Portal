import { validateContactForm } from "../src/utils/validation.js";
import { admin, check, fields, findItem, profile, publicListing } from "./checks.js";
import { stamp, log, notify } from "./store.js";

export function moderationRoutes(app, store) {
  app.post("/api/reports", (req, res) => {
    const { itemId, reason } = fields(req.body, "itemId reason");
    check(itemId && reason.trim().length >= 5, "Please identify the listing and explain your concern.");
    const item = findItem(req.db, itemId);
    const report = { ...stamp(), itemId, itemName: item.itemName, reportedUserId: item.ownerId,
      reportedBy: req.user.id, reporterEmail: req.user.email, reason: reason.trim(), status: "Open" };
    store.update(db => {
      notify(db, "admin", "Review needed: " + item.itemName);
      db.reports.unshift(report);
    });
    res.status(201).json(report);
  });

  app.post("/api/messages", (req, res) => {
    const values = fields(req.body, "name email subject message");
    const result = validateContactForm(values);
    check(result.valid, result.error);
    const entry = { ...stamp(), ...values, senderId: req.user.id, read: false, resolved: false,
      archived: false, priority: "Normal", replies: [], notes: "" };
    store.update(db => {
      db.messages.unshift(entry);
      notify(db, "admin", "New message: " + entry.subject);
    });
    res.status(201).json(entry);
  });

  app.use("/api/admin", admin);
  app.get("/api/admin/overview", (req, res) => {
    const { users, items, reports, messages, claims, logs, announcements } = req.db;
    res.json({ students: users.map(profile), items: items.map(publicListing),
      moderationReports: reports, contactMessages: messages, claims, logs, announcements });
  });

  app.patch("/api/admin/users/:id/suspend", (req, res) => {
    const { suspended } = req.body;
    check(typeof suspended === "boolean", "Invalid account status.");
    res.json(store.update(db => {
      const student = db.users.find(u => u.id === req.params.id && u.role === "student");
      check(student, "Student not found.", 404);
      student.suspended = suspended;
      const action = suspended ? "Suspended" : "Reactivated";
      log(db, req.user, "Account " + action, student.id, action + " student account");
      return profile(student);
    }));
  });

  app.patch("/api/admin/reports/:id", (req, res) => {
    const { status, flagged } = req.body;
    check(["Reviewed", "Dismissed"].includes(status) &&
      (flagged == null || typeof flagged === "boolean"), "Invalid decision.");
    res.json(store.update(db => {
      const report = db.reports.find(r => r.id === req.params.id);
      check(report, "Moderation report not found.", 404);
      const item = db.items.find(i => i.id === report.itemId);
      if (item && flagged != null) {
        item.flagged = flagged;
        notify(db, item.ownerId, (flagged ? "Flagged for review: " : "Flag cleared: ") + item.itemName);
      }
      log(db, req.user, "Moderation", report.id, status + " - " + report.itemName);
      report.status = status;
      report.reviewedBy = req.user.id;
      return report;
    }));
  });
}
