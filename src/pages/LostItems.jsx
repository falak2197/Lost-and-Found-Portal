import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import FilterSection from "../components/FilterSection";
import ItemCard from "../components/ItemCard";
import ItemDetailsModal from "../components/ItemDetailsModal";
import LoadingSpinner from "../components/LoadingSpinner";
import { useItems } from "../context/ItemContext";
import { useAuth } from "../context/AuthContext";
import { LOST_LOCATION_OPTIONS } from "../utils/storage";
import { filterItems } from "../utils/filterItems";
import "../styles/items.css";

export default function LostItems() {
  const {
    lostItems,
    myClaims,
    loadingLost,
    deleteItem,
    markItemResolved,
    showToast,
  } = useItems();
  const { isItemOwner, isAdmin } = useAuth();

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [location, setLocation] = useState("");
  const [date, setDate] = useState("");

  const [selectedItem, setSelectedItem] = useState(null);
  const [modalMode, setModalMode] = useState("view");

  const filteredItems = useMemo(
    () =>
      filterItems(lostItems, {
        search,
        category,
        location,
        date,
        includeResolved: false,
      }),
    [lostItems, search, category, location, date]
  );

  const openModal = (item, mode) => {
    if (mode === "delete" && !isItemOwner(item) && !isAdmin) {
      showToast("Unauthorized: You can only delete reports that you created.", "error");
      return;
    }
    setSelectedItem(item);
    setModalMode(mode);
  };

  const closeModal = () => {
    setSelectedItem(null);
    setModalMode("view");
  };

  const handleMarkResolved = async (item) => {
    try {
      await markItemResolved(item.id);
      showToast(`✅ "${item.itemName}" marked as Resolved.`);
    } catch (err) {
      showToast(err.message || "Failed to mark resolved.", "error");
    }
  };

  return (
    <div className="items-page">
      <Navbar />

      <section className="page-hero">
        <div className="page-hero-content">
          <h1>Campus Lost Items</h1>
          <p>
            Browse active lost belongings reported by verified students. Sensitive
            details stay protected until ownership is verified.
          </p>
        </div>
      </section>

      <FilterSection
        search={search}
        onSearchChange={setSearch}
        category={category}
        onCategoryChange={setCategory}
        location={location}
        onLocationChange={setLocation}
        date={date}
        onDateChange={setDate}
        locationOptions={LOST_LOCATION_OPTIONS}
        onSearchClick={() => {}}
      />

      <section className="items-section">
        <div className="section-heading">
          <div>
            <h2>Active Lost Item Reports</h2>
            <p>
              Resolved items are moved to your profile history automatically.
            </p>
          </div>
          <Link to="/report-lost" className="report-btn">
            + Report Lost Item
          </Link>
        </div>

        {loadingLost ? (
          <LoadingSpinner message="Loading campus lost items..." />
        ) : filteredItems.length === 0 ? (
          <div className="no-results">
            <h3>No active lost items found</h3>
            <p>
              Try changing your search terms or filters, or submit a new lost item
              report.
            </p>
          </div>
        ) : (
          <div className="items-grid">
            {filteredItems.map((item) => {
              const userClaim = myClaims.find((c) => c.itemId === item.id);
              return (
                <ItemCard
                  key={item.id}
                  item={item}
                  type="lost"
                  isOwner={isItemOwner(item)}
                  hasPendingClaim={userClaim?.status === "Pending"}
                  hasApprovedClaim={userClaim?.status === "Approved"}
                  onViewDetails={(it) => openModal(it, "view")}
                  onSecondaryAction={(it) => openModal(it, "claim")}
                  onMarkResolved={handleMarkResolved}
                  onDelete={(it) => openModal(it, "delete")}
                />
              );
            })}
          </div>
        )}
      </section>

      <ItemDetailsModal
        item={selectedItem}
        type="lost"
        mode={modalMode}
        isOwner={selectedItem ? isItemOwner(selectedItem) : false}
        onModeChange={setModalMode}
        onClose={closeModal}
        onDeleteConfirm={(it) => deleteItem(it.id)}
      />

      <section className="cta">
        <h2>Can't Find Your Item?</h2>
        <p>
          Report your lost belonging and let verified campus peers help you
          recover it safely.
        </p>
        <Link to="/report-lost" className="primary-btn">
          Report Lost Item
        </Link>
      </section>

      <Footer />
    </div>
  );
}
