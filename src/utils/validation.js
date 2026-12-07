import {
  getAllowedCollegeDomains,
  isCollegeDomainConfigured,
  isCollegeEmail,
} from "../firebase/config";

export function validateCollegeEmailInput(email) {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (!cleanEmail || cleanEmail.indexOf("@") === -1 || cleanEmail.indexOf(".") === -1) {
    return { valid: false, error: "Please enter a valid college email address." };
  }

  const allowed = getAllowedCollegeDomains();
  if (allowed.length === 0) {
    return {
      valid: false,
      error:
        "College email domain is not configured yet. Please set VITE_COLLEGE_EMAIL_DOMAIN in your .env file.",
    };
  }

  if (!isCollegeEmail(cleanEmail)) {
    const domainHint = allowed.map((d) => `@${d}`).join(" or ");
    return {
      valid: false,
      error: isCollegeDomainConfigured()
        ? `Only official college email addresses (${domainHint}) are allowed.`
        : `Please use your configured college email domain (${domainHint}). Update VITE_COLLEGE_EMAIL_DOMAIN in .env for your campus.`,
    };
  }

  return { valid: true, error: "" };
}

export function validateReportForm(fields, type = "lost") {
  const itemName = (fields.itemName || "").trim();
  const category = fields.category || "";
  const location = (fields.location || "").trim();
  const description = (fields.description || "").trim();
  const date = fields.date || "";
  const exactBrandModel = (fields.exactBrandModel || "").trim();
  const identifyingMarks = (fields.identifyingMarks || "").trim();
  const contactName = (fields.contactName || "").trim();
  const contactEmail = (fields.contactEmail || "").trim();
  const contactPhone = (fields.contactPhone || "").trim();

  if (!itemName) {
    return {
      valid: false,
      error: "Please enter a generic item name (avoid revealing exact brand/serial publicly).",
      field: "itemName",
    };
  }
  if (!category) {
    return { valid: false, error: "Please select a category.", field: "category" };
  }
  if (!location) {
    return {
      valid: false,
      error:
        type === "found"
          ? "Please enter the approximate campus location where the item was found."
          : "Please enter the approximate campus location where the item was lost.",
      field: "location",
    };
  }
  if (!description) {
    return {
      valid: false,
      error: "Please provide a basic public description of the item.",
      field: "description",
    };
  }
  if (!date) {
    return {
      valid: false,
      error:
        type === "found"
          ? "Please select the date the item was found."
          : "Please select the date the item was lost.",
      field: "date",
    };
  }
  if (!exactBrandModel && !identifyingMarks) {
    return {
      valid: false,
      error:
        "Please provide private verification details (exact brand/model or unique identifying marks) so ownership can be verified safely.",
      field: "identifyingMarks",
    };
  }
  if (!contactName) {
    return { valid: false, error: "Please enter your full name.", field: "contactName" };
  }
  if (!contactEmail || contactEmail.indexOf("@") === -1 || contactEmail.indexOf(".") === -1) {
    return { valid: false, error: "Please enter a valid college email address.", field: "contactEmail" };
  }
  if (!contactPhone || contactPhone.replace(/\D/g, "").length < 7) {
    return {
      valid: false,
      error: "Please enter a valid phone number (at least 7 digits).",
      field: "contactPhone",
    };
  }

  return { valid: true, error: "", field: "" };
}

export function validateClaimForm(fields) {
  const identifyingDetails = (fields.identifyingDetails || "").trim();
  const incidentDate = (fields.incidentDate || "").trim();
  const incidentLocation = (fields.incidentLocation || "").trim();
  const uniqueMarks = (fields.uniqueMarks || "").trim();
  const contactPhone = (fields.contactPhone || "").trim();

  if (!identifyingDetails || identifyingDetails.length < 5) {
    return {
      valid: false,
      error: "Please provide item-specific identifying details (e.g., exact brand, model, color, or serial number).",
      field: "identifyingDetails",
    };
  }
  if (!incidentDate) {
    return {
      valid: false,
      error: "Please enter the approximate date when you lost or last saw the item.",
      field: "incidentDate",
    };
  }
  if (!incidentLocation) {
    return {
      valid: false,
      error: "Please specify the approximate campus location where the item was lost/found.",
      field: "incidentLocation",
    };
  }
  if (!uniqueMarks || uniqueMarks.length < 4) {
    return {
      valid: false,
      error: "Please describe unique identifying marks, stickers, scratches, or contents.",
      field: "uniqueMarks",
    };
  }
  if (!contactPhone || contactPhone.replace(/\D/g, "").length < 7) {
    return {
      valid: false,
      error: "Please provide a valid phone number (shared only if your claim is approved).",
      field: "contactPhone",
    };
  }

  return { valid: true, error: "", field: "" };
}

export function validateLoginForm({ email, password }) {
  const emailCheck = validateCollegeEmailInput(email);
  if (!emailCheck.valid) {
    return { valid: false, error: emailCheck.error, field: "email" };
  }
  if (!password) {
    return { valid: false, error: "Please enter your password.", field: "password" };
  }
  return { valid: true, error: "", field: "" };
}

export function validateSignupForm({
  name,
  email,
  studentId,
  department,
  year,
  phone,
  password,
  confirmPassword,
  terms,
}) {
  if (!(name || "").trim()) {
    return { valid: false, error: "Please enter your full name.", field: "name" };
  }

  const emailCheck = validateCollegeEmailInput(email);
  if (!emailCheck.valid) {
    return { valid: false, error: emailCheck.error, field: "email" };
  }

  if (!(studentId || "").trim()) {
    return {
      valid: false,
      error: "Please enter your College Student ID / Roll Number.",
      field: "studentId",
    };
  }
  if (!(department || "").trim()) {
    return {
      valid: false,
      error: "Please enter your Department / Course.",
      field: "department",
    };
  }
  if (!(year || "").trim()) {
    return {
      valid: false,
      error: "Please select your Academic Year.",
      field: "year",
    };
  }

  const cleanPhone = (phone || "").trim();
  if (!cleanPhone || cleanPhone.replace(/\D/g, "").length < 7) {
    return {
      valid: false,
      error: "Please enter a valid phone number (at least 7 digits).",
      field: "phone",
    };
  }
  if (!password || password.length < 6) {
    return {
      valid: false,
      error: "Password must be at least 6 characters long.",
      field: "password",
    };
  }
  if (password !== confirmPassword) {
    return {
      valid: false,
      error: "Passwords do not match. Please verify.",
      field: "confirmPassword",
    };
  }
  if (!terms) {
    return {
      valid: false,
      error: "Please accept the Campus Portal Terms & Conditions to create an account.",
      field: "terms",
    };
  }
  return { valid: true, error: "", field: "" };
}

export function validateContactForm({ name, email, subject, message }) {
  if (!(name || "").trim()) {
    return { valid: false, error: "Please enter your name.", field: "name" };
  }
  const cleanEmail = (email || "").trim();
  if (!cleanEmail || cleanEmail.indexOf("@") === -1 || cleanEmail.indexOf(".") === -1) {
    return { valid: false, error: "Please enter a valid email address.", field: "email" };
  }
  if (!(subject || "").trim()) {
    return { valid: false, error: "Please enter a subject.", field: "subject" };
  }
  if ((message || "").trim().length < 10) {
    return {
      valid: false,
      error: "Your message should be at least 10 characters long.",
      field: "message",
    };
  }
  return { valid: true, error: "", field: "" };
}
