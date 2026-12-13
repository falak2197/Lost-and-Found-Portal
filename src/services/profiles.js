import { supabase } from "./supabase";
import { isCollegeEmail } from "../utils/storage";

const columns = "id,email,name,phone,student_id,department,year,role,suspended,created_at";

function asProfile(row) {
  return { ...row, uid: row.id, studentId: row.student_id, createdAt: row.created_at };
}

export function editableFields(fields) {
  return {
    name: fields.name.trim(),
    phone: fields.phone.trim(),
    department: fields.department.trim(),
    student_id: fields.studentId.trim(),
    year: fields.year.trim(),
  };
}

export async function loadProfile(expectedId) {
  const { data, error } = await supabase.auth.getUser();
  const identity = data?.user;
  if (error || !identity || identity.id !== expectedId || !identity.email_confirmed_at ||
      !isCollegeEmail(identity.email)) {
    throw new Error("Confirm your college email and sign in again.");
  }
  const { data: row, error: dbError } = await supabase.from("profiles")
    .select(columns).eq("id", expectedId).maybeSingle();
  if (dbError) throw new Error("Unable to load your campus profile. Try signing in again.");
  if (!row || row.id !== expectedId || row.email !== identity.email.toLowerCase() ||
      row.suspended !== false || !["student", "admin"].includes(row.role)) {
    throw new Error("Profile unavailable or suspended. Contact campus administration.");
  }
  return { ...asProfile(row), emailVerified: true, profileLoaded: true };
}

export async function saveProfile(id, fields) {
  const { data, error } = await supabase.from("profiles")
    .update(editableFields(fields)).eq("id", id).select(columns).single();
  if (error) throw new Error("Unable to update your profile. Check your details and access.");
  return asProfile(data);
}

export async function listProfiles() {
  const { data, error } = await supabase.from("profiles").select(columns).order("created_at", { ascending: false });
  if (error) throw new Error("Could not load campus accounts.");
  return data.map(asProfile);
}

export async function suspendStudent(id, suspended) {
  const { error } = await supabase.rpc("set_student_suspended", { target_id: id, new_state: suspended });
  if (error) throw new Error("Unable to update this student's access.");
}
