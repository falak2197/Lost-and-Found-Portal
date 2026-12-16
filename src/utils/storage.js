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
