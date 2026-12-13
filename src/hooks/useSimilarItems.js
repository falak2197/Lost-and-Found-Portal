import { useMemo, useState } from "react";
import { useItems } from "../context/ItemContext";
import { findSimilarItems } from "../utils/similarItems";

// Keep the submitted criteria while the form resets. Recompute on feed refresh.
export function useSimilarItems() {
  const { allItems, loadingItems, itemsError } = useItems();
  const [source, search] = useState(null);
  const similarResult = useMemo(() => ({
    ...findSimilarItems(source, allItems),
    hasSearched: Boolean(source && !itemsError),
  }), [source, allItems, itemsError]);
  return { search, similarResult, searchingSimilar: Boolean(source && loadingItems), itemsError };
}
