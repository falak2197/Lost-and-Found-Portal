// ============================================================
// aiObjectRecognition.js — Client-side AI Object Recognition
// Uses TensorFlow.js + MobileNet v2 directly in the browser
// (No API key and no backend required).
// ============================================================

let modelPromise = null;

const MIN_RECOGNITION_CONFIDENCE = 0.1;
const MIN_CATEGORY_CONFIDENCE = 0.35;

const CATEGORY_RULES = [
  {
    category: "electronics",
    keywords: [
      "notebook computer",
      "laptop computer",
      "laptop",
      "desktop computer",
      "computer",
      "monitor",
      "screen",
      "cellular telephone",
      "cellular phone",
      "cellphone",
      "mobile phone",
      "smartphone",
      "iphone",
      "ipod",
      "tablet",
      "headphone",
      "headset",
      "earphone",
      "earbud",
      "earpiece",
      "airpod",
      "microphone",
      "loudspeaker",
      "speaker",
      "computer mouse",
      "mouse",
      "computer keyboard",
      "keyboard",
      "camera",
      "reflex camera",
      "polaroid",
      "calculator",
      "remote control",
      "joystick",
      "modem",
      "router",
      "hard disc",
      "usb",
      "flash drive",
      "charger",
      "adapter",
      "power bank",
      "projector",
      "printer",
      "radio",
      "cassette player",
      "cd player",
    ],
  },
  {
    category: "bottle",
    keywords: [
      "water bottle",
      "pop bottle",
      "soda bottle",
      "beer bottle",
      "wine bottle",
      "pill bottle",
      "bottle",
      "thermos",
      "vacuum flask",
      "flask",
      "canteen",
      "water jug",
      "pitcher",
      "coffee mug",
      "mug",
    ],
  },
  {
    category: "bags",
    keywords: [
      "backpack",
      "back pack",
      "knapsack",
      "rucksack",
      "packsack",
      "haversack",
      "mailbag",
      "postbag",
      "school bag",
      "messenger bag",
      "duffel",
      "briefcase",
      "suitcase",
      "luggage",
      "tote",
      "shopping bag",
      "plastic bag",
      "sleeping bag",
      "handbag",
      "satchel",
      "bag",
    ],
  },
  {
    category: "wallet",
    keywords: [
      "wallet",
      "billfold",
      "notecase",
      "pocketbook",
      "coin purse",
      "purse",
      "pouch",
      "cardholder",
    ],
  },
  {
    category: "keys",
    keywords: [
      "key",
      "keychain",
      "keyring",
      "padlock",
      "combination lock",
      "lock",
    ],
  },
  {
    category: "documents",
    keywords: [
      "id card",
      "passport",
      "credit card",
      "driver",
      "license",
      "envelope",
      "letter",
      "file",
      "folder",
      "badge",
      "ticket",
      "card",
    ],
  },
  {
    category: "jewellery",
    keywords: [
      "digital watch",
      "analog watch",
      "wristwatch",
      "stopwatch",
      "watch",
      "necklace",
      "ring",
      "bracelet",
      "earring",
      "pendant",
      "chain",
      "brooch",
      "jewel",
    ],
  },
  {
    category: "books",
    keywords: [
      "book jacket",
      "comic book",
      "book",
      "notebook",
      "binder",
      "ring-binder",
      "ballpoint",
      "fountain pen",
      "quill",
      "pencil",
      "pen",
      "eraser",
      "ruler",
      "pencil box",
      "pencil sharpener",
      "dictionary",
    ],
  },
  {
    category: "clothing",
    keywords: [
      "sunglasses",
      "sunglass",
      "eyeglass",
      "eyeglasses",
      "glasses",
      "spectacles",
      "running shoe",
      "sneaker",
      "sandal",
      "boot",
      "shoe",
      "sweatshirt",
      "hoodie",
      "sweater",
      "cardigan",
      "jacket",
      "coat",
      "jersey",
      "t-shirt",
      "shirt",
      "jean",
      "cap",
      "hat",
      "helmet",
      "scarf",
      "glove",
      "mitten",
      "umbrella",
      "sock",
      "tie",
      "belt",
    ],
  },
];

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesKeyword(lowerText, keyword) {
  const pattern = new RegExp(`\\b${escapeRegex(keyword)}s?\\b`, "i");
  return pattern.test(lowerText);
}

function throwIfAborted(signal) {
  if (signal?.aborted) {
    const abortErr = new Error("AI recognition was cancelled.");
    abortErr.name = "AbortError";
    throw abortErr;
  }
}

function toTitleCase(text) {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Formats a MobileNet ImageNet class string (which may contain comma-separated aliases)
 * into a clean, user-friendly item name.
 */
export function formatPredictedName(className) {
  if (!className || typeof className !== "string") return "Unknown Item";
  const lower = className.toLowerCase();
  if (lower.includes("laptop") || lower.includes("notebook computer")) {
    return "Laptop";
  }
  if (lower.includes("headphone") || lower.includes("earphone")) {
    return "Headphones";
  }
  if (lower.includes("cellular telephone")) {
    return "Mobile Phone";
  }
  if (lower.includes("water bottle")) {
    return "Water Bottle";
  }
  if (lower.includes("backpack")) {
    return "Backpack";
  }
  const primary = className.split(",")[0].trim();
  return primary ? toTitleCase(primary) : "Unknown Item";
}

/**
 * Maps a predicted ImageNet label (or list of labels) to a portal category value.
 */
export function mapLabelToCategory(className) {
  const lower = String(className || "").toLowerCase();
  if (!lower) return "other";

  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some((kw) => matchesKeyword(lower, kw))) {
      return rule.category;
    }
  }
  return "other";
}

/**
 * Lazily loads TensorFlow.js and MobileNet v2 once in the browser.
 */
export async function loadRecognitionModel() {
  if (!modelPromise) {
    modelPromise = (async () => {
      const [{ ready }, mobilenet] = await Promise.all([
        import("@tensorflow/tfjs-core"),
        import("@tensorflow-models/mobilenet"),
        import("@tensorflow/tfjs-backend-cpu"),
        import("@tensorflow/tfjs-backend-webgl"),
      ]);
      await ready();
      return mobilenet.load({ version: 2, alpha: 1.0 });
    })().catch((err) => {
      modelPromise = null;
      throw err;
    });
  }
  return modelPromise;
}

function loadImageElement(imageSource) {
  return new Promise((resolve, reject) => {
    if (
      !imageSource ||
      typeof imageSource !== "string" ||
      (!imageSource.startsWith("data:image/") &&
        !imageSource.startsWith("blob:") &&
        !imageSource.startsWith("http"))
    ) {
      reject(new Error("Please upload a valid image before running AI identification."));
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      img.onload = null;
      img.onerror = null;
      if (!img.naturalWidth || !img.naturalHeight) {
        reject(new Error("The selected image could not be decoded."));
        return;
      }
      resolve(img);
    };
    img.onerror = () => {
      img.onload = null;
      img.onerror = null;
      reject(new Error("Failed to load the uploaded image for AI analysis."));
    };
    img.src = imageSource;
  });
}

/**
 * Runs MobileNet object classification on an uploaded image DataURL/source.
 * Returns { recognized, isUncertain, predictedName, suggestedCategory, confidence, rawLabel, predictions, message }.
 */
export async function identifyItemFromImageData(imageSource, options = {}) {
  const { signal } = options;

  if (!imageSource) {
    throw new Error("Please upload an image first before using AI identification.");
  }

  throwIfAborted(signal);
  const imgEl = await loadImageElement(imageSource);
  throwIfAborted(signal);

  let model;
  try {
    model = await loadRecognitionModel();
  } catch {
    throw new Error(
      "Could not load the browser AI recognition model. Check your internet connection to fetch MobileNet weights and try again."
    );
  }
  throwIfAborted(signal);

  let predictions;
  try {
    predictions = await model.classify(imgEl, 3);
  } catch {
    throw new Error(
      "AI object recognition failed while analyzing this image. Please try another photo or enter details manually."
    );
  }
  throwIfAborted(signal);

  if (!Array.isArray(predictions) || predictions.length === 0) {
    return {
      recognized: false,
      isUncertain: true,
      predictedName: "",
      suggestedCategory: "",
      confidence: 0,
      rawLabel: "",
      predictions: [],
      message:
        "No object could be recognized in this image. Please enter the item name and category manually.",
    };
  }

  const top = predictions[0];
  const topProb = top.probability || 0;
  const confidence = Math.round(topProb * 100);
  const formattedPredictions = predictions.map((p) => ({
    name: formatPredictedName(p.className),
    category: mapLabelToCategory(p.className),
    confidence: Math.round((p.probability || 0) * 100),
    rawLabel: p.className,
  }));

  if (topProb < MIN_RECOGNITION_CONFIDENCE) {
    return {
      recognized: false,
      isUncertain: true,
      predictedName: "",
      suggestedCategory: "",
      confidence,
      rawLabel: top.className,
      predictions: formattedPredictions,
      message:
        "The AI could not confidently recognize this object. Please enter the item name and select a category manually.",
    };
  }

  const predictedName = formatPredictedName(top.className);
  let suggestedCategory = mapLabelToCategory(top.className);

  // If the top prediction didn't match a specific portal category, check top-3 alternatives
  if (suggestedCategory === "other") {
    for (let i = 1; i < predictions.length; i += 1) {
      if ((predictions[i].probability || 0) < MIN_RECOGNITION_CONFIDENCE) continue;
      const altCategory = mapLabelToCategory(predictions[i].className);
      if (altCategory !== "other") {
        suggestedCategory = altCategory;
        break;
      }
    }
  }

  // Do not force an uncertain category when confidence is too low
  const isUncertain = topProb < MIN_CATEGORY_CONFIDENCE;
  if (isUncertain) {
    suggestedCategory = "";
  }

  return {
    recognized: true,
    isUncertain,
    predictedName,
    suggestedCategory,
    confidence,
    rawLabel: top.className,
    predictions: formattedPredictions,
    message: isUncertain
      ? `Low confidence (${confidence}%) — please review and select the category manually.`
      : "",
  };
}
