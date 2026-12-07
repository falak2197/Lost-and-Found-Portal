/**
 * Filters public lost or found items by search text, category, location, date, and status.
 * By default, resolved items are excluded from active public listings.
 */
export function filterItems(
  items,
  { search = "", category = "", location = "", date = "", status = "", includeResolved = false }
) {
  const searchVal = search.trim().toLowerCase();
  const catVal = category.toLowerCase();
  const locVal = location.toLowerCase();
  const statusVal = status.toLowerCase();

  return items.filter((item) => {
    if (!includeResolved && item.status === "Resolved") {
      return false;
    }

    if (statusVal && (item.status || "").toLowerCase() !== statusVal) {
      return false;
    }

    if (searchVal) {
      const nameMatch = (item.itemName || "").toLowerCase().includes(searchVal);
      const descMatch = (item.description || "").toLowerCase().includes(searchVal);
      const locMatch = (item.location || "").toLowerCase().includes(searchVal);
      const catMatch = (item.category || "").toLowerCase().includes(searchVal);
      if (!nameMatch && !descMatch && !locMatch && !catMatch) {
        return false;
      }
    }

    if (catVal && (item.category || "").toLowerCase() !== catVal) {
      return false;
    }

    if (locVal) {
      const itemLoc = (item.location || "").toLowerCase();
      const itemLocCode = (item.locationCode || "").toLowerCase();
      if (itemLocCode !== locVal && !itemLoc.includes(locVal.replace("-", " "))) {
        return false;
      }
    }

    if (date && item.date !== date) {
      return false;
    }

    return true;
  });
}
