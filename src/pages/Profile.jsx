import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import LoadError from "../components/LoadError";
import ItemDetailsModal from "../components/ItemDetailsModal";
import LoadingSpinner from "../components/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import { useItems } from "../context/ItemContext";
import {
  formatDate,
  getCategoryLabel,
  getStatusBadgeClass,
} from "../utils/storage";
import "../styles/portal.css";
import { isValidPhone } from "../utils/validation";

export default function Profile() {
  const { user, isAdmin, updateUserProfile } = useAuth();
  const {
    myItems,
    claims,
    loadingItems,
    itemsError,
    markItemResolved,
    deleteItem,
    showToast,
  } = useItems();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [studentId, setStudentId] = useState(user?.studentId || "");
  const [department, setDepartment] = useState(user?.department || "");
  const [year, setYear] = useState(user?.year || "");
  const [saving, setSaving] = useState(false);

  const [selectedItem, setSelectedItem] = useState(null);
  const [modalMode, setModalMode] = useState("view");

  useEffect(() => {
    if (user && !editing) {
      setName(user.name || "");
      setPhone(user.phone || "");
      setStudentId(user.studentId || "");
      setDepartment(user.department || "");
      setYear(user.year || "");
    }
  }, [user, editing]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!name.trim() || !isValidPhone(phone)) {
      showToast("Name and a valid phone number are required.", "error");
      return;
    }
    setSaving(true);
    try {
      await updateUserProfile({ name, phone, studentId, department, year });
      showToast("✅ Student profile updated.");
      setEditing(false);
    } catch (err) {
      showToast(err.message || "Failed to update profile.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleResolve = async (item) => {
    try {
      await markItemResolved(item.id);
      showToast(`✅ "${item.itemName}" marked as Resolved!`);
    } catch (err) {
      showToast(err.message || "Failed to mark resolved.", "error");
    }
  };

  const resolvedCount = myItems.filter((i) => i.status === "Resolved").length;
  const activeCount = myItems.length - resolvedCount;
  const lostCount = myItems.filter((i) => i.type === "lost").length;
  const foundCount = myItems.filter((i) => i.type === "found").length;

  return (
    <div className="portal-page">
      <Navbar />
      <main id="content" tabIndex={-1}>

      <section className="portal-hero">
        <div className="portal-hero-content">
          <span className="hero-badge-pill">
            {isAdmin ? "🛡️ Admin" : "Student"}
          </span>
          <h1>My Profile</h1>
          <p>
            Manage your student details and view your full Lost &amp; Found
            report history, including resolved items.
          </p>
        </div>
      </section>

      <section className="portal-section">
        <div className="profile-grid">
          {/* Student Details Card */}
          <div className="portal-card">
            <div className="portal-card-header">
              <h2>Student Details (Private)</h2>
              <button
                type="button"
                className="modal-secondary-btn"
                style={{ padding: "7px 14px", fontSize: "13px" }}
                onClick={() => setEditing((prev) => !prev)}
              >
                {editing ? "Cancel" : "✏️ Edit Profile"}
              </button>
            </div>

            {!editing ? (
              <div className="profile-details-list">
                <div className="profile-row">
                  <span>Full Name</span>
                  <strong>{user?.name || "N/A"}</strong>
                </div>
                <div className="profile-row">
                  <span>Email Address</span>
                  <strong>
                    {user?.email || "N/A"}{" "}
                  </strong>
                </div>
                <div className="profile-row">
                  <span>Student ID / Roll No.</span>
                  <strong>{user?.studentId || "Not set"}</strong>
                </div>
                <div className="profile-row">
                  <span>Department</span>
                  <strong>{user?.department || "Not set"}</strong>
                </div>
                <div className="profile-row">
                  <span>Academic Year</span>
                  <strong>{user?.year || "Not set"}</strong>
                </div>
                <div className="profile-row">
                  <span>Private Phone</span>
                  <strong>{user?.phone || "Not set"}</strong>
                </div>
                <div className="profile-row">
                  <span>Account Role</span>
                  <strong style={{ textTransform: "capitalize" }}>
                    {user?.role || "student"}
                  </strong>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveProfile} className="portal-inline-form">
                <label>
                  Full Name
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Student ID / Roll No.
                  <input
                    type="text"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                  />
                </label>
                <label>
                  Department
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                  />
                </label>
                <label>
                  Academic Year
                  <input
                    type="text"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                  />
                </label>
                <label>
                  Phone Number (Private)
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </label>
                <button
                  type="submit"
                  className="modal-primary-btn"
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save Profile"}
                </button>
              </form>
            )}
          </div>

          {/* Activity Summary Card */}
          <div className="portal-card">
            <div className="portal-card-header">
              <h2>Campus Activity Summary</h2>
            </div>
            <div className="stats-mini-grid">
              <div className="stat-mini-box">
                <strong>{myItems.length}</strong>
                <span>Total Reports</span>
              </div>
              <div className="stat-mini-box">
                <strong>{activeCount}</strong>
                <span>Active Reports</span>
              </div>
              <div className="stat-mini-box">
                <strong>{lostCount} / {foundCount}</strong>
                <span>Lost / Found</span>
              </div>
              <div className="stat-mini-box">
                <strong>{resolvedCount}</strong>
                <span>Resolved Items</span>
              </div>
            </div>

            <div className="quick-nav-actions">
              <Link to="/report-lost" className="report-action-pill">
                + Report Lost Item
              </Link>
              <Link to="/report-found" className="report-action-pill secondary">
                + Report Found Item
              </Link>
              <Link to="/lost-items" className="report-action-pill secondary">
                Browse Lost Items
              </Link>
              <Link to="/found-items" className="report-action-pill secondary">
                Browse Found Items
              </Link>
            </div>
          </div>
        </div>

        {!loadingItems && !itemsError && claims.some(c => c.claimantId === user?.uid) && (
          <section className="portal-card">
            <h2>My ownership claims</h2>
            {claims.filter(c => c.claimantId === user?.uid).map(c => (
              <p key={c.id}>{c.itemName} - {c.status}{c.note && " - " + c.note}</p>
            ))}
          </section>
        )}

        {/* Report History (Active + Resolved) */}
        <div className="portal-card" style={{ marginTop: "28px" }}>
          <div className="portal-card-header">
            <div>
              <h2>My Report History (Active &amp; Resolved)</h2>
              <p className="muted-subtitle">
                Items marked as Resolved are hidden from active campus listings
                but remain archived here.
              </p>
            </div>
          </div>

          {loadingItems ? (
            <LoadingSpinner message="Loading your report history..." />
          ) : itemsError ? <LoadError /> : myItems.length === 0 ? (
            <div className="empty-state-box">
              <p>You haven't reported any lost or found items yet.</p>
            </div>
          ) : (
            <div className="history-list">
              {myItems.map((item) => {
                const isResolved = item.status === "Resolved";
                return (
                  <div key={item.id} className="history-item-row">
                    <div className="history-item-info">
                      <div className="history-title-line">
                        <strong>{item.itemName}</strong>
                        <span className="type-chip">
                          {item.type === "found" ? "Found Report" : "Lost Report"}
                        </span>
                        <span
                          className={`inline-status-pill ${getStatusBadgeClass(
                            item.status
                          )}`}
                        >
                          {item.status}
                        </span>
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
                        View Details
                      </button>
                      {!isResolved && (
                        <button
                          type="button"
                          className="small-btn success"
                          onClick={() => handleResolve(item)}
                        >
                          ✅ Mark Resolved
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
                );
              })}
            </div>
          )}
        </div>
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
        onDeleteConfirm={(it) => deleteItem(it.id)}
      />

      </main>
      <Footer />
    </div>
  );
}
