import { useState } from "react";
import { Choice } from "./Management";
import { campusDate } from "../utils/campus";
import { formatDateTime } from "../utils/storage";
import { published } from "../services/events";
import { manageMessages, priorities, removeNotice, saveNotice, types } from "../services/workspace";
import { collections, download, inRange, restoreBackup, validateBackup } from "../services/dataTools";

export function Inbox({ data, run, confirm, status }) {
  const [filter,setFilter] = useState(status);
  const [priority,setPriority] = useState("");
  const [date,setDate] = useState("");
  const [query,setQuery] = useState("");
  const [selected,setSelected] = useState([]);
  const [id,setId] = useState("");
  const rows = data.contactMessages.filter(m => {
    const matches = { Unread: !m.read && !m.archived, Read: m.read, Resolved: m.resolved, Unresolved: !m.resolved, Archived: m.archived };
    return (!filter || matches[filter]) && (!priority || priority === (m.priority || "Normal")) &&
      inRange(m.createdAt,date,date) &&
      [m.name,m.email,m.subject,m.message].join(" ").toLowerCase().includes(query.trim().toLowerCase());
  });
  const ids = rows.filter(m => selected.includes(m.id)).map(m => m.id);
  const current = rows.find(m => m.id === id) || rows[0];
  const linked = data.students.find(u => u.id === current?.senderId);
  function act(targets, action, value) {
    const apply = () => {
      manageMessages(targets,action,value);
      setSelected([]);
    };
    if (action === "Delete") return confirm("Delete messages",
      "Permanently delete " + targets.length + " message(s), notes and reply history? Delivered notifications remain.", apply);
    return run(apply);
  }
  return <>
    <div className="desk-card tools">
      <label>Search inbox<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <Choice label="Status" value={filter} change={setFilter} options={["Unread","Read","Unresolved","Resolved","Archived"]} />
      <Choice label="Priority" options={priorities} value={priority} change={setPriority} />
      <label>Received<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
    </div>
    {!current ? <div className="desk-card empty-state-box">No matching messages.</div> : <div className="desk-grid">
      <div className="desk-card">
        <div className="tools">
          <label><input type="checkbox" checked={ids.length === rows.length}
            onChange={e => setSelected(e.target.checked ? rows.map(m => m.id) : [])} /> Select visible ({ids.length})</label>
          <select aria-label="Bulk action" disabled={!ids.length} value="" onChange={e => act(ids,e.target.value)}>
            <option value="" disabled>Bulk action</option>
            {["Read","Unread","Resolve","Reopen","Archive","Restore","Delete"].map(a => <option key={a}>{a}</option>)}
          </select>
        </div>
        <div className="record-list">
          {rows.map(m => <div className="mail-row" key={m.id}>
            <input type="checkbox" aria-label={"Select " + m.subject} checked={ids.includes(m.id)}
              onChange={e => setSelected(e.target.checked ? [...ids,m.id] : ids.filter(i => i !== m.id))} />
            <button aria-pressed={current === m} onClick={() => setId(m.id)}>
              <span>{m.subject}<small>{m.name} / {m.priority || "Normal"}</small></span>
              <b>{m.archived ? "Archived" : !m.read ? "Unread" : m.resolved ? "Resolved" : "Read"}</b>
            </button>
          </div>)}
        </div>
      </div>
      <aside className="desk-card context-panel" key={current.id}>
        <small>{formatDateTime(current.createdAt)}</small>
        <h2>{current.subject}</h2><p>{current.name} / {current.email}</p>
        <p className="letter">{current.message}</p>
        <div className="tools">
          {[current.read ? "Unread" : "Read",current.resolved ? "Reopen" : "Resolve",
            current.archived ? "Restore" : "Archive","Delete"].map(action =>
            <button key={action} className={action === "Delete" ? "danger" : ""}
              onClick={() => act([current.id],action)}>{["Read","Unread"].includes(action) ? "Mark " + action : action}</button>)}
          <label>Assign priority<select value={current.priority || "Normal"} onChange={e => act([current.id],"Priority",e.target.value)}>
            {priorities.map(p => <option key={p}>{p}</option>)}
          </select></label>
        </div>
        <form onSubmit={e => { e.preventDefault(); act([current.id],"Notes",e.currentTarget.elements.notes.value); }}>
          <label>Internal notes<textarea name="notes" defaultValue={current.notes} maxLength={2000} /></label>
          <button>Save notes</button>
        </form>
        {(current.replies || []).map((r,index) => <p key={index}><small>{formatDateTime(r.createdAt)}</small>{r.text}</p>)}
        {linked ? <form onSubmit={async e => {
          e.preventDefault();
          const form = e.currentTarget;
          if (await act([current.id],"Reply",form.elements.reply.value)) form.reset();
        }}>
          <label>In-app reply to {linked.name} ({linked.email})<textarea name="reply" required maxLength={2000} /></label>
          <button>Send in-app reply</button>
        </form> : <p>No linked account. Replies are unavailable.</p>}
      </aside>
    </div>}
  </>;
}

export function Notices({ data, run, confirm }) {
  const [id,setId] = useState("");
  const current = data.announcements.find(a => a.id === id);
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const publish = e.nativeEvent.submitter?.value === "publish";
    if (await run(() => saveNotice({ ...fields, id, published: publish }))) {
      setId("");
      form.reset();
    }
  }
  return <div className="desk-grid">
    <form className="desk-card" onSubmit={submit} key={current?.id || "new"}>
      <h2>{current ? "Edit announcement" : "New announcement"}</h2>
      <label>Title<input name="title" defaultValue={current?.title} required maxLength={120} /></label>
      <label>Description<textarea name="description" defaultValue={current?.description} required maxLength={2000} /></label>
      <label>Type<select name="type" defaultValue={current?.type}>{types.map(t => <option key={t}>{t}</option>)}</select></label>
      <div className="tools">
        <label>Publish from<input type="date" name="start" required defaultValue={current?.start || campusDate()} /></label>
        <label>Expires after<input type="date" name="end" defaultValue={current?.end} /></label>
      </div>
      <div className="tools"><button value="draft">Save draft</button><button value="publish">Publish</button>
        {current && <button type="button" onClick={() => setId("")}>Cancel</button>}</div>
    </form>
    <aside>
      {!data.announcements.length && <p className="desk-card">No announcements yet.</p>}
      {data.announcements.map(a => <article key={a.id} className="desk-card">
        <small>{!a.published ? "Draft" : published(a) ? "Live" : a.start > campusDate() ? "Scheduled" : "Expired"} / {a.type} / {a.start}</small>
        <h3>{a.title}</h3><p>{a.description}</p>
        <div className="tools">
          <button onClick={() => setId(a.id)}>Edit</button>
          <button onClick={() => run(() => saveNotice({...a,published: !a.published}))}>{a.published ? "Unpublish" : "Publish"}</button>
          <button className="danger" onClick={() => confirm("Delete announcement",a.title,() => {
            removeNotice(a.id);
            if (id === a.id) setId("");
          })}>Delete</button>
        </div>
      </article>)}
    </aside>
  </div>;
}

export function DataTools({ data, confirm, run }) {
  const [file,setFile] = useState(null);
  const [error,setError] = useState("");
  const [reading,setReading] = useState(false);
  async function inspect(e) {
    const input = e.currentTarget;
    const chosen = input.files[0];
    input.value = "";
    setFile(null);
    setError("");
    if (!chosen) return;
    setReading(true);
    try {
      if (chosen.size > 12000000) throw new Error("Backup exceeds 12 MB.");
      setFile(validateBackup(JSON.parse(await chosen.text())));
    } catch { setError("Cannot restore this file. Choose a valid LostFound version 1 backup under 12 MB."); }
    finally { setReading(false); }
  }
  return <div className="desk-grid">
    <section className="desk-card">
      <h2>Export records</h2>
      <p>Exports can contain personal details. JSON includes private photos, verification evidence, notes and correspondence. Store files securely.</p>
      <p>Accounts, credentials, sessions and activity history are excluded. Restore only trusted files for the same browser accounts.</p>
      <div className="tools">{["reports","analytics","messages","backup"].map(kind =>
        <button key={kind} onClick={() => run(() => download(kind,data),"Download requested.")}>
          {kind === "backup" ? "JSON backup" : kind + " CSV"}</button>)}</div>
    </section>
    <section className="desk-card">
      <h2>Restore backup</h2>
      <label>Choose JSON file<input type="file" accept=".json" disabled={reading} onChange={inspect} /></label>
      {reading && <p role="status">Checking records...</p>}
      {error && <p role="alert">{error}</p>}
      {file && <>
        <h3>{formatDateTime(file.date)}</h3>
        {collections.map(name => <p key={name}>{name === "reports" ? "moderation flags" : name} / {file.records[name].length}</p>)}
        <button className="danger" onClick={() => confirm("Replace records",
          "This overwrites all items, claims, moderation flags, messages, announcements and notifications. Changes since the backup will be lost. Export the current data first.",
          () => { restoreBackup(file); setFile(null); })}>Review replacement</button>
      </>}
    </section>
  </div>;
}
