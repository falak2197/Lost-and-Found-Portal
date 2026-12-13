import { campusDate, isValidEmail } from "./campus.js";

import {
  getAllowedCollegeDomains,
  isCollegeEmail,
} from "./storage.js";

export function isValidPhone(phone) {
  const value = String(phone || "").trim();
  return /^\+?[\d ()-]+$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g, ""));
}

export function validateCollegeEmailInput(email) {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    return { valid: false, error: "Please enter a valid college email address." };
  }

  const allowed = getAllowedCollegeDomains();
  if (allowed.length === 0) {
    return {
      valid: false,
      error: "No allowed college email domains are configured.",
    };
  }

  if (!isCollegeEmail(cleanEmail)) {
    const domainHint = allowed.map((d) => `@${d}`).join(" or ");
    return {
      valid: false,
      error: `Only official college email addresses (${domainHint}) are allowed.`,
    };
  }

  return { valid: true, error: "" };
}

export function validateListing(fields, type = "lost") {
  const itemName = (fields.itemName || "").trim();
  const category = fields.category || "";
  const location = (fields.location || "").trim();
  const description = (fields.description || "").trim();
  const date = fields.date || "";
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
  const parsed = new Date(date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== date || date > campusDate()) {
    return { valid: false, error: "Choose a valid date no later than today.", field: "date" };
  }
  return { valid: true };
}

export function validateReportForm(fields, type = "lost") {
  const listing = validateListing(fields, type);
  if (!listing.valid) return listing;
  const exactBrandModel = (fields.exactBrandModel || "").trim();
  const identifyingMarks = (fields.identifyingMarks || "").trim();
  const contactName = (fields.contactName || "").trim();
  const contactEmail = (fields.contactEmail || "").trim();
  const contactPhone = (fields.contactPhone || "").trim();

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
  if (!isCollegeEmail(contactEmail)) {
    return { valid: false, error: "Please enter a valid college email address.", field: "contactEmail" };
  }
  if (!isValidPhone(contactPhone)) {
    return {
      valid: false,
      error: "Please enter a valid phone number (7-15 digits).",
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
  if (!isValidPhone(cleanPhone)) {
    return {
      valid: false,
      error: "Please enter a valid phone number (7-15 digits).",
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
  if (!isValidEmail(cleanEmail)) {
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
