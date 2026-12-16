import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "../src/App";
import { mockSession } from "./mockSession";
import * as items from "../src/services/items";

jest.mock("../src/services/items");

const item = { id: "one", ownerId: "owner", type: "lost", itemName: "Watch", category: "jewellery",
  location: "Central Library", locationCode: "library", description: "Blue watch", status: "Lost", date: "2025-02-01" };

function open(path, uid = "owner") {
  window.history.replaceState(null, "", path);
  window.scrollTo = jest.fn();
  mockSession(uid);
  items.listItems.mockResolvedValue([item]);
  items.privateDetails.mockResolvedValue({ contactName: "Private student" });
  render(<App />);
}

test("the dashboard counts active listings and only the signed-in owner's active reports", async () => {
  items.listItems.mockResolvedValueOnce([
    item,
    { ...item, id: "two", ownerId: "peer", type: "found", status: "Found" },
    { ...item, id: "three", ownerId: "peer" },
    { ...item, id: "four", status: "Resolved" },
  ]);
  open("/");
  expect(await screen.findByRole("link", { name: "Lost Items 2" })).toHaveAttribute("href", "/lost-items");
  expect(screen.getByRole("link", { name: "Found Items 1" })).toHaveAttribute("href", "/found-items");
  expect(screen.getByRole("link", { name: "My Reports 1" })).toHaveAttribute("href", "/profile");
});

test("the public homepage uses top navigation without an admin sidebar", async () => {
  open("/", null);
  expect(await screen.findByRole("link", { current: "page" })).toHaveAccessibleName("Home");
  expect(screen.queryByRole("button", { name: "Collapse sidebar" })).not.toBeInTheDocument();
  expect(screen.getByAltText("Lost and Found illustration")).toBeInTheDocument();
  expect(screen.queryByText("Active reports")).not.toBeInTheDocument();
});

test("the admin sidebar can collapse and expand without changing the active route", async () => {
  mockSession("staff", { role: "admin" });
  open("/admin", null);
  const toggle = await screen.findByRole("button", { name: "Collapse sidebar" });
  fireEvent.click(toggle);
  expect(toggle).toHaveAccessibleName("Expand sidebar");
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByRole("link", { current: "page" })).toHaveAccessibleName("Overview");
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText("Active reports")).toBeInTheDocument();
});

test("public signup offers only the reporting agreement and no role selection", async () => {
  open("/signup", null);
  expect(await screen.findByRole("heading", { name: "Create Account" })).toBeInTheDocument();
  expect(screen.getAllByRole("checkbox")).toHaveLength(1);
  expect(screen.getByRole("checkbox", { name: /report items truthfully/i })).toBeRequired();
  expect(screen.queryByText(/admin|demo/i)).not.toBeInTheDocument();
});

test("deep link to a protected edit page redirects signed-out visitors", async () => {
  open("/lost-items/one/edit", null);
  expect(await screen.findByText("Welcome Back")).toBeInTheDocument();
  expect(items.listItems).not.toHaveBeenCalled();
});

test("opening and editing an owned report preserves its nested route", async () => {
  open("/lost-items");
  fireEvent.click(await screen.findByText("View Details"));
  expect(await screen.findByText("Private student")).toBeInTheDocument();
  expect(location.pathname).toBe("/lost-items/one");
  fireEvent.click(screen.getByText("Edit report"));
  const input = await screen.findByLabelText(/Item name/);
  expect(location.pathname).toBe("/lost-items/one/edit");
  fireEvent.change(input, { target: { value: "Blue watch" } });
  fireEvent.click(screen.getByText("Save changes"));
  await waitFor(() => expect(items.editReport).toHaveBeenCalledWith("one",
    expect.objectContaining({ itemName: "Blue watch" })));
  await waitFor(() => expect(location.pathname).toBe("/lost-items/one"));
});

test("peer edit URL cannot load proof or change another user's report", async () => {
  open("/lost-items/one/edit", "peer");
  expect(await screen.findByText(/Only the owner or an admin can edit/)).toBeInTheDocument();
  expect(items.privateDetails).not.toHaveBeenCalled();
  expect(screen.queryByText("Save changes")).not.toBeInTheDocument();
});

test("wrong report type produces a report-specific 404", async () => {
  open("/found-items/one");
  expect(await screen.findByText(/404 .* Report not found/)).toBeInTheDocument();
});

test("unknown routes have a real fallback", async () => {
  open("/unknown", null);
  expect(await screen.findByText(/404 .* Page not found/)).toBeInTheDocument();
});

test("found listings search the shared lost feed without exposing another user's proof", async () => {
  items.listItems.mockResolvedValueOnce([item, { ...item, id: "two", type: "found", status: "Found" }]);
  open("/found-items/two", "peer");
  fireEvent.click(await screen.findByText("Find Similar Items"));
  expect(await screen.findByText("100% Match")).toBeInTheDocument();
  expect(items.privateDetails).not.toHaveBeenCalled();
});

test("profile includes resolved reports but excludes other students", async () => {
  items.listItems.mockResolvedValueOnce([{ ...item, status: "Resolved" },
    { ...item, id: "peer", ownerId: "peer", itemName: "Private history" }]);
  open("/profile");
  expect(await screen.findByText("Watch")).toBeInTheDocument();
  expect(screen.queryByText("Private history")).not.toBeInTheDocument();
});

test("student cannot access the staff dashboard", async () => {
  open("/admin");
  expect(await screen.findByText("Access Restricted")).toBeInTheDocument();
});

test("keyboard opens and dismisses the menu and returns focus after closing a report", async () => {
  open("/lost-items");
  const view = await screen.findByText("View Details");
  const toggle = screen.getByRole("button", { name: "Toggle navigation" });
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  fireEvent.keyDown(toggle, { key: "Escape" });
  expect(toggle).toHaveFocus();
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  view.focus();
  fireEvent.click(view);
  const close = await screen.findByRole("button", { name: "Close modal" });
  expect(close).toHaveFocus();
  fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
  expect(screen.getByRole("dialog")).toContainElement(document.activeElement);
  fireEvent.keyDown(document.activeElement, { key: "Escape" });
  await waitFor(() => expect(view).toHaveFocus());
});

test("sort and search share the same filtered feed without reordering the original", async () => {
  items.listItems.mockResolvedValueOnce([item, { ...item, id: "two", itemName: "Bag" }]);
  open("/lost-items");
  await screen.findByText("Watch");
  const first = () => screen.getAllByRole("article")[0];
  const sort = screen.getByLabelText("Sort by");
  fireEvent.change(sort, { target: { value: "name" } });
  expect(first()).toHaveTextContent("Bag");
  fireEvent.change(sort, { target: { value: "newest" } });
  expect(first()).toHaveTextContent("Watch");
  fireEvent.change(screen.getByLabelText("Search Items"), { target: { value: "bag" } });
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(first()).toHaveTextContent("Bag");
});

test("retry distinguishes a failed feed from an empty feed", async () => {
  items.listItems.mockRejectedValueOnce(new Error("Offline"));
  open("/found-items");
  expect(await screen.findByText("Offline")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Retry"));
  expect(await screen.findByText(/No active found items/i)).toBeInTheDocument();
});
