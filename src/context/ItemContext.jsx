import {
  createContext,
  memo,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import { listClaims, submitClaim, reviewClaim, listItems, createReport, privateDetails, deleteReport, resolveReport, editReport } from "../services/items";
import { adminOverview, reportListing, review, sendMessage } from "../services/moderation";
import { suspendStudent } from "../services/profiles";
import { useAuth } from "./AuthContext";

const ItemContext = createContext(null);

const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

// Only the notification needs to re-render when the timer hides a toast.
export function ItemProvider({ children }) {
  const [toast, setToast] = useState({ message: "", type: "success", visible: false });
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, type = "success") => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ message, type, visible: true });
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 3400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      <ItemDataProvider showToast={showToast}>{children}</ItemDataProvider>
    </ToastContext.Provider>
  );
}

const ItemDataProvider = memo(function ItemDataProvider({ children, showToast }) {
  const { user, isSignedIn, isAdmin } = useAuth();

  const [claims, setClaims] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const [itemsError, setItemsError] = useState("");
  const pending = useRef(null);
  const uid = user?.uid;

  const loadItems = useCallback(async () => {
    if (!uid || !isSignedIn) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setLoadingItems(true);
    setItemsError("");
    try {
      const items = await listItems(controller.signal);
      if (!controller.signal.aborted) {
        setClaims(listClaims() || []);
        setAllItems(items);
      }
    } catch (error) {
      if (!controller.signal.aborted) setItemsError(error.message || "Unable to load reports.");
    } finally {
      if (!controller.signal.aborted) setLoadingItems(false);
    }
  }, [uid, isSignedIn]);

  useEffect(() => {
    setAllItems([]);
    setClaims([]);
    loadItems();
    window.addEventListener("focus", loadItems);
    window.addEventListener("storage", loadItems);
    return () => {
      pending.current?.abort();
      window.removeEventListener("focus", loadItems);
      window.removeEventListener("storage", loadItems);
    };
  }, [loadItems]);

  const lostItems = useMemo(() => allItems.filter(item => item.type === "lost"), [allItems]);
  const foundItems = useMemo(() => allItems.filter(item => item.type === "found"), [allItems]);
  const myItems = useMemo(() => allItems.filter(item => item.ownerId === uid), [allItems, uid]);

  // Local service methods repeat the UI checks before writing.
  const requireItemAccess = useCallback(id => {
    if (!uid || !isSignedIn) throw new Error("Authentication required.");
    const item = allItems.find(entry => entry.id === id);
    if (!item) throw new Error("Item not found.");
    if (!isAdmin && item.ownerId !== uid) throw new Error("Unauthorized: Owner or admin required.");
  }, [uid, isSignedIn, allItems, isAdmin]);

  const getPrivateItemDetails = useCallback(async id => {
    requireItemAccess(id);
    return privateDetails(id);
  }, [requireItemAccess]);

  async function addItemReport(type, fields) {
    if (!isSignedIn) throw new Error("Sign in to submit a report.");
    const created = await createReport(type, fields);
    await loadItems();
    return created;
  }

  async function mutateItem(id, operation, fields) {
    requireItemAccess(id);
    const result = await operation(id, fields);
    await loadItems();
    return result;
  }

  const fetchAdminData = useCallback(async () => {
    if (!isAdmin) throw new Error("Admin authorization required.");
    const data = await adminOverview();
    setAllItems(data.items.filter(item => !item.archived));
    return data;
  }, [isAdmin]);

  async function toggleUserSuspension(id, suspended) {
    if (!isAdmin || uid === id) throw new Error("Admin authorization required.");
    await suspendStudent(id, suspended);
  }

  async function updateModerationReport(id, status, flagged) {
    if (!isAdmin) throw new Error("Admin authorization required.");
    await review(id, status, flagged);
    await loadItems();
  }

  return (
    <ItemContext.Provider
      value={{
        allItems,
        claims,
        submitClaim: async (id, reason) => {
          submitClaim(id, reason);
          await loadItems();
        },
        reviewClaim: async (id, accept) => {
          reviewClaim(id, accept);
          await loadItems();
        },
        lostItems,
        foundItems,
        myItems,
        loadingLost: loadingItems,
        loadingFound: loadingItems,
        loadingItems,
        itemsError,
        showToast,
        loadItems,
        addItemReport,
        getPrivateItemDetails,
        deleteItem: id => mutateItem(id, deleteReport),
        markItemResolved: id => mutateItem(id, resolveReport),
        editItem: (id, fields) => mutateItem(id, editReport, fields),
        submitModerationReport: reportListing,
        fetchAdminData,
        toggleUserSuspension,
        updateModerationReport,
        saveContactMessage: sendMessage,
      }}
    >
      {children}
    </ItemContext.Provider>
  );
});

export function useItems() {
  const context = useContext(ItemContext);
  if (!context) {
    throw new Error("useItems must be used within an ItemProvider");
  }
  return context;
}
