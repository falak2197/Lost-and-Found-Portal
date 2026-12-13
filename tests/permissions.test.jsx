import { renderHook, act, waitFor } from "@testing-library/react";
import { AuthProvider, useAuth } from "../src/context/AuthContext";
import { ItemProvider, useItems } from "../src/context/ItemContext";
import * as items from "../src/services/items";

jest.mock("../src/services/items");
import { mockSession } from "./mockSession";

async function session(uid) {
  items.listItems.mockResolvedValue([{ id, ownerId: "owner", type: "found" }]);
  items.privateDetails.mockResolvedValue({ contactName: "Owner" });
  mockSession(uid, { role: uid === "staff" ? "admin" : "student" });
  const { result } = renderHook(() => ({ ...useItems(), ...useAuth() }), {
    wrapper: ({ children }) => <AuthProvider><ItemProvider>{children}</ItemProvider></AuthProvider>,
  });
  await waitFor(() => expect(result.current.authLoading).toBe(false));
  if (uid) await waitFor(() => expect(result.current.allItems).toHaveLength(1));
  return result;
}

const id = "item_seed_found_1";

test.each(["owner", "staff"])("%s can inspect and resolve", async uid => {
  const api = await session(uid);
  await expect(api.current.getPrivateItemDetails(id)).resolves.toMatchObject({ contactName: "Owner" });
  await act(async () => { await api.current.markItemResolved(id); });
  expect(items.resolveReport).toHaveBeenCalledWith(id, undefined);
});

test.each(["", "peer", "staff"])("invalid actions fail without mutation for %s", async uid => {
  const api = await session(uid);
  for (const method of ["getPrivateItemDetails", "markItemResolved", "deleteItem", "editItem"]) {
    await expect(api.current[method]("missing")).rejects.toThrow(uid ? /not found/ : /Authentication/);
    if (uid !== "staff") {
      await expect(api.current[method](id)).rejects.toThrow(uid ? /Unauthorized/ : /Authentication/);
    }
  }
  for (const fn of [items.resolveReport, items.deleteReport, items.editReport, items.privateDetails]) {
    expect(fn).not.toHaveBeenCalled();
  }
});

