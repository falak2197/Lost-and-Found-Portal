export const types = ["General", "Important", "Lost & Found Notice", "Maintenance"];
export const priorities = ["Low", "Normal", "High"];

export function validDate(day) {
  return typeof day === "string" && /^\d{4}-\d\d-\d\d$/.test(day) &&
    Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10) === day;
}

export function validNotice(a) {
  return types.includes(a.type) && typeof a.published === "boolean" &&
    typeof a.title === "string" && a.title.trim() && a.title.length <= 120 &&
    typeof a.description === "string" && a.description.trim() && a.description.length <= 2000 &&
    validDate(a.start) && (a.end === "" || (validDate(a.end) && a.end >= a.start));
}

// Keep the disabled UI imports valid until corresponding REST endpoints exist.
export function unsupportedAction() {
  throw new Error("This operation is unavailable on the server.");
}

export {
  unsupportedAction as readUpdates,
  unsupportedAction as acknowledge,
  unsupportedAction as archiveItem,
  unsupportedAction as manageMessages,
  unsupportedAction as saveNotice,
  unsupportedAction as removeNotice,
};
