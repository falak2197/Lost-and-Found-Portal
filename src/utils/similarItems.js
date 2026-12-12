import { getStoredItems } from "./storage.js";

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "of",
  "in",
  "on",
  "at",
  "my",
  "for",
  "and",
  "or",
  "with",
]);

const WEIGHTS = {
  NAME: 50,
  CATEGORY: 25,
  LOCATION: 15,
  DATE: 10,
};

/**
 * Normalizes text to lowercase, strips punctuation, and collapses extra whitespace.
 */
export function normalizeItemText(text) {
  if (typeof text !== "string") return "";
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizeText(text) {
  const normalized = normalizeItemText(text);
  if (!normalized) return [];
  const tokens = normalized.split(" ").filter(Boolean);
  const meaningful = tokens.filter((t) => !STOP_WORDS.has(t));
  return meaningful.length > 0 ? meaningful : tokens;
}

function computeTokenDice(tokensA, tokensB) {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const usedB = new Set();
  let matchedWeight = 0;

  for (const tokenA of tokensA) {
    let bestIdx = -1;
    let bestWeight = 0;

    for (let j = 0; j < tokensB.length; j += 1) {
      if (usedB.has(j)) continue;
      const tokenB = tokensB[j];

      if (tokenA === tokenB) {
        bestIdx = j;
        bestWeight = 1;
        break;
      }

      if (
        tokenA.length >= 3 &&
        tokenB.length >= 3 &&
        (tokenA.includes(tokenB) || tokenB.includes(tokenA))
      ) {
        if (0.85 > bestWeight) {
          bestIdx = j;
          bestWeight = 0.85;
        }
      }
    }

    if (bestIdx !== -1) {
      usedB.add(bestIdx);
      matchedWeight += bestWeight;
    }
  }

  return (2 * matchedWeight) / (tokensA.length + tokensB.length);
}

function getCharacterBigrams(str) {
  const compact = str.replace(/\s+/g, "");
  if (compact.length < 2) return compact ? [compact] : [];
  const bigrams = [];
  for (let i = 0; i < compact.length - 1; i += 1) {
    bigrams.push(compact.slice(i, i + 2));
  }
  return bigrams;
}

function computeBigramDice(normA, normB) {
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;

  const bigramsA = getCharacterBigrams(normA);
  const bigramsB = getCharacterBigrams(normB);
  if (bigramsA.length === 0 || bigramsB.length === 0) return 0;

  const countsB = new Map();
  for (const bg of bigramsB) {
    countsB.set(bg, (countsB.get(bg) || 0) + 1);
  }

  let matches = 0;
  for (const bg of bigramsA) {
    const count = countsB.get(bg) || 0;
    if (count > 0) {
      matches += 1;
      countsB.set(bg, count - 1);
    }
  }

  return (2 * matches) / (bigramsA.length + bigramsB.length);
}

function calculateNameSimilarity(nameA, nameB) {
  const normA = normalizeItemText(nameA);
  const normB = normalizeItemText(nameB);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;

  const tokensA = tokenizeText(normA);
  const tokensB = tokenizeText(normB);
  const tokenScore = computeTokenDice(tokensA, tokensB);
  const bigramScore = computeBigramDice(normA, normB);

  let containmentScore = 0;
  if (normA.includes(normB) || normB.includes(normA)) {
    const minLen = Math.min(normA.length, normB.length);
    if (minLen >= 3) {
      containmentScore = 0.78;
    }
  }

  const blended = 0.65 * tokenScore + 0.35 * bigramScore;
  return Math.min(1, Math.max(containmentScore, blended));
}

function calculateLocationSimilarity(locA, codeA, locB, codeB) {
  const cleanCodeA = normalizeItemText(codeA);
  const cleanCodeB = normalizeItemText(codeB);
  if (cleanCodeA && cleanCodeB && cleanCodeA === cleanCodeB) {
    return 1;
  }

  const normA = normalizeItemText(locA);
  const normB = normalizeItemText(locB);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;
  if (normA.includes(normB) || normB.includes(normA)) return 0.9;

  const tokensA = tokenizeText(normA);
  const tokensB = tokenizeText(normB);
  return computeTokenDice(tokensA, tokensB);
}

function parseDateTimestamp(dateValue) {
  if (!dateValue || typeof dateValue !== "string") return NaN;
  const trimmed = dateValue.trim();
  if (!trimmed) return NaN;
  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? NaN : parsed;
}

function calculateDateProximity(dateA, dateB) {
  const tsA = parseDateTimestamp(dateA);
  const tsB = parseDateTimestamp(dateB);
  if (Number.isNaN(tsA) || Number.isNaN(tsB)) return 0;

  const diffDays = Math.abs(tsA - tsB) / (1000 * 60 * 60 * 24);
  if (diffDays <= 0.5) return 1;
  if (diffDays <= 1.5) return 0.9;
  if (diffDays <= 3.5) return 0.7;
  if (diffDays <= 7.5) return 0.5;
  if (diffDays <= 14.5) return 0.3;
  if (diffDays <= 30.5) return 0.1;
  return 0;
}

/**
 * Calculates a deterministic weighted similarity score (0 to 100) between two items.
 */
export function calculateItemSimilarity(sourceItem, candidateItem) {
  if (!sourceItem || !candidateItem) {
    return {
      score: 0,
      breakdown: { nameScore: 0, categoryScore: 0, locationScore: 0, dateScore: 0 },
    };
  }

  const nameRatio = calculateNameSimilarity(
    sourceItem.itemName || "",
    candidateItem.itemName || ""
  );
  const nameScore = nameRatio * WEIGHTS.NAME;

  const catA = normalizeItemText(sourceItem.category || "");
  const catB = normalizeItemText(candidateItem.category || "");
  const categoryScore = catA && catB && catA === catB ? WEIGHTS.CATEGORY : 0;

  const locationRatio = calculateLocationSimilarity(
    sourceItem.location || "",
    sourceItem.locationCode || "",
    candidateItem.location || "",
    candidateItem.locationCode || ""
  );
  const locationScore = locationRatio * WEIGHTS.LOCATION;

  const dateRatio = calculateDateProximity(
    sourceItem.date || "",
    candidateItem.date || ""
  );
  const dateScore = dateRatio * WEIGHTS.DATE;

  const total = Math.round(
    Math.min(100, Math.max(0, nameScore + categoryScore + locationScore + dateScore))
  );

  return {
    score: total,
    breakdown: {
      nameScore: Math.round(nameScore),
      categoryScore: Math.round(categoryScore),
      locationScore: Math.round(locationScore),
      dateScore: Math.round(dateScore),
    },
  };
}

/**
 * Validates that a candidate record retrieved from LocalStorage has minimum required fields.
 */
export function isValidStoredItem(item) {
  if (!item || typeof item !== "object") return false;
  if (typeof item.id !== "string" || !item.id.trim()) return false;
  if (typeof item.itemName !== "string" || !item.itemName.trim()) return false;
  const itemType = String(item.type || "").toLowerCase();
  return itemType === "lost" || itemType === "found";
}

/**
 * Finds and ranks matching items from a candidate array.
 * Returns { matches, totalCandidatesAvailable }.
 */
export function findSimilarItems(sourceItem, candidateItems, options = {}) {
  if (!sourceItem || !Array.isArray(candidateItems)) {
    return { matches: [], totalCandidatesAvailable: 0 };
  }

  const sourceType = String(sourceItem.type || "lost").toLowerCase();
  const targetType =
    options.targetType || (sourceType === "found" ? "lost" : "found");
  const minScore = typeof options.minScore === "number" ? options.minScore : 25;
  const maxResults = typeof options.maxResults === "number" ? options.maxResults : 6;
  const excludeResolved = options.excludeResolved !== false;

  const validCandidates = candidateItems.filter((candidate) => {
    if (!isValidStoredItem(candidate)) return false;
    if (sourceItem.id && candidate.id === sourceItem.id) return false;
    if (String(candidate.type).toLowerCase() !== targetType) return false;
    if (excludeResolved && candidate.status === "Resolved") return false;
    return true;
  });

  const scored = [];
  for (const candidate of validCandidates) {
    const { score, breakdown } = calculateItemSimilarity(sourceItem, candidate);
    if (score >= minScore && (breakdown.nameScore > 0 || breakdown.categoryScore > 0)) {
      scored.push({
        item: candidate,
        matchScore: score,
        breakdown,
      });
    }
  }

  scored.sort((a, b) => {
    if (b.matchScore !== a.matchScore) {
      return b.matchScore - a.matchScore;
    }
    const timeA = new Date(a.item.createdAt || a.item.date || 0).getTime() || 0;
    const timeB = new Date(b.item.createdAt || b.item.date || 0).getTime() || 0;
    return timeB - timeA;
  });

  return {
    matches: scored.slice(0, maxResults),
    totalCandidatesAvailable: validCandidates.length,
  };
}

/**
 * Reads items directly from LocalStorage (lf_portal_items) and finds similar items.
 */
export function findSimilarItemsFromStorage(sourceItem, options = {}) {
  const storedItems = getStoredItems();
  const safeArray = Array.isArray(storedItems) ? storedItems : [];
  return findSimilarItems(sourceItem, safeArray, options);
}
