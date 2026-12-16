import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import Icon from "../components/Icon";
import LoadingSpinner from "../components/LoadingSpinner";
import ItemDetailsModal from "../components/ItemDetailsModal";
import { useItems } from "../context/ItemContext";
import { useAuth } from "../context/AuthContext";
import { useDialogFocus } from "../hooks/useDialogFocus";
import { formatDateTime } from "../utils/storage";
import { analytics } from "../services/dataTools";
import { EXTRAS_ENABLED, inRange } from "../utils/campus";
import { Inbox, Notices, DataTools } from "./AdminTools";
import { Management } from "./Management";
import "../styles/portal.css";
import "../styles/admin.css";

const sections = {
  overview: ["Overview", "home"], users: ["User Management", "user"],
  lost: ["Lost Items", "search"], found: ["Found Items", "found"],
  claims: ["Ownership Claims", "admin"], flags: ["Moderation", "info"],
  ...(EXTRAS_ENABLED && {
    inbox: ["Contact Inbox", "contact"], notices: ["Announcements", "bell"],
    analytics: ["Analytics", "chart"], data: ["Data Management", "other"],
  }),
  logs: ["Activity Logs", "clock"], settings: ["Settings", "panel"],
};

function Sidebar({ page, data }) {
  const counts = {
    inbox: EXTRAS_ENABLED && data.contactMessages.filter(m => !m.read && !m.archived).length,
    claims: data.claims.filter(c => c.status === "Pending").length,
    flags: data.moderationReports.filter(f => f.status === "Open").length,
  };
  return <>
    {Object.entries(sections).map(([path, [label, icon]]) =>
      <li key={path}><Link to={"?page=" + path} title={label} aria-current={page === path ? "page" : undefined}
        className={page === path ? "active" : ""}>
        <Icon name={icon} /><span>{label}</span>
        {counts[path] > 0 && <b>{counts[path]}</b>}
      </Link></li>)}
    <li><Link to="/" title="Return to Website"><Icon name="arrow" /><span>Return to Website</span></Link></li>
  </>;
}

function Chart({ title, rows }) {
  const max = Math.max(1, ...rows.map(row => row[1]));
  return <article className="desk-card">
    <h3>{title}</h3>
    {!rows.length && <p>No records for this period.</p>}
    {rows.map(([label, count]) => <div className="measure" key={label}>
      <span>{label}</span><meter min="0" max={max} value={count} aria-label={label} /><strong>{count}</strong>
    </div>)}
  </article>;
}

function Summary({ data, full }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { rate, charts } = EXTRAS_ENABLED ? analytics(data, from, to) : {};
  const { items, claims, students, contactMessages, moderationReports, logs } = data;
  const count = status => claims.filter(c => c.status === status).length;
  const metrics = [
    ["Registered users", students.length, "users"],
    ["Lost items", items.filter(i => i.type === "lost").length, "lost"],
    ["Found items", items.filter(i => i.type === "found").length, "found"],
    ["Recovered", items.filter(i => i.status === "Resolved").length, "reports&status=Resolved"],
    ["Active reports", items.filter(i => !i.archived && i.status !== "Resolved").length, "reports&status=Active"],
    ["Pending claims", count("Pending"), "claims&status=Pending"],
    ["Approved", count("Accepted"), "claims&status=Accepted"],
    ["Rejected", count("Rejected"), "claims&status=Rejected"],
    ...(EXTRAS_ENABLED ? [
      ["Unread messages", contactMessages.filter(m => !m.read && !m.archived).length, "inbox&status=Unread"],
      ["Recovery rate", rate, "analytics"],
    ] : []),
  ];
  const flags = moderationReports.filter(f => f.status === "Open");
  const activity = [
    ...logs.slice(0,5).map(l => [l.createdAt, l.action, "logs"]),
    ...items.slice(0,5).map(i => [i.createdAt, "New report - " + i.itemName, i.type]),
    ...claims.slice(0,5).map(c => [c.createdAt, "Claim - " + c.itemName, "claims"]),
    ...(EXTRAS_ENABLED ? contactMessages.slice(0,5).map(m => [m.createdAt, "Message - " + m.subject, "inbox"]) : []),
  ].sort((a,b) => Date.parse(b[0]) - Date.parse(a[0])).slice(0,5);
  return <>
    {full ? <div className="desk-card">
      <div className="tools">
        <label>Created from<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label>Through<input type="date" min={from} value={to} onChange={e => setTo(e.target.value)} /></label>
        <strong>Recovery {rate}</strong>
      </div>
      {from && to && from > to && <p role="alert">Choose an end date on or after the start.</p>}
    </div> : <div className="metrics">
      {metrics.map(([label, value, path]) => <Link key={label} to={"?page=" + path}>
        <span>{label}</span><strong>{value}</strong><Icon name="arrow" size={18} />
      </Link>)}
    </div>}
    {EXTRAS_ENABLED && <p className="caption">Recovery rate is resolved reports divided by all reports, including archived reports. Active totals exclude archived reports.</p>}
    <div className="desk-grid">
      {full ? Object.entries(charts).map(([title, rows]) => <Chart key={title} title={title} rows={rows} />) :
        <>
          <article className="desk-card"><h2>Recent activity</h2>
            {!activity.length && <p>Activity will appear here as records are created.</p>}
            {activity.map(([date, label, path], index) => <Link className="activity" key={index} to={"?page=" + path}>
              {label}<small>{formatDateTime(date)}</small></Link>)}
          </article>
          <aside>
            <article className="desk-card"><h2>Needs attention</h2>
              <Link className="activity" to="?page=flags&status=Open">Open flags <strong>{flags.length}</strong></Link>
              <Link className="activity" to="?page=claims&status=Pending">Pending claims <strong>{count("Pending")}</strong></Link>
              {EXTRAS_ENABLED && <div className="tools"><Link to="?page=notices">Post a notice</Link><Link to="?page=inbox">Open inbox</Link></div>}
            </article>
            {EXTRAS_ENABLED && <Link to="?page=analytics"><Chart title="Monthly reports" rows={charts["Monthly reports"].slice(-5)} /></Link>}
          </aside>
        </>}
    </div>
  </>;
}

function Logs({ logs }) {
  const [search,setSearch] = useState("");
  const [action,setAction] = useState("");
  const [from,setFrom] = useState("");
  const [to,setTo] = useState("");
  const rows = logs.filter(l => (!action || action === l.action) && inRange(l.createdAt,from,to) &&
    [l.action,l.target,l.adminId,l.description].join(" ").toLowerCase().includes(search.toLowerCase()));
  return <section className="desk-card">
    <p>Browser history can be modified or cleared by anyone with access to site storage.</p>
    <div className="tools">
      <label>Search history<input type="search" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <label>Action<select value={action} onChange={e => setAction(e.target.value)}><option value="">All</option>
        {[...new Set(logs.map(l => l.action))].map(a => <option key={a}>{a}</option>)}</select></label>
      <label>From<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
      <label>Through<input type="date" min={from} value={to} onChange={e => setTo(e.target.value)} /></label>
    </div>
    {!rows.length && <p>No matching activity.</p>}
    {rows.map(l => <article className="activity" key={l.id}>
      <div><strong>{l.action}</strong><p>{l.description}</p><small>Admin {l.adminId} / Record {l.target}</small></div>
      <small>{formatDateTime(l.createdAt)}</small>
    </article>)}
  </section>;
}

function Confirmation({ request, close, run }) {
  const dialog = useDialogFocus(true, close);
  return <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="confirm-action" className="detail-modal">
    <div className="modal-box desk-card">
      <h2 id="confirm-action">{request.label}</h2><p>{request.message}</p>
      <div className="tools"><button onClick={close}>Cancel</button>
        <button className="danger" onClick={async () => { close(); await run(request.operation); }}>{request.label}</button></div>
    </div>
  </div>;
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const { fetchAdminData, deleteItem, showToast } = useItems();
  const [params] = useSearchParams();
  const requested = params.get("page");
  const page = (requested === "reports" || Object.hasOwn(sections, requested)) ? requested : "overview";
  const [data,setData] = useState(null);
  const [error,setError] = useState("");
  const [request,setRequest] = useState(null);
  const [selected,setSelected] = useState(null);
  const [mode,setMode] = useState("view");
  const [dense,setDense] = useState(false);
  const pending = useRef(null);
  const refresh = useCallback(async () => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    try {
      const overview = await fetchAdminData(controller.signal);
      if (controller.signal.aborted) return;
      setData(overview);
      setError("");
    } catch (err) {
      if (!controller.signal.aborted) setError(err.message);
    }
  }, [fetchAdminData]);

  useEffect(() => {
    void refresh();
    window.addEventListener("focus", refresh);
    return () => {
      pending.current?.abort();
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);
  useEffect(() => { setRequest(null); setSelected(null); window.scrollTo(0,0); }, [params]);

  async function run(operation, message = "Changes saved.") {
    try {
      await operation();
      await refresh();
      showToast(message);
      return true;
    } catch (err) {
      showToast(err.message, "error");
      return false;
    }
  }
  const confirm = (label, message, operation) => setRequest({label,message,operation});
  if (error) return <div className="desk-card"><p role="alert">{error}</p><button onClick={refresh}>Retry</button> <Link to="/">Return to Website</Link></div>;
  if (!data) return <LoadingSpinner message="Loading workspace" />;
  const props = { data, run, confirm, status: params.get("status") || "" };
  return <div className={"workspace portal-page" + (dense ? " dense" : "")}>
    <Navbar workspace={<Sidebar page={page} data={data} />} />
    <main id="content" tabIndex={-1} key={params.toString()}>
      <div className="desk-title"><div><small>LOSTFOUND / ADMIN</small>
        <h1>{sections[page]?.[0] || "All Reports"}</h1></div>
        {page === "overview" ? EXTRAS_ENABLED && <Link to="?page=analytics">View analytics</Link> : <Link to="?page=overview">Overview</Link>}</div>
      {["overview","analytics"].includes(page) && <Summary data={data} full={page === "analytics"} />}
      {["users","lost","found","reports","claims","flags"].includes(page) &&
        <Management {...props} page={page} inspect={item => { setSelected(item); setMode("view"); }} />}
      {EXTRAS_ENABLED && page === "inbox" && <Inbox {...props} />}
      {EXTRAS_ENABLED && page === "notices" && <Notices {...props} />}
      {page === "logs" && <Logs logs={data.logs} />}
      {EXTRAS_ENABLED && page === "data" && <DataTools {...props} />}
      {page === "settings" && <section className="desk-card">
        <h2>{user.name}</h2><p>{user.email}</p><p>{user.department} {user.phone}</p>
        <div className="tools"><Link to="/profile">Edit my profile</Link>{EXTRAS_ENABLED && <Link to="?page=data">Manage data</Link>}</div>
        <label><input type="checkbox" checked={dense} onChange={e => setDense(e.target.checked)} /> Compact workspace until you leave</label>
        <p>Compact display applies until you leave the workspace.</p>
      </section>}
    </main>
    {request && <Confirmation request={request} close={() => setRequest(null)} run={run} />}
    {selected && <ItemDetailsModal item={selected} type={selected.type} mode={mode} isOwner={selected.ownerId === user.id}
      onModeChange={setMode} onClose={async () => { setSelected(null); await refresh(); }}
      onDeleteConfirm={item => deleteItem(item.id)} />}
  </div>;
}
