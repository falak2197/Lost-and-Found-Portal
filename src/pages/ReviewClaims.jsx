import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import LoadingSpinner from "../components/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import { useItems } from "../context/ItemContext";
import { formatDate, formatDateTime } from "../utils/storage";
import "../styles/portal.css";

export default function ReviewClaims() {
  const { user } = useAuth();
  const {
    allItems,
    incomingClaims,
    loadingClaims,
    getPrivateItemDetails,
    getApprovedClaimantContact,
    reviewClaim,
    markItemResolved,
    showToast,
  } = useItems();

  const [privateMap, setPrivateMap] = useState({});
  const [claimantContactMap, setClaimantContactMap] = useState({});
  const [notesMap, setNotesMap] = useState({});
  const [processingId, setProcessingId] = useState("");
  const [statusFilter, setStatusFilter] = useState("Pending");

  // Load private item details for comparison and claimant contacts for approved claims
  useEffect(() => {
    let active = true;
    async function loadRelatedDetails() {
      const uniqueItemIds = [...new Set(incomingClaims.map((c) => c.itemId))];
      const privResults = {};
      await Promise.all(
        uniqueItemIds.map(async (itemId) => {
          try {
            const priv = await getPrivateItemDetails(itemId);
            if (priv) privResults[itemId] = priv;
          } catch {
            // Ignore
          }
        })
      );

      const approvedClaims = incomingClaims.filter(
        (c) => c.status === "Approved"
      );
      const contactResults = {};
      await Promise.all(
        approvedClaims.map(async (claim) => {
          try {
            const contact = await getApprovedClaimantContact(claim.id);
            if (contact) contactResults[claim.id] = contact;
          } catch {
            // Ignore
          }
        })
      );

      if (active) {
        setPrivateMap(privResults);
        setClaimantContactMap(contactResults);
      }
    }

    if (incomingClaims.length > 0) {
      loadRelatedDetails();
    }
    return () => {
      active = false;
    };
  }, [incomingClaims, getPrivateItemDetails, getApprovedClaimantContact]);

  const filteredClaims =
    statusFilter === "All"
      ? incomingClaims
      : incomingClaims.filter((c) => c.status === statusFilter);

  const handleDecision = async (claim, decision) => {
    setProcessingId(claim.id);
    try {
      await reviewClaim(claim, decision, notesMap[claim.id] || "");
      showToast(
        decision === "Approved"
          ? `✅ Claim approved! Direct contact details unlocked for "${claim.itemName}".`
          : `❌ Claim rejected for "${claim.itemName}".`
      );
    } catch (err) {
      showToast(err.message || "Unable to process claim decision.", "error");
    } finally {
      setProcessingId("");
    }
  };

  const handleResolveItem = async (itemId, itemName) => {
    try {
      await markItemResolved(itemId);
      showToast(`✅ "${itemName}" marked as Resolved and archived.`);
    } catch (err) {
      showToast(err.message || "Failed to mark resolved.", "error");
    }
  };

  return (
    <div className="portal-page">
      <Navbar />

      <section className="portal-hero">
        <div className="portal-hero-content">
          <span className="hero-badge-pill">🔍 Owner Verification Panel</span>
          <h1>Review Ownership Claims</h1>
          <p>
            Compare submitted claims side-by-side with your private verification
            details before approving or rejecting.
          </p>
        </div>
      </section>

      <section className="portal-section">
        <div className="portal-filter-tabs">
          {["Pending", "Approved", "Rejected", "All"].map((tab) => (
            <button
              key={tab}
              type="button"
              className={`tab-pill ${statusFilter === tab ? "active" : ""}`}
              onClick={() => setStatusFilter(tab)}
            >
              {tab} (
              {tab === "All"
                ? incomingClaims.length
                : incomingClaims.filter((c) => c.status === tab).length}
              )
            </button>
          ))}
        </div>

        {loadingClaims ? (
          <LoadingSpinner message="Loading claims for your items..." />
        ) : filteredClaims.length === 0 ? (
          <div className="portal-card empty-state-box">
            <h3>No {statusFilter.toLowerCase()} claims to review</h3>
            <p>
              When a verified student submits an ownership claim on one of your
              reported items, it will appear here for comparison.
            </p>
            <Link to="/profile" className="report-action-pill">
              View My Reported Items
            </Link>
          </div>
        ) : (
          <div className="claims-list">
            {filteredClaims.map((claim) => {
              const priv = privateMap[claim.itemId];
              const itemObj = allItems.find((it) => it.id === claim.itemId);
              const isResolved = itemObj?.status === "Resolved";
              const approvedContact = claimantContactMap[claim.id];
              const isSelfClaim = claim.claimantId === user?.uid;

              return (
                <div key={claim.id} className="portal-card claim-card">
                  <div className="claim-card-top">
                    <div>
                      <span className="type-chip">
                        {claim.itemType === "found" ? "Found Item" : "Lost Item"}
                      </span>
                      <h3>{claim.itemName}</h3>
                      <p className="history-meta">
                        Claimant: <strong>{claim.claimantName}</strong>
                        {claim.claimantStudentId
                          ? ` (${claim.claimantStudentId})`
                          : ""}{" "}
                        {claim.claimantDepartment
                          ? `• ${claim.claimantDepartment}`
                          : ""}{" "}
                        • Submitted {formatDateTime(claim.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`claim-status-pill ${claim.status.toLowerCase()}`}
                    >
                      {claim.status}
                    </span>
                  </div>

                  {/* Side-by-Side Verification Comparison */}
                  <div className="comparison-grid">
                    <div className="comparison-box claimant-box">
                      <h4>📝 Claimant's Submitted Proof</h4>
                      <p>
                        <strong>Brand/Model/Serial:</strong>{" "}
                        {claim.identifyingDetails}
                      </p>
                      <p>
                        <strong>Unique Marks:</strong> {claim.uniqueMarks}
                      </p>
                      <p>
                        <strong>Claimed Date &amp; Location:</strong>{" "}
                        {formatDate(claim.incidentDate)} —{" "}
                        {claim.incidentLocation}
                      </p>
                      {claim.additionalProof && (
                        <p>
                          <strong>Additional Proof:</strong>{" "}
                          {claim.additionalProof}
                        </p>
                      )}
                      {claim.proofImageUrl && (
                        <img
                          src={claim.proofImageUrl}
                          alt="Claimant proof"
                          className="comparison-img"
                        />
                      )}
                    </div>

                    <div className="comparison-box private-box">
                      <h4>🔐 Your Private Item Details</h4>
                      {priv ? (
                        <>
                          <p>
                            <strong>Exact Brand / Model:</strong>{" "}
                            {priv.exactBrandModel || "Not specified"}
                          </p>
                          <p>
                            <strong>Serial / Code:</strong>{" "}
                            {priv.serialNumber || "Not specified"}
                          </p>
                          <p>
                            <strong>Identifying Marks:</strong>{" "}
                            {priv.identifyingMarks || "Not specified"}
                          </p>
                          {priv.privateDescription && (
                            <p>
                              <strong>Private Notes:</strong>{" "}
                              {priv.privateDescription}
                            </p>
                          )}
                          {priv.privateImageUrl && (
                            <img
                              src={priv.privateImageUrl}
                              alt="Private item reference"
                              className="comparison-img"
                            />
                          )}
                        </>
                      ) : (
                        <p className="muted-small">
                          Private details unavailable.
                        </p>
                      )}
                    </div>
                  </div>

                  {claim.status === "Pending" && !isSelfClaim && (
                    <div className="review-action-bar">
                      <input
                        type="text"
                        className="review-note-input"
                        placeholder="Optional verification note (e.g., Pickup location or rejection reason)..."
                        value={notesMap[claim.id] || ""}
                        onChange={(e) =>
                          setNotesMap((prev) => ({
                            ...prev,
                            [claim.id]: e.target.value,
                          }))
                        }
                      />
                      <div className="review-btns">
                        <button
                          type="button"
                          className="small-btn success"
                          disabled={processingId === claim.id}
                          onClick={() => handleDecision(claim, "Approved")}
                        >
                          {processingId === claim.id
                            ? "Processing..."
                            : "✅ Approve Claim"}
                        </button>
                        <button
                          type="button"
                          className="small-btn danger"
                          disabled={processingId === claim.id}
                          onClick={() => handleDecision(claim, "Rejected")}
                        >
                          ❌ Reject Claim
                        </button>
                      </div>
                    </div>
                  )}

                  {claim.status === "Approved" && (
                    <div
                      className="modal-contact-card"
                      style={{ marginTop: "14px", marginBottom: 0 }}
                    >
                      <h4>
                        ✅ Approved Claimant Contact Details (Direct Handover)
                      </h4>
                      {approvedContact ? (
                        <>
                          <p>
                            <strong>Name:</strong> {approvedContact.name || claim.claimantName}
                          </p>
                          <p>
                            <strong>Email:</strong> {approvedContact.email || "N/A"}
                          </p>
                          <p>
                            <strong>Phone:</strong> {approvedContact.phone || "N/A"}
                          </p>
                          <div className="contact-quick-buttons">
                            {approvedContact.phone && (
                              <a
                                href={`tel:${approvedContact.phone}`}
                                className="call-btn"
                              >
                                📞 Call {approvedContact.phone}
                              </a>
                            )}
                            {approvedContact.email && (
                              <a
                                href={`mailto:${approvedContact.email}?subject=${encodeURIComponent(
                                  `Item Handover: ${claim.itemName}`
                                )}`}
                                className="email-btn"
                              >
                                ✉️ Email Claimant
                              </a>
                            )}
                            {!isResolved && (
                              <button
                                type="button"
                                className="resolve-btn"
                                style={{ padding: "9px 16px", borderRadius: "7px" }}
                                onClick={() =>
                                  handleResolveItem(claim.itemId, claim.itemName)
                                }
                              >
                                ✅ Mark Item as Resolved
                              </button>
                            )}
                          </div>
                        </>
                      ) : (
                        <p className="muted-small">
                          Loading approved claimant contact details...
                        </p>
                      )}
                      {isResolved && (
                        <p
                          style={{
                            marginTop: "10px",
                            color: "#065f46",
                            fontWeight: 600,
                          }}
                        >
                          ✅ Item marked as Resolved and archived.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Footer />
    </div>
  );
}
