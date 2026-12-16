import { filterItems } from "../src/utils/filterItems";

const lost = { id: "a", type: "lost", itemName: "Wallet", category: "wallet",
  locationCode: "library", location: "Central Library", date: "2025-01-01" };
const found = { ...lost, id: "b", type: "found", status: "Found" };
const resolved = { ...found, id: "c", status: "Resolved" };

test("active search combines case-insensitive text, category, location and date", () => {
  const filters = { search: " WALL ", category: "wallet", location: "library", date: lost.date };
  expect(filterItems([found, resolved], filters)).toEqual([found]);
  for (const field of Object.keys(filters)) {
    expect(filterItems([found], { ...filters, [field]: "unmatched" })).toEqual([]);
  }
  expect(filterItems([resolved], { includeResolved: true })).toEqual([resolved]);
});
