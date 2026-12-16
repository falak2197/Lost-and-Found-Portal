import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { readUpdates, acknowledge } from "../services/workspace";
import { useDialogFocus } from "../hooks/useDialogFocus";
import { formatDateTime } from "../utils/storage";
import Icon from "./Icon";

export default function Updates({ notices = false }) {
  const [data, setData] = useState({ alerts: [], notices: [] });
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const dialog = useDialogFocus(open, () => setOpen(false));
  useEffect(() => {
    function refresh() {
      try { setData(readUpdates()); setError(""); }
      catch (err) { setError(err.message); }
    }
    refresh();
    const events = ["focus", "storage", "lostfound:records"];
    events.forEach(event => window.addEventListener(event, refresh));
    const timer = setInterval(refresh, 60000);
    return () => {
      clearInterval(timer);
      events.forEach(event => window.removeEventListener(event, refresh));
    };
  }, []);

  function mark(id) {
    try { acknowledge(id); } catch (err) { setError(err.message); }
  }
  if (notices) return data.notices.map(a => (
    <article key={a.id} className="bulletin">
      <button onClick={() => mark(a.id)} aria-label={"Dismiss " + a.title}><Icon name="close" /></button>
      <small>{a.type} &middot; {a.start}</small>
      <h2>{a.title}</h2><p>{a.description}</p>
      {error && <p role="alert">{error}</p>}
    </article>
  ));
  const unread = data.alerts.filter(n => !n.read).length;
  return <>
    <button className="alerts-toggle" onClick={() => setOpen(true)} aria-label={"Notifications, " + unread + " unread"}>
      <Icon name="bell" />{unread > 0 && <b>{unread}</b>}
    </button>
    {open && createPortal(<div className="detail-modal" role="dialog" aria-modal="true" aria-label="Notifications" ref={dialog}>
      <div className="modal-box">
        <div className="modal-header"><h3>Notifications</h3>
          <button className="modal-close-btn" onClick={() => setOpen(false)} aria-label="Close notifications">&times;</button>
        </div>
        <div className="modal-body-content">
          {error && <p role="alert">{error}</p>}
          {unread > 0 && <button className="modal-secondary-btn" onClick={() => mark()}>Mark all as read</button>}
          {!data.alerts.length && <p>No notifications yet.</p>}
          {data.alerts.map(n => <article className="alert-row" key={n.id}>
            <small>{!n.read && "New / "}{n.createdAt.length === 10 ? n.createdAt : formatDateTime(n.createdAt)}</small>
            <p>{n.text}</p>
          </article>)}
        </div>
      </div>
    </div>, document.getElementById("root") || document.body)}
  </>;
}
