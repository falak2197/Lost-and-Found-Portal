import SearchBar from "./SearchBar";
import { CATEGORY_OPTIONS } from "../utils/storage";

export default function FilterSection({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  location,
  onLocationChange,
  date,
  onDateChange,
  locationOptions,
  order,
  onOrderChange,
  onSearchClick,
}) {
  return (
    <section className="filter-section">
      <div className="filter-container">
        <SearchBar
          value={search}
          onChange={onSearchChange}
          onEnter={onSearchClick}
        />

        <div className="filter-box">
          <label htmlFor="category">Category</label>
          <select
            id="category"
            name="category"
            value={category}
            onChange={(e) => onCategoryChange(e.target.value)}
          >
            <option value="">All Categories</option>
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-box">
          <label htmlFor="location">Location</label>
          <select
            id="location"
            name="location"
            value={location}
            onChange={(e) => onLocationChange(e.target.value)}
          >
            <option value="">All Locations</option>
            {locationOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-box">
          <label htmlFor="date">Date</label>
          <input
            type="date"
            id="date"
            name="date"
            value={date}
            onChange={(e) => onDateChange(e.target.value)}
          />
        </div>

        <div className="filter-box">
          <label htmlFor="sort-order">Sort by</label>
          <select id="sort-order" value={order} onChange={e => onOrderChange(e.target.value)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Item name</option>
          </select>
        </div>
        <button type="button" className="search-btn" onClick={onSearchClick}>
          Search
        </button>
      </div>
    </section>
  );
}
