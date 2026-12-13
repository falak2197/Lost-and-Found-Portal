import { useItems } from "../context/ItemContext";

export default function LoadError({ error, retry }) {
  const { itemsError, loadItems } = useItems();
  return (
    <div className="empty-state-box" role="alert">
      <p>{error || itemsError}</p>
      <button className="modal-secondary-btn" type="button" onClick={retry || loadItems}>Retry</button>
    </div>
  );
}
