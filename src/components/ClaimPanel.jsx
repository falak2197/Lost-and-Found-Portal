import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useItems } from "../context/ItemContext";
import ErrorMessage from "./ErrorMessage";
import LoadError from "./LoadError";

export default function ClaimPanel({ item }) {
  const { user, isAdmin, isItemOwner } = useAuth();
  const { claims, loadingItems, itemsError, submitClaim, reviewClaim, showToast } = useItems();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const review = isAdmin || isItemOwner(item);
  const entries = claims.filter(c => c.itemId === item.id);
  const mine = entries.find(c => c.claimantId === user.uid);

  async function run(action, message) {
    setError("");
    setBusy(true);
    try {
      await action();
      showToast(message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (item.type !== "found") return null;
  if (loadingItems) return <p role="status">Loading claims...</p>;
  if (itemsError) return <LoadError />;
  return (
    <section className="modal-private-box">
      <h4>Ownership claims</h4>
      <ErrorMessage message={error} />
      {review && entries.length === 0 && <p>No claims yet.</p>}
      {entries.map(claim => (
        <div key={claim.id}>
          <p><strong>{claim.claimantName}</strong> - {claim.status}</p>
          <p>{claim.reason}</p>
          {claim.note && <p>Decision note: {claim.note}</p>}
          {review && claim.status === "Pending" && claim.claimantId !== user.uid && (
            <div className="modal-actions-row">
              <button className="modal-primary-btn" disabled={busy}
                onClick={() => run(() => reviewClaim(claim.id, true), "Claim accepted and item resolved.")}>
                Accept and resolve
              </button>
              <button className="modal-secondary-btn" disabled={busy}
                onClick={() => run(() => reviewClaim(claim.id, false), "Claim rejected.")}>Reject</button>
            </div>
          )}
        </div>
      ))}
      {!review && !mine && item.status === "Found" && (
        <form className="report-field" onSubmit={async e => {
          e.preventDefault();
          await run(() => submitClaim(item.id, reason), "Ownership claim submitted.");
        }}>
          <label htmlFor="claim-reason">Describe an identifying detail for the finder</label>
          <textarea id="claim-reason" required minLength={5} maxLength={500}
            value={reason} onChange={e => setReason(e.target.value)} />
          <button className="modal-primary-btn" disabled={busy}>Submit Ownership Claim</button>
        </form>
      )}
    </section>
  );
}
