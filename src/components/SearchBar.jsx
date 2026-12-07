export default function SearchBar({ value, onChange, onEnter }) {
  const handleKeyDown = (e) => {
    if (e.key === "Enter" && onEnter) {
      e.preventDefault();
      onEnter();
    }
  };

  return (
    <div className="search-box">
      <label htmlFor="search">Search Items</label>
      <input
        type="search"
        id="search"
        name="search"
        placeholder="Search by item name or keyword..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
      />
    </div>
  );
}
