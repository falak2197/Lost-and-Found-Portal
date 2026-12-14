import { mockSession } from "./mockSession";
import { keys } from "../src/utils/storage";
import { createReport, listItems, editReport, deleteReport, resolveReport, privateDetails,
  submitClaim, listClaims, reviewClaim } from "../src/services/items";
import { adminOverview, reportListing, review, sendMessage } from "../src/services/moderation";
import { logout } from "../src/services/profiles";

const fields = { itemName: "Watch", category: "jewellery", location: "Library", date: "2025-02-01",
  description: "Gold", identifyingMarks: "chip", contactName: "Student", imageData: "data:image/jpeg;base64,AA==",
  contactEmail: "student@gmail.com", contactPhone: "123456789" };
beforeEach(() => mockSession("owner"));

test.each(["lost", "found"])("%s CRUD keeps private proof out of public results", async type => {
  const { id } = await createReport(type, fields);
  expect((await listItems())[0]).not.toHaveProperty("proof");
  expect(JSON.stringify(await listItems())).not.toContain(fields.contactEmail);
  await editReport(id, { ...fields, itemName: "Ring", ownerId: "other", status: "Resolved" });
  expect((await listItems())[0]).toMatchObject({ itemName: "Ring", ownerId: "owner" });
  expect(await privateDetails(id)).toMatchObject({ privateImageUrl: fields.imageData });
  await resolveReport(id);
  expect((await listItems())[0].status).toBe("Resolved");
  await deleteReport(id);
  expect(await listItems()).toEqual([]);
  await expect(privateDetails(id)).rejects.toThrow(/not found/);
});

test("unrelated peer cannot read proof or change a listing", async () => {
  const { id } = await createReport("found", fields);
  mockSession("peer");
  for (const action of [editReport, deleteReport, resolveReport, privateDetails]) {
    await expect(action(id, fields)).rejects.toThrow(/Unauthorized/);
  }
  logout();
  await expect(listItems()).rejects.toThrow(/Authentication/);
});

test("claim review closes competing claims and resolves the item", async () => {
  const { id } = await createReport("found", fields);
  expect(() => submitClaim(id, "a mark")).toThrow();
  mockSession("peer");
  submitClaim(id, "a scratch");
  const claim = listClaims()[0];
  expect(() => submitClaim(id, "again")).toThrow(/already/);
  expect(() => reviewClaim(claim.id, true)).toThrow(/Unauthorized/);
  mockSession("second");
  expect(listClaims()).toHaveLength(0);
  submitClaim(id, "another mark");
  mockSession("owner");
  reviewClaim(claim.id, true);
  expect(listClaims().map(c => c.status)).toEqual(["Closed", "Accepted"]);
  expect((await listItems())[0].status).toBe("Resolved");
  await deleteReport(id);
  expect(listClaims()).toHaveLength(0);
});

test("rejection preserves active report and claimant history", async () => {
  const { id } = await createReport("found", fields);
  mockSession("peer");
  submitClaim(id, "a scratch");
  mockSession("admin", { role: "admin" });
  reviewClaim(listClaims()[0].id, false);
  mockSession("peer");
  expect(listClaims()[0].status).toBe("Rejected");
  expect((await listItems())[0].status).toBe("Found");
});

test("contact messages, flags and staff decisions persist", async () => {
  const { id } = await createReport("lost", fields);
  mockSession("peer");
  await sendMessage({ name: "Peer", email: fields.contactEmail, subject: "Report", message: "Please help me." });
  await reportListing({ itemId: id, reason: "Duplicate listing" });
  await expect(adminOverview()).rejects.toThrow(/Admin/);
  mockSession("staff", { role: "admin" });
  const data = await adminOverview();
  expect(data.contactMessages[0].senderId).toBe("peer");
  await review(data.moderationReports[0].id, "Reviewed", true);
  expect((await listItems())[0].flagged).toBe(true);
  expect((await adminOverview()).moderationReports[0].status).toBe("Reviewed");
});

test("quota failure preserves the last successful snapshot including the image", async () => {
  const { id } = await createReport("lost", fields);
  const before = localStorage.getItem(keys.records);
  jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Quota", "QuotaExceededError");
  });
  await expect(createReport("found", fields)).rejects.toThrow(/storage is full/i);
  await expect(deleteReport(id)).rejects.toThrow(/storage is full/i);
  expect(localStorage.getItem(keys.records)).toBe(before);
});

test.each(["invalid", "null", "{}", "[]"])("malformed local records are preserved: %s", async raw => {
  localStorage.setItem(keys.records, raw);
  await expect(createReport("lost", fields)).rejects.toThrow(/preserved/);
  expect(localStorage.getItem(keys.records)).toBe(raw);
});

test("rejects invalid reports before saving", async () => {
  await expect(createReport("found", { ...fields, date: "2100-10-10" })).rejects.toThrow(/date/);
  expect(await listItems()).toHaveLength(0);
});
