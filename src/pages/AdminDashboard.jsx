import { useState, useEffect, useCallback } from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ItemDetailsModal from "../components/ItemDetailsModal";
import LoadingSpinner from "../components/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import { useItems } from "../context/ItemContext";
import {
  formatDate,
  formatDateTime,
  getCategoryLabel,
  getStatusBadgeClass,
} from "../utils/storage";
import "../styles/portal.css";

export default function AdminDashboard() {
  const { user } = useAuth();
  const {
    fetchAdminData,
    reviewClaim,
    markItemResolved,
    deleteItem,
    toggleUserSuspension,
    updateModerationReport,
    getPrivateItemDetails,
    showToast,
  } = useItems();

  const [activeTab, setActiveTab] = useState("claims");
  const [loading, setLoading] = useState(true);
  const [adminData, setAdminData] = useState({
    students: [],
    items: [],
    claims: [],
    moderationReports: [],
    contactMessages: [],
  });
  const [privateDetailsCache, setPrivateDetailsCache] = useState({});
  const [selectedItem, setSelectedItem] = useState(null);
  const [modalMode, setModalMode] = useState("view");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminData();
      setAdminData(data);
    } catch (err) {
      showToast(err.message || "Failed to load admin dashboard.", "error");
    } finally {
      setLoading(false);
    }
  }, [fetchAdminData, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleLoadPrivateForClaim = async (itemId) => {
    if (privateDetailsCache[itemId]) return;
    try {
      const priv = await getPrivateItemDetails(itemId);
      setPrivateDetailsCache((prev) => ({
        ...prev,
        [itemId]: priv || { empty: true },
      }));
    } catch (err) {
      showToast(err.message || "Cannot load private item details.", "error");
    }
  };

  const handleClaimDecision = async (claim, decision) => {
    try {
      await reviewClaim(claim, decision, "Reviewed by College Staff Admin");
      showToast(`Claim ${decision.toLowerCase()} by admin.`);
      await loadAll();
    } catch (err) {
      showToast(err.message || "Failed to update claim.", "error");
    }
  };

  const handleResolveItem = async (itemId) => {
    try {
      await markItemResolved(itemId);
      showToast("✅ Item marked as Resolved.");
      await loadAll();
    } catch (err) {
      showToast(err.message || "Failed to resolve item.", "error");
    }
  };

  const handleDeleteReport = async (item) => {
    await deleteItem(item.id);
    await loadAll();
  };

  const handleToggleSuspend = async (student) => {
    try {
      const nextState = !student.suspended;
      await toggleUserSuspension(student.uid || student.id, nextState);
      showToast(
        nextState
          ? `🚫 Suspended ${student.name}`
          : `✅ Reactivated ${student.name}`
      );
      await loadAll();
    } catch (err) {
      showToast(err.message || "Failed to update user status.", "error");
    }
  };

  const handleModerationAction = async (report, newStatus, flagValue = null) => {
    try {
      await updateModerationReport(
        report.id,
        newStatus,
        report.itemId || "",
        flagValue
      );
      showToast(`Moderation report updated to "${newStatus}".`);
      await loadAll();
    } catch (err) {
      showToast(err.message || "Failed to update moderation report.", "error");
    }
  };

  const activeItemsCount = adminData.items.filter(
    (i) => i.status !== "Resolved"
  ).length;
  const resolvedItemsCount = adminData.items.filter(
    (i) => i.status === "Resolved"
  ).length;
  const pendingClaimsCount = adminData.claims.filter(
    (c) => c.status === "Pending"
  ).length;
  const openFlagsCount = adminData.moderationReports.filter(
    (r) => r.status === "Open"
  ).length;

  return (
    <div className="portal-page">
      <Navbar />

      <section className="portal-hero">
        <div className="portal-hero-content">
          <span className="hero-badge-pill">🛡️ College Staff Admin Panel</span>
          <h1>Campus Admin Dashboard</h1>
          <p>
            Manage verified student accounts, review ownership claims, inspect
            suspicious reports, and oversee resolved items.
          </p>
        </div>
      </section>

      <section className="portal-section">
        <div className="admin-stats-grid">
          <div className="admin-stat-card">
            <strong>{adminData.students.length}</strong>
            <span>Verified Accounts</span>
          </div>
          <div className="admin-stat-card">
            <strong>{activeItemsCount}</strong>
            <span>Active Reports</span>
          </div>
          <div className="admin-stat-card">
            <strong>{resolvedItemsCount}</strong>
            <span>Resolved Items</span>
          </div>
          <div className="admin-stat-card">
            <strong>{pendingClaimsCount}</strong>
            <span>Pending Claims</span>
          </div>
          <div className="admin-stat-card">
            <strong>{openFlagsCount}</strong>
            <span>Open Flags</span>
          </div>
        </div>

        <div className="portal-filter-tabs">
          <button
            type="button"
            className={`tab-pill ${activeTab === "claims" ? "active" : ""}`}
            onClick={() => setActiveTab("claims")}
          >
            Ownership Claims ({adminData.claims.length})
          </button>
          <button
            type="button"
            className={`tab-pill ${activeTab === "items" ? "active" : ""}`}
            onClick={() => setActiveTab("items")}
          >
            All &amp; Resolved Reports ({adminData.items.length})
          </button>
          <button
            type="button"
            className={`tab-pill ${activeTab === "flags" ? "active" : ""}`}
            onClick={() => setActiveTab("flags")}
          >
            Suspicious Reports ({openFlagsCount} open)
          </button>
          <button
            type="button"
            className={`tab-pill ${activeTab === "students" ? "active" : ""}`}
            onClick={() => setActiveTab("students")}
          >
            Student Accounts ({adminData.students.length})
          </button>
          <button
            type="button"
            className={`tab-pill ${activeTab === "messages" ? "active" : ""}`}
            onClick={() => setActiveTab("messages")}
          >
            Helpdesk Messages ({adminData.contactMessages.length})
          </button>
        </div>

        {loading ? (
          <LoadingSpinner message="Loading campus admin records..." />
        ) : (
          <>
            {/* TAB 1: OWNERSHIP CLAIMS */}
            {activeTab === "claims" && (
              <div className="claims-list">
                {adminData.claims.length === 0 ? (
                  <div className="portal-card empty-state-box">
                    <p>No ownership claims recorded yet.</p>
                  </div>
                ) : (
                  adminData.claims.map((claim) => {
                    const priv = privateDetailsCache[claim.itemId];
                    const isSelf = claim.claimantId === user?.uid;

                    return (
                      <div key={claim.id} className="portal-card claim-card">
                        <div className="claim-card-top">
                          <div>
                            <span className="type-chip">
                              {claim.itemType === "found"
                                ? "Found Item"
                                : "Lost Item"}
                            </span>
                            <h3>{claim.itemName}</h3>
                            <p className="history-meta">
                              Claimant: <strong>{claim.claimantName}</strong> (
                              {claim.claimantStudentId || "No ID"}) •{" "}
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
                            <strong>Claimant Identifying Details</strong>
                            <p>{claim.identifyingDetails}</p>
                          </div>
                          <div>
                            <strong>Unique Marks</strong>
                            <p>{claim.uniqueMarks}</p>
                          </div>
                          <div>
                            <strong>Incident Date &amp; Location</strong>
                            <p>
                              {formatDate(claim.incidentDate)} —{" "}
                              {claim.incidentLocation}
                            </p>
                          </div>
                          <div>
                            <strong>Private Reference Comparison</strong>
                            {priv ? (
                              priv.empty ? (
                                <p>No private details stored.</p>
                              ) : (
                                <p>
                                  Brand: {priv.exactBrandModel || "N/A"} |
                                  Serial: {priv.serialNumber || "N/A"} | Marks:{" "}
                                  {priv.identifyingMarks || "N/A"}
                                </p>
                              )
                            ) : (
                              <button
                                type="button"
                                className="small-btn primary"
                                onClick={() =>
                                  handleLoadPrivateForClaim(claim.itemId)
                                }
                              >
                                🔐 Load Private Item Details
                              </button>
                            )}
                          </div>
                        </div>

                        {claim.status === "Pending" && !isSelf && (
                          <div className="review-btns" style={{ marginTop: "12px" }}>
                            <button
                              type="button"
                              className="small-btn success"
                              onClick={() =>
                                handleClaimDecision(claim, "Approved")
                              }
                            >
                              ✅ Approve Claim
                            </button>
                            <button
                              type="button"
                              className="small-btn danger"
                              onClick={() =>
                                handleClaimDecision(claim, "Rejected")
                              }
                            >
                              ❌ Reject Claim
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* TAB 2: MANAGE REPORTS & RESOLVED ITEMS */}
            {activeTab === "items" && (
              <div className="portal-card">
                <div className="history-list">
                  {adminData.items.map((item) => (
                    <div key={item.id} className="history-item-row">
                      <div className="history-item-info">
                        <div className="history-title-line">
                          <strong>{item.itemName}</strong>
                          <span className="type-chip">
                            {item.type === "found" ? "Found" : "Lost"}
                          </span>
                          <span
                            className={`inline-status-pill ${getStatusBadgeClass(
                              item.status
                            )}`}
                          >
                            {item.status}
                          </span>
                          {item.flagged && (
                            <span className="flag-chip">🚩 Flagged</span>
                          )}
                        </div>
                        <p className="history-meta">
                          {getCategoryLabel(item.category)} • {item.location} •{" "}
                          {formatDate(item.date)}
                        </p>
                      </div>
                      <div className="history-item-actions">
                        <button
                          type="button"
                          className="small-btn primary"
                          onClick={() => {
                            setSelectedItem(item);
                            setModalMode("view");
                          }}
                        >
                          Inspect Private
                        </button>
                        {item.status !== "Resolved" && (
                          <button
                            type="button"
                            className="small-btn success"
                            onClick={() => handleResolveItem(item.id)}
                          >
                            Mark Resolved
                          </button>
                        )}
                        <button
                          type="button"
                          className="small-btn danger"
                          onClick={() => {
                            setSelectedItem(item);
                            setModalMode("delete");
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: SUSPICIOUS REPORTS / REPORTED USERS */}
            {activeTab === "flags" && (
              <div className="portal-card">
                {adminData.moderationReports.length === 0 ? (
                  <div className="empty-state-box">
                    <p>No suspicious listings or user reports submitted.</p>
                  </div>
                ) : (
                  <div className="history-list">
                    {adminData.moderationReports.map((rep) => (
                      <div key={rep.id} className="history-item-row">
                        <div className="history-item-info">
                          <div className="history-title-line">
                            <strong>{rep.itemName || rep.targetId}</strong>
                            <span className="type-chip">{rep.status}</span>
                          </div>
                          <p className="history-meta">
                            Reason: {rep.reason} • Reported by:{" "}
                            {rep.reporterEmail || rep.reportedBy} •{" "}
                            {formatDateTime(rep.createdAt)}
                          </p>
                        </div>
                        <div className="history-item-actions">
                          <button
                            type="button"
                            className="small-btn primary"
                            onClick={() =>
                              handleModerationAction(rep, "Reviewed", true)
                            }
                          >
                            🚩 Flag Listing
                          </button>
                          <button
                            type="button"
                            className="small-btn success"
                            onClick={() =>
                              handleModerationAction(rep, "Dismissed", false)
                            }
                          >
                            Dismiss
                          </button>
                          {rep.reportedUserId && (
                            <button
                              type="button"
                              className="small-btn danger"
                              onClick={() => {
                                const targetStudent = adminData.students.find(
                                  (s) =>
                                    (s.uid || s.id) === rep.reportedUserId
                                );
                                if (targetStudent) {
                                  handleToggleSuspend(targetStudent);
                                }
                              }}
                            >
                              Suspend Owner
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: STUDENT ACCOUNTS */}
            {activeTab === "students" && (
              <div className="portal-card table-scroll">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Student Name</th>
                      <th>College Email</th>
                      <th>Student ID</th>
                      <th>Dept / Year</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminData.students.map((st) => (
                      <tr key={st.uid || st.id}>
                        <td>{st.name}</td>
                        <td>{st.email}</td>
                        <td>{st.studentId || "—"}</td>
                        <td>
                          {st.department || "—"} ({st.year || "—"})
                        </td>
                        <td style={{ textTransform: "capitalize" }}>
                          {st.role || "student"}
                        </td>
                        <td>
                          <span
                            className={`claim-status-pill ${
                              st.suspended ? "rejected" : "approved"
                            }`}
                          >
                            {st.suspended ? "Suspended" : "Active"}
                          </span>
                        </td>
                        <td>
                          {st.uid !== user?.uid && (
                            <button
                              type="button"
                              className={`small-btn ${
                                st.suspended ? "success" : "danger"
                              }`}
                              onClick={() => handleToggleSuspend(st)}
                            >
                              {st.suspended ? "Unsuspend" : "Suspend"}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB 5: HELPDESK MESSAGES */}
            {activeTab === "messages" && (
              <div className="portal-card">
                {adminData.contactMessages.length === 0 ? (
                  <div className="empty-state-box">
                    <p>No helpdesk contact messages yet.</p>
                  </div>
                ) : (
                  <div className="history-list">
                    {adminData.contactMessages.map((msg) => (
                      <div key={msg.id} className="history-item-row">
                        <div className="history-item-info">
                          <strong>{msg.subject}</strong>
                          <p className="history-meta">
                            From: {msg.name} ({msg.email}) •{" "}
                            {formatDateTime(msg.createdAt || msg.sentAt)}
                          </p>
                          <p style={{ fontSize: "13px", marginTop: "6px" }}>
                            {msg.message}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>

      <ItemDetailsModal
        item={selectedItem}
        type={selectedItem?.type || "lost"}
        mode={modalMode}
        isOwner={true}
        onModeChange={setModalMode}
        onClose={() => {
          setSelectedItem(null);
          setModalMode("view");
        }}
        onDeleteConfirm={handleDeleteReport}
      />

      <Footer />
    </div>
  );
}
