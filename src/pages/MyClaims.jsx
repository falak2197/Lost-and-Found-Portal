import { useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import LoadingSpinner from "../components/LoadingSpinner";
import { useItems } from "../context/ItemContext";
import {
  formatDate,
  formatDateTime,
  getCategoryLabel,
} from "../utils/storage";
import "../styles/portal.css";

export default function MyClaims() {
  const { myClaims, loadingClaims } = useItems();
  const [statusFilter, setStatusFilter] = useState("All");

  const filteredClaims =
    statusFilter === "All"
      ? myClaims
      : myClaims.filter((c) => c.status === statusFilter);

  return (
    <div className="portal-page">
      <Navbar />

      <section className="portal-hero">
        <div className="portal-hero-content">
          <span className="hero-badge-pill">🛡️ Ownership Verification Tracker</span>
          <h1>My Submitted Claims</h1>
          <p>
            Track the status of your ownership claims. Contact details are
            shared only after your claim is verified and approved.
          </p>
        </div>
      </section>

      <section className="portal-section">
        <div className="portal-filter-tabs">
          {["All", "Pending", "Approved", "Rejected"].map((tab) => (
            <button
              key={tab}
              type="button"
              className={`tab-pill ${statusFilter === tab ? "active" : ""}`}
              onClick={() => setStatusFilter(tab)}
            >
              {tab} (
              {tab === "All"
                ? myClaims.length
                : myClaims.filter((c) => c.status === tab).length}
              )
            </button>
          ))}
        </div>

        {loadingClaims ? (
          <LoadingSpinner message="Loading your submitted claims..." />
        ) : filteredClaims.length === 0 ? (
          <div className="portal-card empty-state-box">
            <h3>No claims found</h3>
            <p>
              Browse active Lost &amp; Found listings and click{" "}
              <strong>"Claim Item"</strong> when you spot a matching item.
            </p>
            <div className="quick-nav-actions" style={{ justifyContent: "center" }}>
              <Link to="/found-items" className="report-action-pill">
                Browse Found Items
              </Link>
              <Link to="/lost-items" className="report-action-pill secondary">
                Browse Lost Items
              </Link>
            </div>
          </div>
        ) : (
          <div className="claims-list">
            {filteredClaims.map((claim) => {
              const isApproved = claim.status === "Approved";
              const isRejected = claim.status === "Rejected";

              return (
                <div key={claim.id} className="portal-card claim-card">
                  <div className="claim-card-top">
                    <div>
                      <span className="type-chip">
                        {claim.itemType === "found" ? "Found Item" : "Lost Item"}
                      </span>
                      <h3>{claim.itemName}</h3>
                      <p className="history-meta">
                        {getCategoryLabel(claim.itemCategory)} •{" "}
                        {claim.itemLocation} • Submitted{" "}
                        {formatDateTime(claim.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`claim-status-pill ${claim.status.toLowerCase()}`}
                    >
                      {claim.status}
                    </span>
                  </div>

                  <div className="claim-details-grid">
                    <div>
                      <strong>Your Identifying Details</strong>
                      <p>{claim.identifyingDetails}</p>
                    </div>
                    <div>
                      <strong>Unique Marks / Contents</strong>
                      <p>{claim.uniqueMarks}</p>
                    </div>
                    <div>
                      <strong>Incident Date &amp; Location</strong>
                      <p>
                        {formatDate(claim.incidentDate)} — {claim.incidentLocation}
                      </p>
                    </div>
                    {claim.additionalProof && (
                      <div>
                        <strong>Additional Proof</strong>
                        <p>{claim.additionalProof}</p>
                      </div>
                    )}
                  </div>

                  {claim.status === "Pending" && (
                    <div className="claim-status-banner pending">
                      ⏳ Pending review by the item owner or authorized college
                      staff. Private owner details remain hidden until verified.
                    </div>
                  )}

                  {isRejected && (
                    <div className="claim-status-banner rejected">
                      ❌ Your ownership claim was rejected.
                      {claim.reviewNote ? ` Note: ${claim.reviewNote}` : ""} Private
                      owner contact and verification answers remain protected.
                    </div>
                  )}

                  {isApproved && claim.ownerContact && (
                    <div className="modal-contact-card" style={{ marginTop: "14px", marginBottom: 0 }}>
                      <h4>
                        ✅ Ownership Approved — Contact{" "}
                        {claim.itemType === "found" ? "Finder" : "Owner"} Directly
                      </h4>
                      <p>
                        <strong>Name:</strong> {claim.ownerContact.name || "N/A"}
                      </p>
                      <p>
                        <strong>Email:</strong> {claim.ownerContact.email || "N/A"}
                      </p>
                      <p>
                        <strong>Phone:</strong> {claim.ownerContact.phone || "N/A"}
                      </p>
                      {claim.reviewNote && (
                        <p>
                          <strong>Reviewer Note:</strong> {claim.reviewNote}
                        </p>
                      )}
                      <div className="contact-quick-buttons">
                        {claim.ownerContact.phone && (
                          <a
                            href={`tel:${claim.ownerContact.phone}`}
                            className="call-btn"
                          >
                            📞 Call {claim.ownerContact.phone}
                          </a>
                        )}
                        {claim.ownerContact.email && (
                          <a
                            href={`mailto:${claim.ownerContact.email}?subject=${encodeURIComponent(
                              `Campus Lost & Found Claim Approved: ${claim.itemName}`
                            )}`}
                            className="email-btn"
                          >
                            ✉️ Email {claim.ownerContact.email}
                          </a>
                        )}
                      </div>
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
