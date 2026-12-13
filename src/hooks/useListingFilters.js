import { useMemo, useState } from "react";
import { filterItems } from "../utils/filterItems";

export function useListingFilters(items) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [location, setLocation] = useState("");
  const [date, setDate] = useState("");
  const [order, setOrder] = useState("newest");

  const filteredItems = useMemo(() => {
    // filterItems returns a new array. The shared feed stays newest-first.
    const results = filterItems(items, { search, category, location, date });
    if (order === "oldest") results.reverse();
    if (order === "name") results.sort((a, b) => a.itemName.localeCompare(b.itemName));
    return results;
  }, [items, search, category, location, date, order]);

  return {
    filteredItems,
    controls: {
      search, onSearchChange: setSearch,
      category, onCategoryChange: setCategory,
      location, onLocationChange: setLocation,
      date, onDateChange: setDate,
      order, onOrderChange: setOrder,
    },
  };
}
