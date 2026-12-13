import { supabase } from "./supabase";
import { request, readAll, camelCaseRow } from "./api";

const proofs = () => supabase.storage.from("item-proofs");
const path = id => id + "/proof.jpg";
const byId = id => ({ id: "eq." + id });

export async function listItems(signal) {
  const rows = await readAll("items", signal);
  return rows.map(camelCaseRow);
}

function listing(fields) {
  return {
    item_name: fields.itemName.trim(), category: fields.category,
    location: fields.location.trim(), location_code: fields.locationCode || null,
    date: fields.date, time: fields.time || null, description: fields.description.trim(),
  };
}

async function hasPhoto(id) {
  const { data, error } = await proofs().list(id, { search: "proof.jpg" });
  if (error) throw new Error("Cannot check private photo. Please retry.");
  return data.some(file => file.name === "proof.jpg");
}

export async function deleteReport(id) {
  const withPhoto = await hasPhoto(id);
  if (withPhoto) {
    const { error } = await proofs().remove([path(id)]);
    if (error) throw new Error("Photo deletion failed. The report was kept.");
  }
  try {
    await request("items", { method: "DELETE", query: byId(id), returning: true });
  } catch (error) {
    if (withPhoto) throw new Error("Photo removed. Refresh to check whether report deletion completed.");
    throw error;
  }
}

export async function createReport(type, fields) {
  const row = await request("items", {
    method: "POST", returning: true,
    body: { ...listing(fields), type, status: type === "lost" ? "Lost" : "Found" },
  });
  try {
    await request("item_private_details", { method: "POST", body: {
      item_id: row.id, exact_brand_model: fields.exactBrandModel, serial_number: fields.serialNumber,
      identifying_marks: fields.identifyingMarks, private_description: fields.privateDescription,
      contact_name: fields.contactName.trim(), contact_email: fields.contactEmail.trim(),
      contact_phone: fields.contactPhone.trim(),
    } });
    if (fields.imageData) {
      const image = await (await fetch(fields.imageData)).blob();
      const { error } = await proofs().upload(path(row.id), image, { contentType: "image/jpeg" });
      if (error) throw new Error("Unable to upload the proof photo.");
    }
    return camelCaseRow(row);
  } catch (error) {
    // Separate REST requests cannot commit atomically. Remove incomplete reports.
    try {
      if (fields.imageData) await deleteReport(row.id);
      else await request("items", { method: "DELETE", query: byId(row.id), returning: true });
    } catch {
      throw new Error("Report may be incomplete. Check My Profile before submitting again.");
    }
    throw error;
  }
}

export async function privateDetails(id) {
  const [row] = await request("item_private_details", { query: { item_id: "eq." + id } });
  if (!row) return null;
  const details = camelCaseRow(row);
  if (await hasPhoto(id)) {
    const { data, error } = await proofs().createSignedUrl(path(id), 60);
    if (error) throw new Error("Unable to open the private photo.");
    details.privateImageUrl = data.signedUrl;
  }
  return details;
}

async function patch(id, body) {
  const row = await request("items", { method: "PATCH", query: byId(id), body, returning: true });
  return camelCaseRow(row);
}

export const editReport = (id, fields) => patch(id, listing(fields));
export const resolveReport = id => patch(id, { status: "Resolved" });
export const flagReport = (id, flagged) => patch(id, { flagged });
