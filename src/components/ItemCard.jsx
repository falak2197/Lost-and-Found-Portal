import {
  formatDate,
  getCategoryLabel,
  getStatusBadgeClass,
  DEFAULT_LOST_PLACEHOLDER,
  DEFAULT_FOUND_PLACEHOLDER,
} from "../utils/storage";

export default function ItemCard({
  item,
  type = "lost",
  isOwner = false,
  hasPendingClaim = false,
  hasApprovedClaim = false,
  onViewDetails,
  onSecondaryAction,
  onMarkResolved,
  onDelete,
}) {
  // Public cards always use safe category placeholders so private photos/proofs are never exposed publicly.
  const placeholder =
    type === "found" ? DEFAULT_FOUND_PLACEHOLDER : DEFAULT_LOST_PLACEHOLDER;

  const categoryLabel = getCategoryLabel(item.category);
  const dateLabel = formatDate(item.date);
  const statusLabel = item.status || (type === "found" ? "Found" : "Lost");
  const isResolved = statusLabel === "Resolved";

  return (
    <div className={`item-card ${isResolved ? "resolved-card" : ""}`}>
      <div className="item-image">
        <img src={placeholder} alt={categoryLabel} />
        <span className={`status-badge ${getStatusBadgeClass(statusLabel)}`}>
          {statusLabel}
        </span>
        {isOwner && <span className="new-badge">Your Report</span>}
        {!isOwner && hasApprovedClaim && (
          <span className="new-badge approved-chip">Claim Approved</span>
        )}
        {!isOwner && !hasApprovedClaim && hasPendingClaim && (
          <span className="new-badge pending-chip">Claim Pending</span>
        )}
      </div>

      <div className="item-content">
        <h3 className="item-title">{item.itemName}</h3>
        <span className="category">{categoryLabel}</span>
        <p className="item-desc">{item.description}</p>

        <div className="item-details">
          <div>
            <strong>Location</strong>
            <span className="loc-text">{item.location}</span>
          </div>
          <div>
            <strong>Report Date</strong>
            <span className="date-text">{dateLabel}</span>
          </div>
        </div>

        <div className="card-buttons">
          <button
            type="button"
            className="view-btn"
            onClick={() => onViewDetails(item)}
          >
            View Details
          </button>

          {!isOwner && !isResolved && (
            <button
              type="button"
              className={type === "found" ? "contact-btn" : "match-btn"}
              disabled={hasPendingClaim || hasApprovedClaim}
              onClick={() => onSecondaryAction(item)}
            >
              {hasApprovedClaim
                ? "✅ Claim Approved"
                : hasPendingClaim
                ? "⏳ Claim Sent"
                : "🛡️ Claim Item"}
            </button>
          )}

          {isOwner && !isResolved && onMarkResolved && (
            <button
              type="button"
              className="resolve-btn"
              onClick={() => onMarkResolved(item)}
            >
              ✅ Mark Resolved
            </button>
          )}

          {isResolved && (
            <button type="button" className="resolved-disabled-btn" disabled>
              ✅ Resolved
            </button>
          )}
        </div>

        {isOwner && onDelete && (
          <button
            type="button"
            className="delete-btn"
            style={{ marginTop: "10px" }}
            onClick={() => onDelete(item)}
          >
            🗑️ Delete Report
          </button>
        )}
      </div>
    </div>
  );
}
