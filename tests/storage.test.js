import { supabase } from "../src/services/supabase";
import { listItems, createReport, privateDetails, editReport, deleteReport, resolveReport } from "../src/services/items";
import { review, reportListing, sendMessage } from "../src/services/moderation";

const row = { id: "one", owner_id: "student", item_name: "Watch", type: "lost" };
const fields = {
  itemName: "Watch", category: "jewellery", location: "Library", date: "2025-02-01",
  description: "Gold", identifyingMarks: "chip", contactName: "Student",
  contactEmail: "student@chitkara.edu.in", contactPhone: "123456789",
};
const bucket = { list: jest.fn(), remove: jest.fn(), upload: jest.fn(), createSignedUrl: jest.fn() };
const response = (rows, status = 200) => ({ ok: status < 400, status, json: async () => rows });
const payload = i => JSON.parse(fetch.mock.calls[i][1].body);
const originalFetch = global.fetch;

beforeEach(() => {
  supabase.auth.getSession.mockResolvedValue({ data: { session: { access_token: "mock" } } });
  supabase.storage.from.mockReturnValue(bucket);
  bucket.list.mockResolvedValue({ data: [{ name: "proof.jpg" }] });
  global.fetch = jest.fn();
});
afterEach(() => { global.fetch = originalFetch; });

test("GET pages include older reports and use the active session", async () => {
  fetch.mockResolvedValueOnce(response(Array(200).fill(row))).mockResolvedValueOnce(response([row]));
  const rows = await listItems();
  expect(rows).toHaveLength(201);
  expect(rows[0]).toMatchObject({ ownerId: "student", itemName: "Watch" });
  const [url, options] = fetch.mock.calls[1];
  expect(url.pathname).toBe("/rest/v1/items");
  expect(url.searchParams.get("offset")).toBe("200");
  expect(options.headers.Authorization).toBe("Bearer mock");
  expect(options.method).toBe("GET");
});

test("POST separates public fields, proof and private photo", async () => {
  fetch.mockResolvedValueOnce(response([row])).mockResolvedValueOnce(response(null, 201))
    .mockResolvedValueOnce({ blob: async () => new Blob() });
  bucket.upload.mockResolvedValue({ error: null });
  await createReport("lost", { ...fields, imageData: "data:image/jpeg;base64,AA==" });
  expect(payload(0)).toEqual({ item_name: "Watch", category: "jewellery", location: "Library",
    date: fields.date, description: "Gold", location_code: null, time: null, type: "lost", status: "Lost" });
  expect(fetch.mock.calls[1][0].pathname).toBe("/rest/v1/item_private_details");
  expect(payload(1)).toMatchObject({ item_id: "one", identifying_marks: "chip" });
  expect(supabase.storage.from).toHaveBeenCalledWith("item-proofs");
  expect(bucket.upload).toHaveBeenCalledWith("one/proof.jpg", expect.any(Blob), { contentType: "image/jpeg" });
});

test("private write failure compensates with DELETE", async () => {
  fetch.mockResolvedValueOnce(response([row])).mockResolvedValueOnce(response(null, 403))
    .mockResolvedValueOnce(response([row]));
  await expect(createReport("lost", fields)).rejects.toThrow(/Access denied/);
  expect(fetch.mock.calls.map(call => call[1].method)).toEqual(["POST", "POST", "DELETE"]);
});

test("failed photo upload removes incomplete listing", async () => {
  fetch.mockResolvedValueOnce(response([row])).mockResolvedValueOnce(response(null, 201))
    .mockResolvedValueOnce({ blob: async () => new Blob() }).mockResolvedValueOnce(response([row]));
  bucket.list.mockResolvedValue({ data: [] });
  bucket.upload.mockResolvedValue({ error: new Error("upload") });
  await expect(createReport("lost", { ...fields, imageData: "data:image/jpeg;base64,AA==" })).rejects.toThrow(/upload/);
  expect(fetch.mock.calls[3][1].method).toBe("DELETE");
});

test("PATCH changes public fields and resolves without spoofing the owner", async () => {
  fetch.mockResolvedValue(response([row]));
  await editReport(row.id, { ...fields, ownerId: "other", status: "Resolved" });
  expect(fetch.mock.calls[0][1].method).toBe("PATCH");
  expect(payload(0)).not.toHaveProperty("owner_id");
  expect(payload(0)).not.toHaveProperty("contact_email");
  expect(payload(0)).not.toHaveProperty("status");
  await resolveReport(row.id);
  expect(payload(1)).toEqual({ status: "Resolved" });
  expect(fetch.mock.calls[1][0].searchParams.get("id")).toBe("eq.one");
});

test("zero matching rows are not successful edits", async () => {
  fetch.mockResolvedValue(response([]));
  await expect(editReport("missing", fields)).rejects.toThrow(/not found/);
});

test("proof is short-lived and removed before the listing", async () => {
  fetch.mockResolvedValueOnce(response([{ contact_name: "Student" }])).mockResolvedValueOnce(response([row]));
  bucket.createSignedUrl.mockResolvedValue({ data: { signedUrl: "temporary" } });
  bucket.remove.mockResolvedValue({ error: null });
  expect(await privateDetails("one")).toMatchObject({ contactName: "Student", privateImageUrl: "temporary" });
  expect(bucket.createSignedUrl).toHaveBeenCalledWith("one/proof.jpg", 60);
  await deleteReport("one");
  expect(bucket.remove.mock.invocationCallOrder[0]).toBeLessThan(fetch.mock.invocationCallOrder[1]);
  expect(fetch.mock.calls[1][1].method).toBe("DELETE");
});

test("failed proof removal retains the report", async () => {
  bucket.remove.mockResolvedValue({ error: new Error("failed") });
  await expect(deleteReport("one")).rejects.toThrow(/kept/);
  expect(fetch).not.toHaveBeenCalled();
});

test("session required even if obsolete local reports exist", async () => {
  localStorage.setItem("lf_portal_items", JSON.stringify([row]));
  supabase.auth.getSession.mockResolvedValue({ data: { session: null } });
  await expect(listItems()).rejects.toThrow(/sign in/);
  expect(fetch).not.toHaveBeenCalled();
});

test("moderation and inbox use protected endpoints and omit caller-supplied roles", async () => {
  fetch.mockResolvedValue(response([row]));
  await reportListing({ itemId: "one", reportedUserId: "student", reason: "Review this" });
  await review("r1", "Reviewed", "staff", "one", true);
  await sendMessage({ name: "Student", email: fields.contactEmail, subject: "Item", message: "Please help", sender_id: "fake" });
  expect(payload(0)).toEqual({ item_id: "one", reported_user_id: "student", reason: "Review this" });
  expect(payload(1)).toEqual({ flagged: true });
  expect(payload(2)).toEqual({ status: "Reviewed", reviewed_by: "staff" });
  expect(payload(3)).not.toHaveProperty("sender_id");
});
