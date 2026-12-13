import { useDialogFocus } from "../hooks/useDialogFocus";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useItems } from "../context/ItemContext";
import { useAuth } from "../context/AuthContext";
import ItemDetailsModal from "../components/ItemDetailsModal";
import FormInput from "../components/FormInput";
import ErrorMessage from "../components/ErrorMessage";
import { CATEGORY_OPTIONS, CAMPUS_LOCATION_OPTIONS, getLocationLabel } from "../utils/storage";
import { validateListing } from "../utils/validation";
import "../styles/report.css";

export default function ReportRoute({ type, editing = false }) {
  const { itemId } = useParams();
  const navigate = useNavigate();
  const { allItems, loadingItems, itemsError, deleteItem } = useItems();
  const { isItemOwner, isAdmin } = useAuth();
  const [mode, setMode] = useState("view");
  const item = allItems.find(entry => entry.id === itemId && entry.type === type);
  const base = "/" + type + "-items";
  const allowed = item && (isAdmin || isItemOwner(item));
  const unavailable = (!item && !loadingItems && !itemsError) || Boolean(item && editing && !allowed);
  const dialog = useDialogFocus(unavailable, () => navigate(base, { replace: true }));
  if (!item && (loadingItems || itemsError)) return null;
  if (!item || (editing && !allowed)) {
    return (
      <div ref={dialog} className="detail-modal" role="dialog" aria-modal="true" aria-label="Report unavailable">
        <div className="modal-box">
          <h2>{item ? "Only the owner or an admin can edit this report." : "404 · Report not found"}</h2>
          <Link to={base} replace>Back to reports</Link>
        </div>
      </div>
    );
  }
  if (editing) return <ListingEditor key={itemId} item={item} back={base + "/" + itemId} />;
  return <ItemDetailsModal key={itemId} item={item} type={type} isOwner={isItemOwner(item)}
    mode={mode} onModeChange={setMode} onClose={() => navigate(base, { replace: true })}
    onDeleteConfirm={entry => deleteItem(entry.id)} />;
}

function ListingEditor({ item, back }) {
  const { editItem, showToast } = useItems();
  const navigate = useNavigate();
  const [fields, setFields] = useState(item);
  const [saving, setSaving] = useState(false);
  const dialog = useDialogFocus(true, () => !saving && navigate(back, { replace: true }));
  const [error, setError] = useState("");

  function change(event) {
    const { name, value } = event.target;
    setFields(previous => {
      if (name !== "locationCode") return { ...previous, [name]: value };
      const area = previous.locationCode && getLocationLabel(previous.locationCode);
      const detail = area && previous.location.startsWith(area)
        ? previous.location.slice(area.length).replace(/^[\s\u2014-]+/, "") : previous.location;
      const location = [value && getLocationLabel(value), detail].filter(Boolean).join(" \u2014 ");
      return { ...previous, locationCode: value, location };
    });
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const validation = validateListing(fields, item.type);
    if (!validation.valid) return setError(validation.error);
    setSaving(true);
    try {
      await editItem(item.id, fields);
      showToast("Report updated.");
      navigate(back, { replace: true });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div ref={dialog} className="detail-modal" role="dialog" aria-labelledby="edit-title" aria-modal="true">
      <div className="modal-box">
        <div className="modal-header"><h3 id="edit-title">Edit public report</h3></div>
        <form className="modal-body-content report-page" onSubmit={submit}>
          <p>Keep identifying marks and contact details private.</p>
          <ErrorMessage message={error} />
          <FormInput id="edit-name" name="itemName" label="Item name" required value={fields.itemName} onChange={change} />
          <FormInput id="edit-category" name="category" label="Category" required type="select" options={CATEGORY_OPTIONS} value={fields.category} onChange={change} />
          <FormInput id="edit-area" name="locationCode" label="Campus area" type="select" options={CAMPUS_LOCATION_OPTIONS} value={fields.locationCode || ""} onChange={change} />
          <FormInput id="edit-location" name="location" label="Approximate location" required value={fields.location} onChange={change} />
          <FormInput id="edit-date" name="date" label="Date" required type="date" value={fields.date} onChange={change} />
          <FormInput id="edit-time" name="time" label="Time" type="time" value={fields.time || ""} onChange={change} />
          <FormInput id="edit-description" name="description" label="Description" required type="textarea" value={fields.description} onChange={change} />
          <div className="modal-actions-row">
            <button type="button" className="modal-secondary-btn" disabled={saving} onClick={() => navigate(back, { replace: true })}>Cancel</button>
            <button className="modal-primary-btn" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
