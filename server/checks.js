export function check(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status, exposeMessage: true });
}

export function fields(body, keys, max = 5000) {
  return Object.fromEntries(keys.split(" ").map(key => {
    const value = body[key] === undefined ? "" : body[key];
    check(typeof value === "string" && value.length <= max, "Invalid " + key + ".");
    return [key, value];
  }));
}

export function admin(req, res, next) {
  check(req.user.role === "admin", "Admin authorization required.", 403);
  next();
}

export function findItem(db, id) {
  const item = db.items.find(row => row.id === id && !row.archived);
  check(item, "Item not found.", 404);
  return item;
}

export function owner(req, res, next) {
  const item = findItem(req.db, req.claim?.itemId ?? req.params.id);
  check(item.ownerId === req.user.id || req.user.role === "admin", "Owner or admin required.", 403);
  req.itemId = item.id;
  next();
}

export function publicListing({ proof, ...listing }) {
  return listing;
}

export function profile({ hash, ...user }) {
  return { ...user, uid: user.id };
}
