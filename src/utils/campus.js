export const EXTRAS_ENABLED = false;

export function campusDate(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(now);
}

export function inRange(timestamp, from, to) {
  if (!from && !to) return true;
  if (!timestamp || !Number.isFinite(Date.parse(timestamp))) return false;
  const day = campusDate(new Date(timestamp));
  return (!from || day >= from) && (!to || day <= to);
}

export function isValidEmail(email) {
  return typeof email === "string" && !email.includes("..") &&
    /^[a-z0-9_!#$%&'*+/=?^`{|}~-]+(?:\.[a-z0-9_!#$%&'*+/=?^`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(email);
}
