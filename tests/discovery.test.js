import { filterItems } from "../src/utils/filterItems";
import { findSimilarItems } from "../src/utils/similarItems";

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

test("matching skips self, same type, resolved and malformed candidates", () => {
  const result = findSimilarItems(lost, [null, lost, resolved, found, { ...found, id: lost.id }]);
  expect(result.matches).toHaveLength(1);
  expect(result.matches[0]).toMatchObject({ item: found, matchScore: 100 });
});

test("category alone cannot qualify a result", () => {
  const other = { id: "x", type: "found", category: "wallet", itemName: "XYZ" };
  expect(findSimilarItems(lost, [other]).matches).toEqual([]);
  const nearby = { ...other, location: lost.location, locationCode: lost.locationCode };
  expect(findSimilarItems(lost, [nearby, found]).matches.map(m => m.item.id)).toEqual(["b", "x"]);
});
