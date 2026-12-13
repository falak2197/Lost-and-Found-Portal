import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import FormInput from "./FormInput";
import SuccessMessage from "./SuccessMessage";
import ErrorMessage from "./ErrorMessage";
import SimilarItemsSection from "./SimilarItemsSection";
import ItemDetailsModal from "./ItemDetailsModal";
import { useAuth } from "../context/AuthContext";
import { useItems } from "../context/ItemContext";
import {
  CATEGORY_OPTIONS,
  CAMPUS_LOCATION_OPTIONS,
  getCategoryLabel,
  getLocationLabel,
} from "../utils/storage";
import { processImageFile } from "../utils/imageUtils";
import { validateReportForm } from "../utils/validation";
import { findSimilarItemsFromStorage } from "../utils/similarItems";
import { identifyItemFromImageData } from "../utils/aiObjectRecognition";

function getTodayDate() {
  return new Date().toISOString().split("T")[0];
}

export default function ReportItemForm({ type = "lost" }) {
  const isFound = type === "found";
  const navigate = useNavigate();
  const { user, isVerifiedStudent, isItemOwner } = useAuth();
  const { addItemReport, deleteItem, showToast } = useItems();

  // Public safe listing fields
  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState("");
  const [locationCode, setLocationCode] = useState("");
  const [locationDetail, setLocationDetail] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(getTodayDate);
  const [time, setTime] = useState("");

  // Private verification & contact fields (NEVER published publicly)
  const [exactBrandModel, setExactBrandModel] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [identifyingMarks, setIdentifyingMarks] = useState("");
  const [privateDescription, setPrivateDescription] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imageData, setImageData] = useState("");
  const [contactName, setContactName] = useState(() => (user ? user.name || "" : ""));
  const [contactEmail, setContactEmail] = useState(() => (user ? user.email || "" : ""));
  const [contactPhone, setContactPhone] = useState(() => (user ? user.phone || "" : ""));

  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // AI Object Recognition state
  const [aiStatus, setAiStatus] = useState("idle"); // "idle" | "empty" | "loading" | "success" | "error"
  const [aiResult, setAiResult] = useState(null);
  const [aiError, setAiError] = useState("");

  // Similar Item Finder state
  const [searchOnFoundSubmit, setSearchOnFoundSubmit] = useState(false);
  const [searchingSimilar, setSearchingSimilar] = useState(false);
  const [similarResult, setSimilarResult] = useState({
    hasSearched: false,
    matches: [],
    totalCandidatesAvailable: 0,
  });
  const [selectedMatchItem, setSelectedMatchItem] = useState(null);
  const [modalMode, setModalMode] = useState("view");

  const fileInputRef = useRef(null);
  const successRef = useRef(null);
  const errorRef = useRef(null);
  const similarSectionRef = useRef(null);
  const redirectTimerRef = useRef(null);
  const recognitionRequestIdRef = useRef(0);
  const recognitionAbortRef = useRef(null);

  const fieldRefs = {
    itemName: useRef(null),
    category: useRef(null),
    location: useRef(null),
    description: useRef(null),
    date: useRef(null),
    identifyingMarks: useRef(null),
    contactName: useRef(null),
    contactEmail: useRef(null),
    contactPhone: useRef(null),
  };

  useEffect(() => {
    if (user) {
      setContactName((prev) => prev || user.name || "");
      setContactEmail((prev) => prev || user.email || "");
      setContactPhone((prev) => prev || user.phone || "");
    }
  }, [user]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
      if (recognitionAbortRef.current) recognitionAbortRef.current.abort();
    };
  }, []);

  const resetAiState = () => {
    recognitionRequestIdRef.current += 1;
    if (recognitionAbortRef.current) {
      recognitionAbortRef.current.abort();
      recognitionAbortRef.current = null;
    }
    setAiStatus("idle");
    setAiResult(null);
    setAiError("");
  };

  const showError = (message) => {
    setErrorMsg(message);
    setSuccessMsg("");
    setTimeout(() => {
      errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 0);
  };

  const showSuccess = (message) => {
    setSuccessMsg(message);
    setErrorMsg("");
    setTimeout(() => {
      successRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 0);
  };

  const handleImageChange = async (e) => {
    setErrorMsg("");
    setSuccessMsg("");
    resetAiState();
    const file = e.target.files && e.target.files[0];

    if (!file) {
      setImageFile(null);
      setImageData("");
      return;
    }

    try {
      const compressedBase64 = await processImageFile(file, 600, 600, 0.78);
      setImageFile(file);
      setImageData(compressedBase64);
    } catch (err) {
      showError(err.message);
      setAiStatus("error");
      setAiError(err.message);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setImageFile(null);
      setImageData("");
    }
  };

  const handleRemoveImage = () => {
    resetAiState();
    setImageFile(null);
    setImageData("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleIdentifyWithAI = async () => {
    if (aiStatus === "loading") return;

    if (!imageData) {
      setAiResult(null);
      setAiError("");
      setAiStatus("empty");
      return;
    }

    const requestId = ++recognitionRequestIdRef.current;
    if (recognitionAbortRef.current) {
      recognitionAbortRef.current.abort();
    }
    const controller = new AbortController();
    recognitionAbortRef.current = controller;

    setAiStatus("loading");
    setAiResult(null);
    setAiError("");

    try {
      const result = await identifyItemFromImageData(imageData, {
        signal: controller.signal,
      });
      if (recognitionRequestIdRef.current !== requestId) {
        return;
      }
      setAiResult(result);
      setAiStatus("success");
    } catch (err) {
      if (err?.name === "AbortError" || recognitionRequestIdRef.current !== requestId) {
        return;
      }
      setAiResult(null);
      setAiError(
        err?.message ||
          "Could not analyze the uploaded image. You can still enter the item name and category manually."
      );
      setAiStatus("error");
    } finally {
      if (recognitionAbortRef.current === controller) {
        recognitionAbortRef.current = null;
      }
    }
  };

  const buildApproxLocation = () => {
    const areaLabel = locationCode ? getLocationLabel(locationCode) : "";
    const detail = locationDetail.trim();
    if (areaLabel && detail) return `${areaLabel} — ${detail}`;
    return detail || areaLabel;
  };

  const runSimilarSearch = (sourceOverride = null) => {
    const source = sourceOverride || {
      type: isFound ? "found" : "lost",
      itemName: itemName.trim(),
      category,
      location: buildApproxLocation(),
      locationCode,
      date,
    };

    if (!source.itemName && !source.category) {
      const msg =
        "Please enter an item name or select a category to search for similar items.";
      showToast(msg, "error");
      showError(msg);
      return null;
    }

    setSearchingSimilar(true);
    const targetType = isFound ? "lost" : "found";
    const result = findSimilarItemsFromStorage(source, { targetType });
    setSimilarResult({
      hasSearched: true,
      matches: result.matches,
      totalCandidatesAvailable: result.totalCandidatesAvailable,
    });
    setSearchingSimilar(false);

    setTimeout(() => {
      similarSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 50);

    return result;
  };

  const handleFindSimilarClick = () => {
    setErrorMsg("");
    setSuccessMsg("");
    runSimilarSearch();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!isVerifiedStudent || !user?.uid) {
      showError(
        "Verification required: Only verified college students can submit reports."
      );
      return;
    }

    const approxLocation = buildApproxLocation();

    const validation = validateReportForm(
      {
        itemName,
        category,
        location: approxLocation,
        description,
        date,
        exactBrandModel,
        identifyingMarks,
        contactName,
        contactEmail,
        contactPhone,
      },
      type
    );

    if (!validation.valid) {
      showError(validation.error);
      fieldRefs[validation.field]?.current?.focus();
      return;
    }

    setSubmitting(true);

    try {
      let finalImageData = imageData;
      const selectedFile = fileInputRef.current?.files?.[0] || imageFile;
      if (selectedFile && !finalImageData) {
        finalImageData = await processImageFile(selectedFile, 600, 600, 0.78);
      }

      const createdItem = await addItemReport(type, {
        itemName,
        category,
        location: approxLocation,
        locationCode,
        description,
        date,
        time,
        exactBrandModel,
        serialNumber,
        identifyingMarks,
        privateDescription,
        imageFile: selectedFile || null,
        imageData: finalImageData || "",
        contactName,
        contactEmail,
        contactPhone,
      });

      const shouldSearchMatches = !isFound || searchOnFoundSubmit;
      let matchSummary = null;
      if (shouldSearchMatches) {
        matchSummary = runSimilarSearch(createdItem);
      }

      showToast(
        isFound
          ? "✅ Found item report published securely!"
          : "✅ Lost item report published securely!"
      );

      if (shouldSearchMatches && matchSummary) {
        showSuccess(
          isFound
            ? `✅ Found item reported! ${
                matchSummary.matches.length > 0
                  ? `${matchSummary.matches.length} potential matching lost item(s) shown below.`
                  : "No matching lost items found right now."
              }`
            : `✅ Lost item reported! ${
                matchSummary.matches.length > 0
                  ? `${matchSummary.matches.length} potential matching found item(s) shown below.`
                  : "Searched active found items — no close matches found yet."
              }`
        );
      } else {
        showSuccess(
          "✅ Found item reported! Public listing hides sensitive details. Redirecting to Found Items..."
        );
      }

      setItemName("");
      setCategory("");
      setLocationCode("");
      setLocationDetail("");
      setDescription("");
      setDate(getTodayDate());
      setTime("");
      setExactBrandModel("");
      setSerialNumber("");
      setIdentifyingMarks("");
      setPrivateDescription("");
      setImageFile(null);
      setImageData("");
      resetAiState();
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setSubmitting(false);

      if (!shouldSearchMatches) {
        redirectTimerRef.current = setTimeout(() => {
          navigate("/found-items");
        }, 1500);
      }
    } catch (err) {
      showError(
        "Failed to register item: " + (err.message || "Unknown error occurred.")
      );
      setSubmitting(false);
    }
  };

  return (
    <section className="form-section">
      <div className="form-container">
        <div className="form-heading">
          <h2>
            {isFound
              ? "1. Public Found Item Listing"
              : "1. Public Lost Item Listing"}
          </h2>
          <p>
            Shown to verified students on campus. Keep it generic (e.g.,{" "}
            <strong>"Wireless Earbuds Case"</strong>) and avoid serial numbers or
            contact info here. Fields marked with <span>*</span> are required.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <SuccessMessage ref={successRef} message={successMsg} />
          <ErrorMessage ref={errorRef} message={errorMsg} />

          <FormInput
            ref={fieldRefs.itemName}
            id="item-name"
            label="Generic Item Name (Public)"
            required
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder={
              isFound
                ? "e.g., Wireless Earbuds Case, Black Backpack, Student ID"
                : "e.g., Wireless Earbuds Case, Blue Water Bottle"
            }
          />

          <div className="form-row">
            <FormInput
              ref={fieldRefs.category}
              id="category"
              label="Category"
              required
              type="select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={CATEGORY_OPTIONS}
              defaultOptionLabel="Select Category"
            />

            <FormInput
              id="location-area"
              label={isFound ? "Campus Area Found" : "Campus Area Lost"}
              type="select"
              value={locationCode}
              onChange={(e) => setLocationCode(e.target.value)}
              options={CAMPUS_LOCATION_OPTIONS}
              defaultOptionLabel="Select Campus Area"
            />
          </div>

          <FormInput
            ref={fieldRefs.location}
            id="location"
            label={isFound ? "Approximate Spot Found" : "Approximate Spot Lost"}
            required
            value={locationDetail}
            onChange={(e) => setLocationDetail(e.target.value)}
            placeholder={
              isFound
                ? "e.g., Near 2nd floor reading tables"
                : "e.g., Outside Room 204 or main canteen"
            }
          />

          <FormInput
            ref={fieldRefs.description}
            id="description"
            label="Basic Public Description"
            required
            type="textarea"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Basic color/type only (e.g., White earbuds charging case). Do NOT put serial numbers or phone numbers here."
          />

          <div className="form-row">
            <FormInput
              ref={fieldRefs.date}
              id={isFound ? "found-date" : "lost-date"}
              label={isFound ? "Date Found" : "Date Lost"}
              required
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />

            <FormInput
              id={isFound ? "found-time" : "lost-time"}
              label="Approximate Time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </div>

          <div className="form-heading contact-heading">
            <h2>2. Private Ownership Verification Details</h2>
            <p>
              🔒 Protected from public listings. Visible{" "}
              <strong>only to you and authorized college admins</strong>.
            </p>
          </div>

          <div className="form-row">
            <FormInput
              id="exact-brand-model"
              label="Exact Brand & Model (Private)"
              value={exactBrandModel}
              onChange={(e) => setExactBrandModel(e.target.value)}
              placeholder="e.g., Apple AirPods Pro (2nd Gen)"
            />

            <FormInput
              id="serial-number"
              label="Serial Number / Unique Code (Private)"
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
              placeholder="e.g., Serial / Roll No. / Key Tag"
            />
          </div>

          <FormInput
            ref={fieldRefs.identifyingMarks}
            id="identifying-marks"
            label="Unique Identifying Marks / Scratches / Contents (Private)"
            required
            type="textarea"
            rows={3}
            value={identifyingMarks}
            onChange={(e) => setIdentifyingMarks(e.target.value)}
            placeholder="Describe unique scratches, stickers, engraving, keychain, or contents inside..."
          />

          <FormInput
            id="private-description"
            label="Detailed Private Notes"
            type="textarea"
            rows={3}
            value={privateDescription}
            onChange={(e) => setPrivateDescription(e.target.value)}
            placeholder="Any extra private proof details for verifying ownership..."
          />

          <div className="form-group">
            <label htmlFor="item-image">
              Upload Private Item Photo / Proof (Hidden from Public Listing)
            </label>
            <div className="file-upload">
              <input
                ref={fileInputRef}
                type="file"
                id="item-image"
                name="item-image"
                accept="image/*"
                onChange={handleImageChange}
              />
              <p>
                🔒 Uploaded photos are kept private for owner/admin verification
                only (JPG, PNG, WEBP).
              </p>
              {imageData && (
                <div className="image-preview-wrapper">
                  <img
                    className="image-preview"
                    src={imageData}
                    alt="Private verification preview"
                  />
                  <button
                    type="button"
                    className="remove-image-btn"
                    onClick={handleRemoveImage}
                  >
                    Remove Photo
                  </button>
                </div>
              )}
            </div>

            <div className="ai-recognition-box" aria-live="polite">
              <div className="ai-recognition-header">
                <div className="ai-recognition-title">
                  <strong>AI Object Recognition</strong>
                  <span>
                    Detect probable item name &amp; category from your uploaded photo
                  </span>
                </div>
                <button
                  type="button"
                  className="ai-identify-btn"
                  onClick={handleIdentifyWithAI}
                  disabled={aiStatus === "loading"}
                >
                  {aiStatus === "loading" ? "Analyzing image..." : "Identify Item with AI"}
                </button>
              </div>

              {aiStatus === "idle" && !imageData && (
                <p className="ai-status-note ai-status-empty">
                  Upload an image above first to identify the item with AI.
                </p>
              )}

              {aiStatus === "idle" && imageData && (
                <p className="ai-status-note">
                  Photo ready. Click <strong>Identify Item with AI</strong> to analyze it.
                </p>
              )}

              {aiStatus === "empty" && (
                <p className="ai-status-note ai-status-warning" role="status">
                  Please upload an image first before running AI identification.
                </p>
              )}

              {aiStatus === "loading" && (
                <div className="ai-status-note ai-status-loading" role="status">
                  <span className="ai-inline-spinner" aria-hidden="true" />
                  <span>Analyzing image...</span>
                </div>
              )}

              {aiStatus === "error" && (
                <div className="ai-status-note ai-status-error" role="alert">
                  <p>{aiError}</p>
                  <p className="ai-manual-hint">
                    Manual reporting remains available — fill in the item name and category above to submit.
                  </p>
                </div>
              )}

              {aiStatus === "success" && aiResult && (
                <div className="ai-result-card">
                  {!aiResult.recognized ? (
                    <div className="ai-uncertain-note">
                      <p>{aiResult.message}</p>
                    </div>
                  ) : (
                    <>
                      <div className="ai-prediction-grid">
                        <div className="ai-prediction-field">
                          <span className="ai-prediction-label">Predicted Item</span>
                          <strong className="ai-prediction-value">
                            {aiResult.predictedName}
                            <span className="ai-confidence-pill">
                              {aiResult.confidence}% match
                            </span>
                          </strong>
                        </div>

                        <div className="ai-prediction-field">
                          <span className="ai-prediction-label">Suggested Category</span>
                          <strong className="ai-prediction-value">
                            {aiResult.suggestedCategory
                              ? getCategoryLabel(aiResult.suggestedCategory)
                              : "Uncertain — please choose manually"}
                          </strong>
                        </div>
                      </div>

                      {aiResult.isUncertain && (
                        <p className="ai-uncertain-note">
                          {aiResult.message}
                        </p>
                      )}

                      <div className="ai-suggestion-actions">
                        <button
                          type="button"
                          className="ai-apply-btn"
                          onClick={() => setItemName(aiResult.predictedName)}
                        >
                          {itemName === aiResult.predictedName
                            ? "✓ Item Name Applied"
                            : "Use Predicted Name"}
                        </button>

                        {aiResult.suggestedCategory && (
                          <button
                            type="button"
                            className="ai-apply-btn primary"
                            onClick={() => setCategory(aiResult.suggestedCategory)}
                          >
                            {category === aiResult.suggestedCategory
                              ? `✓ Category Applied (${getCategoryLabel(aiResult.suggestedCategory)})`
                              : `Accept Category (${getCategoryLabel(aiResult.suggestedCategory)})`}
                          </button>
                        )}
                      </div>

                      <p className="ai-manual-hint">
                        You can accept these suggestions or manually edit the Item Name and Category fields above.
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="form-heading contact-heading">
            <h2>3. Private Contact Information</h2>
            <p>
              🔒 Never shown publicly. Visible{" "}
              <strong>only to you and authorized college admins</strong>.
            </p>
          </div>

          <div className="form-row">
            <FormInput
              ref={fieldRefs.contactName}
              id="name"
              label="Full Name"
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Enter your full name"
            />

            <FormInput
              ref={fieldRefs.contactEmail}
              id="email"
              label="College Email Address"
              required
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="Enter your college email"
            />
          </div>

          <FormInput
            ref={fieldRefs.contactPhone}
            id="phone"
            label="Phone Number (Private)"
            required
            type="tel"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            placeholder="Enter your phone number"
          />

          {isFound && (
            <div className="similar-opt-in-row">
              <input
                type="checkbox"
                id="search-lost-matches"
                checked={searchOnFoundSubmit}
                onChange={(e) => setSearchOnFoundSubmit(e.target.checked)}
              />
              <label htmlFor="search-lost-matches">
                Also search existing lost item reports for potential matches after
                submitting
              </label>
            </div>
          )}

          <div className="similar-finder-bar">
            <div className="similar-finder-bar-text">
              <strong>
                {isFound
                  ? "Check Existing Lost Reports"
                  : "Check If Someone Already Found Your Item"}
              </strong>
              <p>
                {isFound
                  ? "Optionally compare these details with active lost reports before submitting."
                  : "Compare your entered item details against existing found items in LocalStorage before submitting."}
              </p>
            </div>
            <button
              type="button"
              className="find-similar-btn"
              onClick={handleFindSimilarClick}
              disabled={searchingSimilar}
            >
              {searchingSimilar ? "Searching..." : "Find Similar Items"}
            </button>
          </div>

          <div className="form-actions">
            <Link
              to={isFound ? "/found-items" : "/lost-items"}
              className="cancel-btn"
            >
              Cancel
            </Link>
            <button type="submit" className="submit-btn" disabled={submitting}>
              {submitting
                ? "Submitting Securely..."
                : isFound
                ? "Submit Found Item"
                : "Submit Lost Report"}
            </button>
          </div>
        </form>
      </div>

      <div ref={similarSectionRef}>
        <SimilarItemsSection
          matches={similarResult.matches}
          totalCandidatesAvailable={similarResult.totalCandidatesAvailable}
          targetType={isFound ? "lost" : "found"}
          loading={searchingSimilar}
          hasSearched={similarResult.hasSearched}
          onViewDetails={(matchedItem) => {
            setSelectedMatchItem(matchedItem);
            setModalMode("view");
          }}
        />
      </div>

      <ItemDetailsModal
        item={selectedMatchItem}
        type={selectedMatchItem?.type || (isFound ? "lost" : "found")}
        mode={modalMode}
        isOwner={selectedMatchItem ? isItemOwner(selectedMatchItem) : false}
        onModeChange={setModalMode}
        onClose={() => {
          setSelectedMatchItem(null);
          setModalMode("view");
        }}
        onDeleteConfirm={(it) => deleteItem(it.id)}
      />
    </section>
  );
}
