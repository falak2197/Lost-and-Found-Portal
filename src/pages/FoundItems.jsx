import { useState } from "react";
import LoadError from "../components/LoadError";
import { Link, Outlet, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import FilterSection from "../components/FilterSection";
import ItemCard from "../components/ItemCard";
import ItemDetailsModal from "../components/ItemDetailsModal";
import LoadingSpinner from "../components/LoadingSpinner";
import { useItems } from "../context/ItemContext";
import { useAuth } from "../context/AuthContext";
import { FOUND_LOCATION_OPTIONS } from "../utils/storage";
import { useListingFilters } from "../hooks/useListingFilters";
import "../styles/items.css";

export default function FoundItems() {
  const {
    foundItems,
    loadingFound,
    itemsError,
    loadItems,
    deleteItem,
    markItemResolved,
    showToast,
  } = useItems();
  const { isItemOwner, isAdmin } = useAuth();

  const navigate = useNavigate();
  const { filteredItems, controls } = useListingFilters(foundItems);
  const [selectedItem, setSelectedItem] = useState(null);
  const [modalMode, setModalMode] = useState("view");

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
      <main id="content" tabIndex={-1}>

      <section className="page-hero">
        <div className="page-hero-content">
          <h1>Campus Found Items</h1>
          <p>
            Browse belongings found on campus. View item details to check
            descriptions and match against lost item reports.
          </p>
        </div>
      </section>

      <FilterSection
        {...controls}
        locationOptions={FOUND_LOCATION_OPTIONS}
        onSearchClick={loadItems}
      />

      <section className="items-section">
        <div className="section-heading">
          <div>
            <h2>Active Found Item Reports</h2>
            <p>
              Only owners and admins can view private details.
            </p>
          </div>
          <Link to="/report-found" className="report-btn">
            + Report Found Item
          </Link>
        </div>

        {loadingFound ? (
          <LoadingSpinner message="Loading campus found items..." />
        ) : itemsError ? <LoadError /> : filteredItems.length === 0 ? (
          <div className="no-results">
            <h3>No active found items</h3>
            <p>
              Try changing your search terms or filters. New found reports appear
              here automatically.
            </p>
          </div>
        ) : (
          <div className="items-grid">
            {filteredItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                type="found"
                isOwner={isItemOwner(item)}
                onViewDetails={(it) => navigate(it.id)}
                onMarkResolved={handleMarkResolved}
                onDelete={(it) => openModal(it, "delete")}
              />
            ))}
          </div>
        )}
      </section>

      <Outlet />
      <ItemDetailsModal
        item={selectedItem}
        type="found"
        mode={modalMode}
        isOwner={selectedItem ? isItemOwner(selectedItem) : false}
        onModeChange={setModalMode}
        onClose={closeModal}
        onDeleteConfirm={(it) => deleteItem(it.id)}
      />

      <section className="cta">
        <h2>Found Something on Campus?</h2>
        <p>
          Help a fellow student recover their belonging by reporting the item you
          found.
        </p>
        <Link to="/report-found" className="primary-btn">
          Report Found Item
        </Link>
      </section>

      </main>
      <Footer />
    </div>
  );
}
