import { useState, useEffect, useRef } from "react";
import SimilarItemsSection from "./SimilarItemsSection";
import {
  formatDate,
  getCategoryLabel,
  getStatusBadgeClass,
} from "../utils/storage";
import { findSimilarItemsFromStorage } from "../utils/similarItems";
import { useAuth } from "../context/AuthContext";
import { useItems } from "../context/ItemContext";

export default function ItemDetailsModal({
  item,
  type = "lost",
  mode = "view",
  isOwner = false,
  onModeChange,
  onClose,
  onDeleteConfirm,
}) {
  const { isAdmin, isItemOwner } = useAuth();
  const {
    getPrivateItemDetails,
    markItemResolved,
    submitModerationReport,
    showToast,
  } = useItems();

  const [inspectedMatch, setInspectedMatch] = useState(null);
  const [searchingSimilar, setSearchingSimilar] = useState(false);
  const [similarResult, setSimilarResult] = useState({
    hasSearched: false,
    matches: [],
    totalCandidatesAvailable: 0,
  });

  // Private details fetched ONLY when owner or admin
  const [privateDetails, setPrivateDetails] = useState(null);
  const [loadingPrivate, setLoadingPrivate] = useState(false);

  // Suspicious report form state
  const [reportReason, setReportReason] = useState("");

  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [resolving, setResolving] = useState(false);
  const closeTimerRef = useRef(null);
  const similarSectionRef = useRef(null);

  const activeItem = inspectedMatch || item;
  const activeIsOwner = inspectedMatch ? isItemOwner(inspectedMatch) : isOwner;
  const canAccessPrivate = Boolean(activeItem && (activeIsOwner || isAdmin));

  useEffect(() => {
    setInspectedMatch(null);
    setSearchingSimilar(false);
    setSimilarResult({
      hasSearched: false,
      matches: [],
      totalCandidatesAvailable: 0,
    });
  }, [item]);

  useEffect(() => {
    setReportReason("");
    setFeedback({ type: "", text: "" });
    setSubmitting(false);
    setDeleting(false);
    setResolving(false);
  }, [activeItem, mode]);

  useEffect(() => {
    let active = true;
    async function loadPrivate() {
      if (!activeItem || !canAccessPrivate || mode !== "view") {
        setPrivateDetails(null);
        return;
      }
      setLoadingPrivate(true);
      try {
        const priv = await getPrivateItemDetails(activeItem.id);
        if (active) setPrivateDetails(priv);
      } catch {
        if (active) setPrivateDetails(null);
      } finally {
        if (active) setLoadingPrivate(false);
      }
    }
    loadPrivate();
    return () => {
      active = false;
    };
  }, [activeItem, canAccessPrivate, mode, getPrivateItemDetails]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!item) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [item, onClose]);

  if (!activeItem) return null;

  const isFound = (activeItem.type || type) === "found";
  const categoryLabel = getCategoryLabel(activeItem.category);
  const dateLabel = formatDate(activeItem.date);
  const statusLabel = activeItem.status || (isFound ? "Found" : "Lost");
  const isResolved = statusLabel === "Resolved";

  let modalTitle = isFound ? "Found Item Details" : "Lost Item Details";
  if (mode === "report") {
    modalTitle = "🚩 Report Suspicious Listing";
  } else if (mode === "delete") {
    modalTitle = "🗑️ Confirm Delete Report";
  }

  const handleFindSimilarClick = () => {
    setSearchingSimilar(true);
    const result = findSimilarItemsFromStorage(activeItem, {
      targetType: isFound ? "lost" : "found",
    });
    setSimilarResult({
      hasSearched: true,
      matches: result.matches,
      totalCandidatesAvailable: result.totalCandidatesAvailable,
    });
    setSearchingSimilar(false);
    setTimeout(() => {
      similarSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 50);
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
    if (!reportReason.trim() || reportReason.trim().length < 5) {
      setFeedback({
        type: "error",
        text: "Please describe why this listing or user seems suspicious.",
      });
      return;
    }

    setSubmitting(true);
    try {
      await submitModerationReport({
        targetType: "item",
        targetId: activeItem.id,
        itemId: activeItem.id,
        itemName: activeItem.itemName,
        reportedUserId: activeItem.ownerId || "",
        reason: reportReason,
      });
      setFeedback({
        type: "success",
        text: "✅ Thank you. Your report has been sent to Campus Admins for review.",
      });
      showToast("🚩 Suspicious report submitted to Admin.");
      closeTimerRef.current = setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Failed to submit report." });
      setSubmitting(false);
    }
  };

  const handleResolveClick = async () => {
    setResolving(true);
    try {
      await markItemResolved(activeItem.id);
      showToast(`✅ "${activeItem.itemName}" has been marked as Resolved!`);
      onClose();
    } catch (err) {
      showToast(err.message || "Failed to mark as resolved.", "error");
      setResolving(false);
    }
  };

  const handleDeleteClick = async () => {
    setDeleting(true);
    try {
      await onDeleteConfirm(activeItem);
      onClose();
      showToast(`🗑️ Report for "${activeItem.itemName}" has been deleted.`);
    } catch (err) {
      showToast(err.message || "Unauthorized action.", "error");
      setDeleting(false);
    }
  };

  return (
    <div
      className="detail-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="modal-box">
        <div className="modal-header">
          <h3 id="modal-title">{modalTitle}</h3>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close modal"
            onClick={onClose}
          >
            &times;
          </button>
        </div>

        <div className="modal-body-content">
          {inspectedMatch && (
            <button
              type="button"
              className="similar-back-btn"
              onClick={() => {
                setInspectedMatch(null);
                onModeChange("view");
              }}
            >
              ← Back to {item?.itemName || "Lost Item"}
            </button>
          )}

          {mode === "view" && (
            <div className="modal-item-info">
              <div className="modal-privacy-note">
                🔒 For campus security, exact brand/serial details, private photos,
                and personal contact information remain protected for authorized
                owners and college staff.
              </div>

              <table className="modal-table">
                <tbody>
                  <tr>
                    <th>Generic Item Name</th>
                    <td>{activeItem.itemName}</td>
                  </tr>
                  <tr>
                    <th>Category</th>
                    <td>{categoryLabel}</td>
                  </tr>
                  <tr>
                    <th>Status</th>
                    <td>
                      <span
                        className={`inline-status-pill ${getStatusBadgeClass(
                          statusLabel
                        )}`}
                      >
                        {statusLabel}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <th>{isFound ? "Approx. Location Found" : "Approx. Location Lost"}</th>
                    <td>{activeItem.location}</td>
                  </tr>
                  <tr>
                    <th>{isFound ? "Date Found" : "Date Lost"}</th>
                    <td>{dateLabel}</td>
                  </tr>
                  {activeItem.time && (
                    <tr>
                      <th>Approx. Time</th>
                      <td>{activeItem.time}</td>
                    </tr>
                  )}
                  <tr>
                    <th>Basic Description</th>
                    <td>{activeItem.description}</td>
                  </tr>
                </tbody>
              </table>

              {!isFound && !inspectedMatch && (
                <>
                  <div className="similar-finder-bar compact">
                    <div className="similar-finder-bar-text">
                      <strong>Similar Item Finder</strong>
                      <p>Search active found items for possible matches.</p>
                    </div>
                    <button
                      type="button"
                      className="find-similar-btn"
                      disabled={searchingSimilar}
                      onClick={handleFindSimilarClick}
                    >
                      {searchingSimilar ? "Searching..." : "Find Similar Items"}
                    </button>
                  </div>

                  <div ref={similarSectionRef}>
                    <SimilarItemsSection
                      compact
                      matches={similarResult.matches}
                      totalCandidatesAvailable={similarResult.totalCandidatesAvailable}
                      targetType="found"
                      loading={searchingSimilar}
                      hasSearched={similarResult.hasSearched}
                      onViewDetails={(matchedItem) => {
                        setInspectedMatch(matchedItem);
                        onModeChange("view");
                      }}
                    />
                  </div>
                </>
              )}

              {/* Authorized Private Section: Owner or Admin ONLY */}
              {canAccessPrivate && (
                <div className="modal-private-box">
                  <h4>🔐 Private Verification &amp; Contact Details (Owner / Admin Only)</h4>
                  {loadingPrivate ? (
                    <p className="muted-small">Loading private details...</p>
                  ) : privateDetails ? (
                    <>
                      {privateDetails.privateImageUrl && (
                        <img
                          src={privateDetails.privateImageUrl}
                          alt="Private item verification"
                          className="modal-img"
                          style={{ marginTop: "10px" }}
                        />
                      )}
                      <table className="modal-table">
                        <tbody>
                          {privateDetails.exactBrandModel && (
                            <tr>
                              <th>Exact Brand / Model</th>
                              <td>{privateDetails.exactBrandModel}</td>
                            </tr>
                          )}
                          {privateDetails.serialNumber && (
                            <tr>
                              <th>Serial / ID Number</th>
                              <td>{privateDetails.serialNumber}</td>
                            </tr>
                          )}
                          {privateDetails.identifyingMarks && (
                            <tr>
                              <th>Identifying Marks</th>
                              <td>{privateDetails.identifyingMarks}</td>
                            </tr>
                          )}
                          {privateDetails.privateDescription && (
                            <tr>
                              <th>Private Notes</th>
                              <td>{privateDetails.privateDescription}</td>
                            </tr>
                          )}
                          <tr>
                            <th>Reporter Name</th>
                            <td>{privateDetails.contactName || "N/A"}</td>
                          </tr>
                          <tr>
                            <th>Reporter Email</th>
                            <td>{privateDetails.contactEmail || "N/A"}</td>
                          </tr>
                          <tr>
                            <th>Reporter Phone</th>
                            <td>{privateDetails.contactPhone || "N/A"}</td>
                          </tr>
                        </tbody>
                      </table>
                    </>
                  ) : (
                    <p className="muted-small">No private details recorded.</p>
                  )}
                </div>
              )}

              <div className="modal-actions-row">
                {!activeIsOwner && (
                  <button
                    type="button"
                    className="modal-secondary-btn"
                    onClick={() => onModeChange("report")}
                  >
                    🚩 Report Suspicious
                  </button>
                )}

                {(activeIsOwner || isAdmin) && !isResolved && (
                  <button
                    type="button"
                    className="modal-primary-btn resolve-action-btn"
                    disabled={resolving}
                    onClick={handleResolveClick}
                  >
                    {resolving ? "Resolving..." : "✅ Mark as Resolved"}
                  </button>
                )}

                {(activeIsOwner || isAdmin) && (
                  <button
                    type="button"
                    className="delete-btn"
                    style={{ flex: 1 }}
                    onClick={() => onModeChange("delete")}
                  >
                    🗑️ Delete Report
                  </button>
                )}
              </div>
            </div>
          )}

          {mode === "report" && (
            <form onSubmit={handleReportSubmit} className="report-modal-form">
              <p style={{ fontSize: "14px", color: "#475569", marginBottom: "14px" }}>
                Help keep the campus portal safe. Report fake, spam, or suspicious
                listings for review by college staff.
              </p>
              <div className="report-field">
                <label htmlFor="moderation-reason">
                  Reason for Reporting <span>*</span>
                </label>
                <textarea
                  id="moderation-reason"
                  rows="4"
                  required
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Explain why this listing or user is suspicious..."
                />
              </div>

              {feedback.text && (
                <div
                  className={
                    feedback.type === "success"
                      ? "success-message"
                      : "error-message"
                  }
                >
                  {feedback.text}
                </div>
              )}

              <div className="modal-actions-row">
                <button
                  type="button"
                  className="modal-secondary-btn"
                  onClick={() => onModeChange("view")}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="modal-primary-btn"
                >
                  {submitting ? "Submitting..." : "Submit Report to Admin"}
                </button>
              </div>
            </form>
          )}

          {mode === "delete" && (
            <div style={{ textAlign: "center", padding: "10px 0" }}>
              <p
                style={{
                  fontSize: "16px",
                  color: "#334155",
                  marginBottom: "12px",
                }}
              >
                Are you sure you want to permanently delete the report for:
                <br />
                <strong style={{ fontSize: "18px", color: "#1e293b" }}>
                  "{activeItem.itemName}"
                </strong>
                ?
              </p>
              <p
                style={{
                  fontSize: "13px",
                  color: "#64748b",
                  marginBottom: "24px",
                }}
              >
                This will remove both the public listing and private verification
                details.
              </p>
              <div
                style={{
                  display: "flex",
                  gap: "12px",
                  justifyContent: "center",
                }}
              >
                <button
                  type="button"
                  className="delete-btn"
                  disabled={deleting}
                  style={{ width: "auto", padding: "10px 24px", fontSize: "14px" }}
                  onClick={handleDeleteClick}
                >
                  {deleting ? "Deleting..." : "Yes, Delete Report"}
                </button>
                <button
                  type="button"
                  className="modal-secondary-btn"
                  style={{ padding: "10px 24px", fontSize: "14px" }}
                  onClick={onClose}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
