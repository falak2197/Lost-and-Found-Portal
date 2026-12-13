// ============================================================
// aiObjectRecognition.js — Client-side AI Object Recognition
// Uses TensorFlow.js + MobileNet v2 directly in the browser
// (No API key and no backend required).
// ============================================================

let modelPromise = null;

const CATEGORY_RULES = [
  {
    category: "electronics",
    keywords: [
      "notebook computer",
      "laptop",
      "desktop computer",
      "computer",
      "monitor",
      "screen",
      "cellular telephone",
      "mobile phone",
      "smartphone",
      "iphone",
      "ipod",
      "tablet",
      "headphone",
      "earphone",
      "earbud",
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
      "knapsack",
      "rucksack",
      "packsack",
      "haversack",
      "mailbag",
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
      "keys",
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
    category: "clothing",
    keywords: [
      "sunglasses",
      "sunglass",
      "eyeglass",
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
];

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
    if (rule.keywords.some((kw) => lower.includes(kw))) {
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
      const tf = await import("@tensorflow/tfjs");
      await tf.ready();
      const mobilenet = await import("@tensorflow-models/mobilenet");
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
    if (!imageSource || typeof imageSource !== "string") {
      reject(new Error("Please upload a valid image before running AI identification."));
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!img.naturalWidth || !img.naturalHeight) {
        reject(new Error("The selected image could not be decoded."));
        return;
      }
      resolve(img);
    };
    img.onerror = () => {
      reject(new Error("Failed to load the uploaded image for AI analysis."));
    };
    img.src = imageSource;
  });
}

/**
 * Runs MobileNet object classification on an uploaded image DataURL/source.
 * Returns { predictedName, suggestedCategory, confidence, rawLabel, predictions }.
 */
export async function identifyItemFromImageData(imageSource) {
  if (!imageSource) {
    throw new Error("Please upload an image first before using AI identification.");
  }

  const imgEl = await loadImageElement(imageSource);

  let model;
  try {
    model = await loadRecognitionModel();
  } catch {
    throw new Error(
      "Could not load the browser AI recognition model. Check your internet connection to fetch MobileNet weights and try again."
    );
  }

  let predictions;
  try {
    predictions = await model.classify(imgEl, 3);
  } catch {
    throw new Error(
      "AI object recognition failed while analyzing this image. Please try another photo or enter details manually."
    );
  }

  if (!Array.isArray(predictions) || predictions.length === 0) {
    throw new Error(
      "No object could be recognized in this image. Please enter the item name and category manually."
    );
  }

  const top = predictions[0];
  const predictedName = formatPredictedName(top.className);
  let suggestedCategory = mapLabelToCategory(top.className);

  // If the top prediction didn't match a specific portal category, check top-3 alternatives
  if (suggestedCategory === "other") {
    for (let i = 1; i < predictions.length; i += 1) {
      const altCategory = mapLabelToCategory(predictions[i].className);
      if (altCategory !== "other") {
        suggestedCategory = altCategory;
        break;
      }
    }
  }

  return {
    predictedName,
    suggestedCategory,
    confidence: Math.round((top.probability || 0) * 100),
    rawLabel: top.className,
    predictions: predictions.map((p) => ({
      name: formatPredictedName(p.className),
      category: mapLabelToCategory(p.className),
      confidence: Math.round((p.probability || 0) * 100),
      rawLabel: p.className,
    })),
  };
}
