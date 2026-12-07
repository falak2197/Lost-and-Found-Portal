import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  formatDate,
  getCategoryLabel,
  getStatusBadgeClass,
} from "../utils/storage";
import { processImageFile } from "../utils/imageUtils";
import { validateClaimForm } from "../utils/validation";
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
  const { user, isAdmin } = useAuth();
  const {
    myClaims,
    getPrivateItemDetails,
    submitClaim,
    markItemResolved,
    submitModerationReport,
    showToast,
  } = useItems();

  // Private details fetched ONLY when owner or admin
  const [privateDetails, setPrivateDetails] = useState(null);
  const [loadingPrivate, setLoadingPrivate] = useState(false);

  // Claim form state
  const [identifyingDetails, setIdentifyingDetails] = useState("");
  const [incidentDate, setIncidentDate] = useState("");
  const [incidentLocation, setIncidentLocation] = useState("");
  const [uniqueMarks, setUniqueMarks] = useState("");
  const [additionalProof, setAdditionalProof] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [proofImageFile, setProofImageFile] = useState(null);
  const [proofImageData, setProofImageData] = useState("");

  // Suspicious report form state
  const [reportReason, setReportReason] = useState("");

  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [resolving, setResolving] = useState(false);
  const closeTimerRef = useRef(null);

  const canAccessPrivate = Boolean(item && (isOwner || isAdmin));

  const userClaimForItem = item
    ? myClaims.find((c) => c.itemId === item.id)
    : null;
  const approvedClaim =
    userClaimForItem && userClaimForItem.status === "Approved"
      ? userClaimForItem
      : null;

  useEffect(() => {
    setIdentifyingDetails("");
    setIncidentDate(item?.date || "");
    setIncidentLocation("");
    setUniqueMarks("");
    setAdditionalProof("");
    setContactPhone(user?.phone || "");
    setProofImageFile(null);
    setProofImageData("");
    setReportReason("");
    setFeedback({ type: "", text: "" });
    setSubmitting(false);
    setDeleting(false);
    setResolving(false);
  }, [item, mode, user?.phone]);

  useEffect(() => {
    let active = true;
    async function loadPrivate() {
      if (!item || !canAccessPrivate || mode !== "view") {
        setPrivateDetails(null);
        return;
      }
      setLoadingPrivate(true);
      try {
        const priv = await getPrivateItemDetails(item.id);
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
  }, [item, canAccessPrivate, mode, getPrivateItemDetails]);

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

  if (!item) return null;

  const isFound = (item.type || type) === "found";
  const categoryLabel = getCategoryLabel(item.category);
  const dateLabel = formatDate(item.date);
  const statusLabel = item.status || (isFound ? "Found" : "Lost");
  const isResolved = statusLabel === "Resolved";

  let modalTitle = isFound ? "Found Item Details" : "Lost Item Details";
  if (mode === "claim") {
    modalTitle = `🛡️ Submit Ownership Claim: ${item.itemName}`;
  } else if (mode === "report") {
    modalTitle = `🚩 Report Suspicious Listing`;
  } else if (mode === "delete") {
    modalTitle = "🗑️ Confirm Delete Report";
  }

  const handleProofFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setProofImageFile(null);
      setProofImageData("");
      return;
    }
    try {
      const compressed = await processImageFile(file, 600, 600, 0.78);
      setProofImageFile(file);
      setProofImageData(compressed);
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  const handleClaimSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });

    const validation = validateClaimForm({
      identifyingDetails,
      incidentDate,
      incidentLocation,
      uniqueMarks,
      contactPhone,
    });
    if (!validation.valid) {
      setFeedback({ type: "error", text: validation.error });
      return;
    }

    setSubmitting(true);
    try {
      await submitClaim(item, {
        identifyingDetails,
        incidentDate,
        incidentLocation,
        uniqueMarks,
        additionalProof,
        contactPhone,
        proofImageFile,
        proofImageData,
      });

      setFeedback({
        type: "success",
        text: "✅ Claim submitted! The item owner or campus admin will review your verification details.",
      });
      showToast(`🛡️ Claim submitted for "${item.itemName}"`);
      closeTimerRef.current = setTimeout(() => {
        onClose();
      }, 1600);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.message || "Failed to submit claim.",
      });
      setSubmitting(false);
    }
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
        targetId: item.id,
        itemId: item.id,
        itemName: item.itemName,
        reportedUserId: item.ownerId || "",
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
      await markItemResolved(item.id);
      showToast(`✅ "${item.itemName}" has been marked as Resolved!`);
      onClose();
    } catch (err) {
      showToast(err.message || "Failed to mark as resolved.", "error");
      setResolving(false);
    }
  };

  const handleDeleteClick = async () => {
    setDeleting(true);
    try {
      await onDeleteConfirm(item);
      onClose();
      showToast(`🗑️ Report for "${item.itemName}" has been deleted.`);
    } catch (err) {
      showToast(err.message || "Unauthorized action.", "error");
      setDeleting(false);
    }
  };

  const ownerEmailSubject = encodeURIComponent(
    `Verified Campus Claim Approved: ${item.itemName}`
  );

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
          {mode === "view" && (
            <div className="modal-item-info">
              <div className="modal-privacy-note">
                🔒 For campus security, exact brand/serial details, private photos,
                and contact information are hidden until ownership is verified.
              </div>

              <table className="modal-table">
                <tbody>
                  <tr>
                    <th>Generic Item Name</th>
                    <td>{item.itemName}</td>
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
                    <td>{item.location}</td>
                  </tr>
                  <tr>
                    <th>{isFound ? "Date Found" : "Date Lost"}</th>
                    <td>{dateLabel}</td>
                  </tr>
                  {item.time && (
                    <tr>
                      <th>Approx. Time</th>
                      <td>{item.time}</td>
                    </tr>
                  )}
                  <tr>
                    <th>Basic Description</th>
                    <td>{item.description}</td>
                  </tr>
                </tbody>
              </table>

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

              {/* Approved Claimant Contact Reveal (NO Chat Portal) */}
              {!isOwner && approvedClaim && approvedClaim.ownerContact && (
                <div className="modal-contact-card" style={{ marginTop: "16px" }}>
                  <h4>✅ Claim Approved — Owner / Finder Contact Details</h4>
                  <p>
                    <strong>Name:</strong>{" "}
                    {approvedClaim.ownerContact.name || "Not provided"}
                  </p>
                  <p>
                    <strong>Email:</strong>{" "}
                    {approvedClaim.ownerContact.email || "Not provided"}
                  </p>
                  <p>
                    <strong>Phone:</strong>{" "}
                    {approvedClaim.ownerContact.phone || "Not provided"}
                  </p>
                  <div className="contact-quick-buttons">
                    {approvedClaim.ownerContact.phone && (
                      <a
                        href={`tel:${approvedClaim.ownerContact.phone}`}
                        className="call-btn"
                      >
                        📞 Call {approvedClaim.ownerContact.phone}
                      </a>
                    )}
                    {approvedClaim.ownerContact.email && (
                      <a
                        href={`mailto:${approvedClaim.ownerContact.email}?subject=${ownerEmailSubject}`}
                        className="email-btn"
                      >
                        ✉️ Email {approvedClaim.ownerContact.email}
                      </a>
                    )}
                  </div>
                </div>
              )}

              {!isOwner && userClaimForItem && userClaimForItem.status === "Pending" && (
                <div className="claim-status-banner pending">
                  ⏳ You have a <strong>Pending</strong> claim on this item.{" "}
                  <Link to="/my-claims" onClick={onClose}>
                    View in My Claims
                  </Link>
                </div>
              )}

              {!isOwner && userClaimForItem && userClaimForItem.status === "Rejected" && (
                <div className="claim-status-banner rejected">
                  ❌ Your previous claim for this item was <strong>Rejected</strong>.
                </div>
              )}

              <div className="modal-actions-row">
                {!isOwner && !isResolved && !userClaimForItem?.status?.match(/Pending|Approved/) && (
                  <button
                    type="button"
                    className="modal-primary-btn"
                    onClick={() => onModeChange("claim")}
                  >
                    🛡️ Claim This Item
                  </button>
                )}

                {!isOwner && (
                  <button
                    type="button"
                    className="modal-secondary-btn"
                    onClick={() => onModeChange("report")}
                  >
                    🚩 Report Suspicious
                  </button>
                )}

                {(isOwner || isAdmin) && !isResolved && (
                  <button
                    type="button"
                    className="modal-primary-btn resolve-action-btn"
                    disabled={resolving}
                    onClick={handleResolveClick}
                  >
                    {resolving ? "Resolving..." : "✅ Mark as Resolved"}
                  </button>
                )}

                {(isOwner || isAdmin) && (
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

          {mode === "claim" && (
            <form onSubmit={handleClaimSubmit} className="claim-modal-form">
              <div className="modal-privacy-note">
                🛡️ Prove ownership by entering specific details about this item.
                Your contact information stays private unless your claim is approved.
              </div>

              <div className="claim-field">
                <label htmlFor="claim-identifying">
                  Item-Specific Identifying Details (Brand, Model, Color, Serial){" "}
                  <span>*</span>
                </label>
                <input
                  id="claim-identifying"
                  type="text"
                  required
                  value={identifyingDetails}
                  onChange={(e) => setIdentifyingDetails(e.target.value)}
                  placeholder="e.g., Apple AirPods Pro 2nd Gen, serial ending in K9Q"
                />
              </div>

              <div className="claim-field-row">
                <div className="claim-field">
                  <label htmlFor="claim-date">
                    Approx. Date Lost / Seen <span>*</span>
                  </label>
                  <input
                    id="claim-date"
                    type="date"
                    required
                    value={incidentDate}
                    onChange={(e) => setIncidentDate(e.target.value)}
                  />
                </div>
                <div className="claim-field">
                  <label htmlFor="claim-location">
                    Approx. Campus Location <span>*</span>
                  </label>
                  <input
                    id="claim-location"
                    type="text"
                    required
                    value={incidentLocation}
                    onChange={(e) => setIncidentLocation(e.target.value)}
                    placeholder="e.g., Central Library 2nd floor table 4"
                  />
                </div>
              </div>

              <div className="claim-field">
                <label htmlFor="claim-marks">
                  Unique Identifying Marks / Scratches / Contents <span>*</span>
                </label>
                <textarea
                  id="claim-marks"
                  rows="3"
                  required
                  value={uniqueMarks}
                  onChange={(e) => setUniqueMarks(e.target.value)}
                  placeholder="Describe stickers, scratches, engravings, wallpaper, or items inside..."
                />
              </div>

              <div className="claim-field">
                <label htmlFor="claim-proof">
                  Additional Proof (Receipt, Photo ID match, Notes)
                </label>
                <textarea
                  id="claim-proof"
                  rows="2"
                  value={additionalProof}
                  onChange={(e) => setAdditionalProof(e.target.value)}
                  placeholder="Any extra proof that confirms ownership..."
                />
              </div>

              <div className="claim-field-row">
                <div className="claim-field">
                  <label htmlFor="claim-phone">
                    Your Contact Phone (Shared only if approved) <span>*</span>
                  </label>
                  <input
                    id="claim-phone"
                    type="tel"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="Enter your phone number"
                  />
                </div>
                <div className="claim-field">
                  <label htmlFor="claim-proof-img">
                    Proof Photo (Optional)
                  </label>
                  <input
                    id="claim-proof-img"
                    type="file"
                    accept="image/*"
                    onChange={handleProofFileChange}
                  />
                </div>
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
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="modal-primary-btn"
                >
                  {submitting ? "Submitting Claim..." : "Submit Ownership Claim"}
                </button>
              </div>
            </form>
          )}

          {mode === "report" && (
            <form onSubmit={handleReportSubmit} className="claim-modal-form">
              <p style={{ fontSize: "14px", color: "#475569", marginBottom: "14px" }}>
                Help keep the campus portal safe. Report fake, spam, or suspicious
                listings for review by college staff.
              </p>
              <div className="claim-field">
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
                  "{item.itemName}"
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
