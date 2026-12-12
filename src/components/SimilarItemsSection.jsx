import { Link } from "react-router-dom";
import LoadingSpinner from "./LoadingSpinner";
import {
  DEFAULT_FOUND_PLACEHOLDER,
  DEFAULT_LOST_PLACEHOLDER,
  formatDate,
  getCategoryLabel,
} from "../utils/storage";

function getMatchTierClass(score) {
  if (score >= 75) return "high";
  if (score >= 50) return "medium";
  return "low";
}

export default function SimilarItemsSection({
  matches = [],
  totalCandidatesAvailable = 0,
  targetType = "found",
  loading = false,
  hasSearched = false,
  onViewDetails,
  compact = false,
}) {
  if (!hasSearched && !loading) {
    return null;
  }

  const targetLabel = targetType === "lost" ? "lost" : "found";
  const browsePath = targetType === "lost" ? "/lost-items" : "/found-items";
  const placeholderImg =
    targetType === "lost" ? DEFAULT_LOST_PLACEHOLDER : DEFAULT_FOUND_PLACEHOLDER;

  return (
    <section
      className={`similar-items-section ${compact ? "compact" : ""}`}
      aria-live="polite"
    >
      <div className="similar-items-header">
        <div>
          <h3>Similar Items Found</h3>
          <p>
            {loading
              ? `Searching active ${targetLabel} items in LocalStorage...`
              : matches.length > 0
              ? `Showing ${matches.length} potential ${targetLabel} item ${
                  matches.length === 1 ? "match" : "matches"
                } ranked by similarity score.`
              : `Checked ${totalCandidatesAvailable} active ${targetLabel} ${
                  totalCandidatesAvailable === 1 ? "item" : "items"
                }.`}
          </p>
        </div>
        {!compact && (
          <Link to={browsePath} className="similar-browse-link">
            Browse All {targetType === "lost" ? "Lost" : "Found"} Items →
          </Link>
        )}
      </div>

      {loading ? (
        <LoadingSpinner message={`Comparing against ${targetLabel} items...`} />
      ) : totalCandidatesAvailable === 0 ? (
        <div className="similar-empty-state">
          <p>
            No active {targetLabel} items are currently stored to compare against.
          </p>
        </div>
      ) : matches.length === 0 ? (
        <div className="similar-empty-state">
          <p>
            No similar {targetLabel} items matched your report details yet. Try
            adjusting the item name, category, or location, or browse all{" "}
            <Link to={browsePath}>{targetLabel} items</Link>.
          </p>
        </div>
      ) : (
        <div className={`similar-items-grid ${compact ? "compact" : ""}`}>
          {matches.map(({ item, matchScore }) => {
            const categoryLabel = getCategoryLabel(item.category);
            const dateLabel = formatDate(item.date);
            const rawImage = item.imageUrl || item.imageData || item.image || "";
            const imgSrc = rawImage || placeholderImg;

            return (
              <article key={item.id} className="similar-item-card">
                <div className="similar-item-image">
                  <img
                    src={imgSrc}
                    alt={item.itemName || categoryLabel}
                    onError={(e) => {
                      if (e.currentTarget.src !== placeholderImg) {
                        e.currentTarget.src = placeholderImg;
                      }
                    }}
                  />
                  <span
                    className={`match-score-badge ${getMatchTierClass(
                      matchScore
                    )}`}
                  >
                    {matchScore}% Match
                  </span>
                </div>

                <div className="similar-item-body">
                  <h4 className="similar-item-title">{item.itemName}</h4>
                  <span className="similar-category-chip">{categoryLabel}</span>

                  <div className="similar-item-meta">
                    <div>
                      <strong>Location</strong>
                      <span>{item.location || "Campus"}</span>
                    </div>
                    <div>
                      <strong>Date</strong>
                      <span>{dateLabel}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="similar-view-btn"
                    onClick={() => onViewDetails(item)}
                  >
                    View Details
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
