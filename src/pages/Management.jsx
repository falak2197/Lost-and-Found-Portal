import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useItems } from "../context/ItemContext";
import { removeStudent } from "../services/profiles";
import { archiveItem } from "../services/workspace";
import { reviewClaim } from "../services/items";
import { formatDateTime, getCategoryLabel } from "../utils/storage";
import { inRange } from "../services/dataTools";

export function Choice({ label, options, value, change }) {
  return <label>{label}<select value={value} onChange={e => change(e.target.value)}>
    <option value="">All</option>
    {options.map(o => <option key={o} value={o}>{o === "Accepted" ? "Approved" : o}</option>)}
  </select></label>;
}

const states = {
  users: ["Active","Suspended"], claims: ["Pending","Accepted","Rejected","Closed"],
  flags: ["Open","Reviewed","Dismissed"],
};

export function Management({ data, page, status, confirm, run, inspect }) {
  const { user } = useAuth();
  const { toggleUserSuspension, markItemResolved, deleteItem, updateModerationReport } = useItems();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(status);
  const [extra, setExtra] = useState("");
  const [date, setDate] = useState("");
  const [id, setId] = useState("");
  const { items, students, claims, moderationReports } = data;
  const reports = !states[page];
  const source = { users: students, claims, flags: moderationReports }[page] ||
    items.filter(i => page === "reports" || i.type === page);
  const profiles = new Map(students.map(student => [student.id,student]));
  const profile = uid => profiles.get(uid);
  const label = row => page === "users" ? row.name : row.itemName;
  const state = row => page === "users" ? (row.suspended ? "Suspended" : "Active") : row.status;
  const options = states[page] || ["Active","Resolved","Archived","Flagged",
    ...(page !== "found" ? ["Lost"] : []), ...(page !== "lost" ? ["Found"] : [])];

  const rows = source.filter(row => {
    const owner = profile(row.ownerId || row.claimantId);
    const terms = [label(row), row.email, row.studentId, row.location, row.category,
      reports ? getCategoryLabel(row.category) : "", row.claimantName, row.reason, row.reporterEmail, owner?.name, owner?.email];
    if (!terms.join(" ").toLowerCase().includes(query.trim().toLowerCase())) return false;
    if (extra && extra !== (reports ? getCategoryLabel(row.category) : row.role)) return false;
    if (date && !(reports ? date === row.date : inRange(row.createdAt,date,date))) return false;
    if (reports && filter === "Active") return !row.archived && row.status !== "Resolved";
    if (filter === "Archived") return row.archived;
    if (filter === "Flagged") return row.flagged;
    return !filter || filter === state(row);
  });
  const current = rows.find(row => row.id === id) || rows[0];
  const related = items.find(i => i.id === current?.itemId);
  const student = profile(current?.claimantId);
  function view(item) {
    if (!item) return <p>Report removed</p>;
    if (item.archived) return <button onClick={() => run(() => archiveItem(item.id,false))}>Restore {item.itemName}</button>;
    return <button onClick={() => inspect(item)}>View {item.itemName} &amp; evidence</button>;
  }
  return <>
    <div className="tools desk-card">
      <label>Search<input type="search" value={query} onChange={e => setQuery(e.target.value)}
        placeholder={reports ? "Item, place or reporter" : page === "users" ? "Name, email or ID" : "Name or details"} /></label>
      <Choice label="Status" value={filter} change={setFilter} options={options} />
      {reports && <Choice label="Category" value={extra} change={setExtra}
        options={[...new Set(source.map(i => getCategoryLabel(i.category)))]} />}
      {page === "users" && <Choice label="Role" options={["student","admin"]} value={extra} change={setExtra} />}
      <label>{reports ? "Item date" : "Created"}<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      <span>{rows.length} results</span>
    </div>
    {!current ? <div className="desk-card empty-state-box">No matching records.</div> : <div className="desk-grid">
      <div className="desk-card record-list">
        {rows.map(row => <button key={row.id} aria-pressed={row === current} onClick={() => setId(row.id)}>
          <span>{label(row)}<small>{row.email || row.claimantName || row.reporterEmail || row.location}</small></span>
          <b>{row.archived ? "Archived" : state(row) === "Accepted" ? "Approved" : state(row)}</b>
        </button>)}
      </div>
      <aside key={current.id} className="desk-card context-panel">
        <small>{formatDateTime(current.createdAt)}</small>
        <h2>{label(current)}</h2>
        {page === "users" && <>
          <p>{current.role} / {state(current)}</p>
          <p>{current.email}<br />{current.phone}<br />{current.studentId} {current.department} {current.year}</p>
          {current.role === "student" && <div className="tools">
            <button onClick={() => run(() => toggleUserSuspension(current.id,!current.suspended))}>
              {current.suspended ? "Reactivate" : "Suspend"}</button>
            <button className="danger" onClick={() => confirm("Remove student",
              "Remove " + current.email + " and their sign-in permanently? Reports, proof, messages and claims stay linked to their previous ID. Registering again will not reconnect them.",
              () => removeStudent(current.id))}>Remove student</button>
          </div>}
          <h3>Associated reports</h3>
          {!items.some(i => i.ownerId === current.id) && <p>No reports yet.</p>}
          {items.filter(i => i.ownerId === current.id).map(i => <div key={i.id}>{view(i)}</div>)}
        </>}
        {reports && <>
          <p>{getCategoryLabel(current.category)} / {current.status} {current.flagged && " / Flagged"}</p>
          <p>{current.location} / {current.date}</p><p>{current.description}</p>
          <p>Reporter: {profile(current.ownerId)?.name || "Former account"}</p>
          <div className="tools">{view(current)}
            {!current.archived && <>
              <Link to={"/" + current.type + "-items/" + current.id + "/edit"}>Edit report</Link>
              {current.status !== "Resolved" && <button onClick={() => confirm("Mark resolved",
                "This closes any pending ownership claims.", () => markItemResolved(current.id))}>Mark resolved</button>}
              <button onClick={() => confirm("Archive report","Hide this listing from feeds and profiles until restored?",
                () => archiveItem(current.id,true))}>Archive</button>
              <button className="danger" onClick={() => confirm("Delete report",
                "Permanently remove this report, private proof and all related claims?", () => deleteItem(current.id))}>Delete</button>
            </>}
          </div>
        </>}
        {page === "claims" && <>
          <p>{current.claimantName} / {student?.email || "Former account"}</p>
          <h3>Ownership evidence</h3><p>{current.reason}</p>
          {view(related)}
          {current.note && <p>Decision note: {current.note}</p>}
          {current.reviewedAt && <small>{formatDateTime(current.reviewedAt)}</small>}
          {current.status === "Pending" && !related?.archived && current.claimantId !== user.id &&
            <form onSubmit={e => {
              e.preventDefault();
              const note = e.currentTarget.elements.note.value;
              if (!e.nativeEvent.submitter) return;
              const accept = e.nativeEvent.submitter.value === "approve";
              confirm(accept ? "Approve claim" : "Reject claim", accept ?
                "Resolve this item and close competing claims?" : "Reject this claim and notify the claimant?",
                () => reviewClaim(current.id,accept,note));
            }}>
              <label>Decision note shared with claimant<textarea name="note" maxLength={500} /></label>
              <div className="tools"><button value="approve">Approve</button><button value="reject">Reject</button></div>
            </form>}
        </>}
        {page === "flags" && <>
          <p>{current.reporterEmail}</p><p>{current.reason}</p>{view(related)}
          <div className="tools">
            {related && <button onClick={() => run(() => updateModerationReport(current.id,"Reviewed",true))}>Flag listing</button>}
            <button onClick={() => run(() => updateModerationReport(current.id,"Dismissed",false))}>Dismiss</button>
            {related && !related.archived && <button onClick={() => confirm("Archive report","Hide this listing until restored?", () => archiveItem(related.id,true))}>Archive</button>}
          </div>
        </>}
      </aside>
    </div>}
  </>;
}
