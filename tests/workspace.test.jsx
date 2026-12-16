import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import App from "../src/App";
import { keys, readRecords, updateRecords } from "../src/utils/storage";
import { campusDate } from "../src/utils/campus";
import { suspendStudent, removeStudent, restoreSession } from "../src/services/profiles";
import { createReport, listItems, submitClaim, reviewClaim, editReport } from "../src/services/items";
import { sendMessage, adminOverview, reportListing, review } from "../src/services/moderation";
import { download, analytics, backup, restoreBackup, validateBackup, csv } from "../src/services/dataTools";
import { readUpdates, acknowledge, manageMessages, saveNotice, removeNotice, archiveItem } from "../src/services/workspace";

const session = id => localStorage.setItem(keys.session, JSON.stringify(id));
const fields = { itemName: "Case", category: "bags", location: "Library", date: "2025-02-03",
  description: "Blue case", identifyingMarks: "stitch", contactName: "Reporter",
  contactPhone: "123456789", contactEmail: "user@example.org", imageData: "data:image/jpeg;base64,AA==" };
const message = { name: "Sam", email: "another@example.org", subject: "Keys", message: "Missing my keys" };
const notice = { title: "Welcome", description: "Check your reports", type: "Important", start: campusDate(), end: "", published: true };

beforeEach(() => {
  window.scrollTo = jest.fn();
  localStorage.setItem(keys.users, JSON.stringify(["staff","owner","peer","other"].map(id => ({
    id, name: id, role: id === "staff" ? "admin" : "student", email: id + "@example.org",
    hash: "secret-fixture", salt: "fixture", suspended: false, createdAt: new Date().toISOString(),
  }))));
  session("staff");
});

test("student permissions, suspension, reactivation, removal and history retention", async () => {
  session("owner");
  await createReport("lost", fields);
  for (const action of [backup, () => removeStudent("owner"), () => manageMessages(["id"],"Read"),
    () => saveNotice(notice), () => archiveItem("id",true)]) expect(action).toThrow(/Admin/);
  session("staff");
  expect(() => removeStudent("staff")).toThrow();
  expect(() => suspendStudent("staff",true)).toThrow();
  suspendStudent("owner",true);
  session("owner");
  expect(restoreSession()).toBeNull();
  await expect(createReport("found",fields)).rejects.toThrow(/Authentication/);
  session("staff");
  suspendStudent("owner",false);
  session("owner");
  expect(restoreSession().id).toBe("owner");
  session("staff");
  removeStudent("owner");
  expect((await adminOverview()).students).toHaveLength(3);
  expect(readRecords().logs).toHaveLength(3);
  expect(readRecords().items[0].ownerId).toBe("owner");
});

test("moderation, archive, restoration, edit and claim decisions are consistent", async () => {
  session("owner");
  const { id } = await createReport("found",fields);
  session("peer");
  submitClaim(id,"First evidence");
  await reportListing({itemId:id,reason:"Duplicate listing"});
  session("other");
  submitClaim(id,"Other evidence");
  session("staff");
  expect(readUpdates().alerts).toHaveLength(4);
  const [second,first] = readRecords().claims;
  await review(readRecords().reports[0].id,"Reviewed",true);
  archiveItem(id,true);
  expect(await listItems()).toHaveLength(0);
  expect(() => reviewClaim(first.id,true)).toThrow();
  archiveItem(id,false);
  await editReport(id,{ ...fields, itemName: "New case" });
  reviewClaim(first.id,false,"Wrong colour");
  reviewClaim(second.id,true,"Matches");
  expect(() => reviewClaim(first.id,true)).toThrow();
  expect((await listItems())[0]).toMatchObject({status:"Resolved",flagged:true});
  expect(readRecords().logs.map(l => l.action)).toContain("Claim approved");
  expect(backup().records.claims).toHaveLength(2);
  session("peer");
  expect(readUpdates().alerts[0].text).toContain("Wrong colour");
  expect(readUpdates().alerts).toHaveLength(1);
});

test("inbox handles legacy and guest entries, bulk actions and account-scoped replies", async () => {
  session("peer");
  const m = await sendMessage(message);
  session("staff");
  updateRecords(r => r.messages.push({ ...message,id:"guest",createdAt:m.createdAt }));
  manageMessages([m.id,"guest"],"Read");
  manageMessages([m.id],"Priority","High");
  manageMessages([m.id],"Notes","Internal only");
  manageMessages([m.id],"Reply","Please check lost items");
  manageMessages([m.id],"Resolve");
  manageMessages([m.id],"Archive");
  expect(readRecords().messages[0]).toMatchObject({priority:"High",resolved:true,read:true,archived:true});
  expect(() => manageMessages(["guest"],"Reply","No linked account")).toThrow();
  manageMessages([m.id],"Restore");
  expect(backup().records.messages).toHaveLength(2);
  session("other");
  expect(readUpdates().alerts).toHaveLength(0);
  session("peer");
  expect(readUpdates().alerts[0].text).toContain("Please check");
  expect(JSON.stringify(readUpdates())).not.toContain("Internal only");
  acknowledge();
  expect(readUpdates().alerts[0].read).toBe(true);
});

test("announcement scheduling, editing, read state and dismissal are per account", () => {
  saveNotice({...notice,published:false});
  const { id } = readRecords().announcements[0];
  expect(readUpdates().notices).toHaveLength(0);
  expect(() => saveNotice({...notice,id,end:"2000-01-01"})).toThrow();
  saveNotice({...notice,id,start:"2999-01-01"});
  expect(readUpdates().alerts).toHaveLength(0);
  saveNotice({...notice,id,start:"2000-01-01",end:"2001-01-01"});
  expect(readUpdates().notices).toHaveLength(0);
  saveNotice({...notice,id});
  session("peer");
  expect(readUpdates().alerts[0].read).toBe(false);
  acknowledge(id);
  expect(readUpdates().notices).toHaveLength(0);
  session("other");
  expect(readUpdates().notices).toHaveLength(1);
  session("staff");
  removeNotice(id);
  expect(readUpdates().alerts).toHaveLength(0);
});

test("analytics reflects report dates and outcomes, no invented empty rate", async () => {
  const data = await adminOverview();
  expect(analytics(data).rate).toBe("No reports");
  data.items = ["Resolved","Lost"].map(status => ({ status,type:"lost",createdAt:"2025-02-01T10:00:00Z",location:"Gym" }));
  expect(analytics(data).rate).toBe("50%");
  expect(analytics(data).charts.Locations).toEqual([["Gym",2]]);
  expect(analytics(data,"2025-03-01").rate).toBe("No reports");
  expect(analytics(data).charts["Monthly registrations"][0][1]).toBe(4);
});

test("backups round-trip proof, reject invalid payloads before writes and omit credentials", async () => {
  await createReport("lost",fields);
  const file = JSON.parse(JSON.stringify(backup()));
  expect(JSON.stringify(file)).not.toMatch(/secret-fixture|salt|token|session|password/);
  const before = localStorage.getItem(keys.records);
  for (const invalid of [{version:2},{records:{...file.records,items:[...file.records.items,...file.records.items]}},
    {records:{...file.records,items:[{...file.records.items[0],password:"bad"}]}},
    {records:{...file.records,claims:[{id:"bad"}]}}]) {
    expect(() => restoreBackup({...file,...invalid})).toThrow();
    expect(localStorage.getItem(keys.records)).toBe(before);
  }
  expect(() => validateBackup({})).toThrow();
  await createReport("found",fields);
  restoreBackup(file);
  expect(readRecords().items).toHaveLength(1);
  expect(readRecords().items[0].proof.privateImageUrl).toEqual(fields.imageData);
  expect(restoreSession().id).toBe("staff");
  expect(readRecords().logs[0].action).toBe("Restore");
  expect(csv([['a"b','=example']])).toContain('a""b');
  expect(csv([["=example"]])).toContain("'=example");
});

test("all export requests omit credentials and leave an activity record", async () => {
  const data = await adminOverview();
  const original = URL.createObjectURL;
  const revoke = URL.revokeObjectURL;
  const timer = jest.spyOn(global,"setTimeout");
  const click = jest.spyOn(HTMLAnchorElement.prototype,"click").mockImplementation(() => {});
  const blobs = [];
  URL.createObjectURL = blob => { blobs.push(blob); return "blob:export"; };
  URL.revokeObjectURL = jest.fn();
  try {
    timer.mockImplementation(callback => callback());
    for (const kind of ["reports","messages","analytics","backup"]) download(kind,data);
    timer.mockRestore();
    expect(click).toHaveBeenCalledTimes(4);
    expect(readRecords().logs.filter(l => l.action === "Export")).toHaveLength(4);
    for (const blob of blobs) {
      const text = await new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsText(blob);
      });
      expect(text).not.toMatch(/secret-fixture|session|password/);
    }
  } finally {
    URL.createObjectURL = original;
    URL.revokeObjectURL = revoke;
  }
});

test("failed restore keeps the complete prior snapshot", async () => {
  const file = backup();
  await createReport("lost",fields);
  const snapshot = localStorage.getItem(keys.records);
  jest.spyOn(Storage.prototype,"setItem").mockImplementation(() => { throw new DOMException("Quota", "QuotaExceededError"); });
  expect(() => restoreBackup(file)).toThrow(/storage is full/);
  expect(localStorage.getItem(keys.records)).toEqual(snapshot);
});

test("workspace navigation shows live counts and removal requires confirmation", async () => {
  window.history.replaceState(null,"","/admin");
  render(<App />);
  expect(await screen.findByRole("heading",{name:"Overview"})).toBeInTheDocument();
  fireEvent.click(screen.getByText("Registered users"));
  fireEvent.change(await screen.findByRole("searchbox"),{target:{value:"peer@"}});
  fireEvent.click(screen.getByRole("button",{name:"Remove student"}));
  const dialog = screen.getByRole("dialog");
  expect(dialog).toHaveTextContent("previous ID");
  fireEvent.keyDown(document,{key:"Escape"});
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(JSON.parse(localStorage.getItem(keys.users))).toHaveLength(4);
});
