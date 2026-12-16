// ============================================================
// storage.js — Campus configuration
// & Shared Formatting Helpers
// ============================================================

// Cards never display the uploaded proof photo.
function placeholder(label, background, color) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="250">' +
    '<rect width="100%" height="100%" fill="' + background + '"/>' +
    '<text x="200" y="135" font-family="sans-serif" font-size="30" text-anchor="middle" fill="' +
    color + '">' + label + '</text></svg>';
  return "data:image/svg+xml," + encodeURIComponent(svg);
}

export const DEFAULT_LOST_PLACEHOLDER = placeholder("Lost Item", "#e8f0fe", "#2563eb");
export const DEFAULT_FOUND_PLACEHOLDER = placeholder("Found Item", "#e8f4f0", "#16a34a");


export const CATEGORY_OPTIONS = [
  { value: "electronics", label: "Electronics" },
  { value: "documents", label: "ID Cards & Documents" },
  { value: "wallet", label: "Wallet / Purse" },
  { value: "keys", label: "Keys" },
  { value: "bags", label: "Bags & Backpacks" },
  { value: "clothing", label: "Clothing & Accessories" },
  { value: "jewellery", label: "Watches & Jewellery" },
  { value: "books", label: "Books & Stationery" },
  { value: "bottle", label: "Bottle" },
  { value: "other", label: "Other" },
];

export const CAMPUS_LOCATION_OPTIONS = [
  { value: "library", label: "Central Library" },
  { value: "lecture-hall", label: "Academic / Lecture Block" },
  { value: "lab", label: "Computer / Science Lab" },
  { value: "cafeteria", label: "Canteen / Cafeteria" },
  { value: "hostel", label: "Hostel Area" },
  { value: "auditorium", label: "Auditorium / Seminar Hall" },
  { value: "sports", label: "Sports Ground / Gym" },
  { value: "admin-block", label: "Admin Block" },
  { value: "parking", label: "Campus Parking / Gate" },
  { value: "other", label: "Other Campus Area" },
];

export const LOST_LOCATION_OPTIONS = CAMPUS_LOCATION_OPTIONS;
export const FOUND_LOCATION_OPTIONS = CAMPUS_LOCATION_OPTIONS;

export const PORTAL_NAME = "Campus Lost & Found";

// New namespace keeps all earlier records untouched.
export const keys = {
  users: "lostfound.v1.users",
  session: "lostfound.v1.session",
  records: "lostfound.v1.records",
};

export function readLocal(key, fallback) {
  let raw;
  try {
    raw = localStorage.getItem(key);
  } catch {
    throw new Error("Browser storage is unavailable. Enable site storage and retry.");
  }
  if (raw === null) return fallback;
  try {
    const data = JSON.parse(raw);
    if (key === keys.users && Array.isArray(data) && data.every(u =>
      typeof u?.id === "string" && typeof u.email === "string" &&
      typeof u.name === "string" && ["student", "admin"].includes(u.role) &&
      typeof u.suspended === "boolean" && typeof u.hash === "string" &&
      typeof u.salt === "string")) return data;
    if (key === keys.records && ["items", "claims", "reports", "messages"].every(name =>
      Array.isArray(data?.[name]) && data[name].every(row => typeof row?.id === "string")) &&
      data.items.every(row => typeof row.itemName === "string" && typeof row.ownerId === "string" &&
        ["lost", "found"].includes(row.type))) return data;
  } catch {
    // Do not replace corrupt data with an empty collection.
  }
  throw new Error("Unable to read saved records. Existing data was preserved. Check this browser's site storage.");
}

export function writeLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    if (error.name === "QuotaExceededError" || error.code === 22) {
      throw new Error("Browser storage is full. Try a smaller photo or free up space and retry.");
    }
    throw new Error("Unable to save in this browser. Check site storage permissions.");
  }
}

export function readRecords() {
  const data = readLocal(keys.records, { items: [], claims: [], reports: [], messages: [] });
  for (const name of ["announcements", "notifications", "logs"]) {
    if (data[name] === undefined) data[name] = [];
    if (!Array.isArray(data[name]) || data[name].some(row => typeof row?.id !== "string")) {
      throw new Error("Unreadable records. Existing data was preserved.");
    }
  }
  return data;
}

// A single write keeps reports, proof and related state together on quota failure.
export function updateRecords(change) {
  const records = readRecords();
  const result = change(records);
  writeLocal(keys.records, records);
  window.dispatchEvent(new Event("lostfound:records"));
  return result;
}

export function formatDate(dateStr) {
  if (!dateStr) return "Unknown Date";
  const parts = String(dateStr).split("-");
  if (parts.length < 3) return dateStr;
  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const mIdx = parseInt(parts[1], 10) - 1;
  const monthName = monthNames[mIdx] || parts[1];
  return `${parts[2]} ${monthName} ${parts[0]}`;
}

export function formatDateTime(isoOrTimestamp) {
  if (!isoOrTimestamp) return "N/A";
  let dateObj;
  if (typeof isoOrTimestamp?.toDate === "function") {
    dateObj = isoOrTimestamp.toDate();
  } else {
    dateObj = new Date(isoOrTimestamp);
  }
  if (Number.isNaN(dateObj.getTime())) return String(isoOrTimestamp);
  return dateObj.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getCategoryLabel(cat) {
  const found = CATEGORY_OPTIONS.find((opt) => opt.value === cat);
  return found ? found.label : "Other";
}

export function getLocationLabel(locValue) {
  const found = CAMPUS_LOCATION_OPTIONS.find((opt) => opt.value === locValue);
  return found ? found.label : locValue || "Campus";
}

export function getStatusBadgeClass(status) {
  switch (status) {
    case "Found":
      return "found-badge";
    case "Resolved":
      return "resolved-badge";
    default:
      return "";
  }
}
