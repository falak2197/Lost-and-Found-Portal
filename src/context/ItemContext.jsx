import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import {
  initializePortalStorage,
  getStoredItems,
  saveStoredItems,
  getStoredPrivateItemDetailsMap,
  saveStoredPrivateItemDetailsMap,
  getStoredModerationReports,
  saveStoredModerationReports,
  getStoredContactMessages,
  saveStoredContactMessages,
  getStoredUsers,
  saveStoredUsers,
  sanitizeUser,
  generateId,
} from "../utils/storage";
import { useAuth } from "./AuthContext";

const ItemContext = createContext(null);

function sortByCreatedDesc(list) {
  return [...list].sort((a, b) => {
    const tA = new Date(a.createdAt || a.reportedAt || a.sentAt || 0).getTime();
    const tB = new Date(b.createdAt || b.reportedAt || b.sentAt || 0).getTime();
    return tB - tA;
  });
}

export function ItemProvider({ children }) {
  const { user, isVerifiedStudent, isAdmin } = useAuth();

  const [allItems, setAllItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(false);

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

  const loadItems = useCallback(async () => {
    if (!isVerifiedStudent) {
      setAllItems([]);
      setLoadingItems(false);
      return [];
    }

    setLoadingItems(true);
    try {
      initializePortalStorage();
      const items = sortByCreatedDesc(getStoredItems());
      setAllItems(items);
      return items;
    } catch (err) {
      showToast(err.message || "Unable to load campus items.", "error");
      return [];
    } finally {
      setLoadingItems(false);
    }
  }, [isVerifiedStudent, showToast]);

  useEffect(() => {
    if (isVerifiedStudent) {
      loadItems();
    } else {
      setAllItems([]);
    }
  }, [isVerifiedStudent, loadItems]);

  const lostItems = allItems.filter((item) => item.type === "lost");
  const foundItems = allItems.filter((item) => item.type === "found");
  const myItems = allItems.filter(
    (item) => user?.uid && item.ownerId === user.uid
  );

  /**
   * Saves public listing fields and private verification & contact fields
   * separately in LocalStorage.
   */
  const addItemReport = useCallback(
    async (type, formData) => {
      if (!isVerifiedStudent || !user?.uid) {
        throw new Error("You must be a verified college student to submit a report.");
      }

      const itemId = generateId("item");
      const now = new Date().toISOString();

      const publicDoc = {
        id: itemId,
        type: type === "found" ? "found" : "lost",
        ownerId: user.uid,
        itemName: formData.itemName.trim(),
        category: formData.category,
        location: formData.location.trim(),
        locationCode: formData.locationCode || "",
        date: formData.date,
        time: formData.time || "",
        description: formData.description.trim(),
        status: type === "found" ? "Found" : "Lost",
        flagged: false,
        createdAt: now,
        updatedAt: now,
      };

      const privateDoc = {
        ownerId: user.uid,
        exactBrandModel: (formData.exactBrandModel || "").trim(),
        serialNumber: (formData.serialNumber || "").trim(),
        identifyingMarks: (formData.identifyingMarks || "").trim(),
        privateDescription: (formData.privateDescription || "").trim(),
        privateImageUrl: formData.imageData || "",
        contactName: formData.contactName.trim(),
        contactEmail: formData.contactEmail.trim(),
        contactPhone: formData.contactPhone.trim(),
        updatedAt: now,
      };

      const prevPrivateMap = getStoredPrivateItemDetailsMap();
      const prevItems = getStoredItems();

      // Save private details (including Base64 image) first so quota errors fail cleanly
      saveStoredPrivateItemDetailsMap({
        ...prevPrivateMap,
        [itemId]: privateDoc,
      });

      try {
        saveStoredItems([publicDoc, ...prevItems]);
      } catch (err) {
        // Roll back private details if saving the public item fails
        saveStoredPrivateItemDetailsMap(prevPrivateMap);
        throw err;
      }

      try {
        const users = getStoredUsers();
        saveStoredUsers(
          users.map((u) =>
            (u.uid || u.id) === user.uid
              ? { ...u, reportCount: (u.reportCount || 0) + 1, updatedAt: now }
              : u
          )
        );
      } catch {
        // Non-blocking report counter update
      }

      await loadItems();
      return publicDoc;
    },
    [isVerifiedStudent, user?.uid, loadItems]
  );

  const getPrivateItemDetails = useCallback(
    async (itemId) => {
      if (!isVerifiedStudent) {
        throw new Error("Verified college authentication required.");
      }
      const detailsMap = getStoredPrivateItemDetailsMap();
      return detailsMap[itemId] || null;
    },
    [isVerifiedStudent]
  );

  const deleteItem = useCallback(
    async (itemId) => {
      if (!isVerifiedStudent || !user?.uid) {
        throw new Error("Authentication required.");
      }

      const items = getStoredItems();
      const target = items.find((it) => it.id === itemId);
      if (target && target.ownerId !== user.uid && !isAdmin) {
        throw new Error("Unauthorized: You can only delete reports that you created.");
      }

      const nextItems = items.filter((it) => it.id !== itemId);
      saveStoredItems(nextItems);

      const detailsMap = getStoredPrivateItemDetailsMap();
      if (detailsMap[itemId]) {
        const { [itemId]: _removed, ...restDetails } = detailsMap;
        saveStoredPrivateItemDetailsMap(restDetails);
      }

      setAllItems(sortByCreatedDesc(nextItems));
    },
    [isVerifiedStudent, user?.uid, isAdmin]
  );

  const markItemResolved = useCallback(
    async (itemId) => {
      if (!isVerifiedStudent || !user?.uid) {
        throw new Error("Authentication required.");
      }
      const now = new Date().toISOString();
      const items = getStoredItems();
      const updatedItems = items.map((it) =>
        it.id === itemId
          ? {
              ...it,
              status: "Resolved",
              resolvedAt: now,
              resolvedBy: user.uid,
              updatedAt: now,
            }
          : it
      );
      saveStoredItems(updatedItems);
      await loadItems();
    },
    [isVerifiedStudent, user?.uid, loadItems]
  );

  const submitModerationReport = useCallback(
    async ({ targetType, targetId, itemId = "", itemName = "", reportedUserId = "", reason }) => {
      if (!isVerifiedStudent || !user?.uid) {
        throw new Error("Verified college login is required.");
      }
      if (!(reason || "").trim()) {
        throw new Error("Please enter a reason for reporting.");
      }

      const reports = getStoredModerationReports();
      const newReport = {
        id: generateId("mod"),
        targetType,
        targetId,
        itemId,
        itemName,
        reportedUserId,
        reportedBy: user.uid,
        reporterEmail: user.email || "",
        reason: reason.trim(),
        status: "Open",
        createdAt: new Date().toISOString(),
      };
      saveStoredModerationReports([newReport, ...reports]);
    },
    [isVerifiedStudent, user]
  );

  const fetchAdminData = useCallback(async () => {
    if (!isAdmin) {
      throw new Error("Admin authorization required.");
    }

    initializePortalStorage();
    return {
      students: sortByCreatedDesc(getStoredUsers().map(sanitizeUser)),
      items: sortByCreatedDesc(getStoredItems()),
      moderationReports: sortByCreatedDesc(getStoredModerationReports()),
      contactMessages: sortByCreatedDesc(getStoredContactMessages()),
    };
  }, [isAdmin]);

  const toggleUserSuspension = useCallback(
    async (targetUid, suspended) => {
      if (!isAdmin) {
        throw new Error("Admin authorization required.");
      }
      if (targetUid === user?.uid) {
        throw new Error("You cannot suspend your own admin account.");
      }
      const users = getStoredUsers();
      const updatedUsers = users.map((u) =>
        (u.uid || u.id) === targetUid
          ? { ...u, suspended: Boolean(suspended), updatedAt: new Date().toISOString() }
          : u
      );
      saveStoredUsers(updatedUsers);
    },
    [isAdmin, user?.uid]
  );

  const updateModerationReport = useCallback(
    async (reportId, status, itemIdToFlag = "", flagged = null) => {
      if (!isAdmin) {
        throw new Error("Admin authorization required.");
      }
      const now = new Date().toISOString();
      const reports = getStoredModerationReports();
      saveStoredModerationReports(
        reports.map((r) =>
          r.id === reportId
            ? { ...r, status, reviewedBy: user?.uid || "", reviewedAt: now }
            : r
        )
      );

      if (itemIdToFlag && flagged !== null) {
        const items = getStoredItems();
        saveStoredItems(
          items.map((it) =>
            it.id === itemIdToFlag
              ? { ...it, flagged: Boolean(flagged), updatedAt: now }
              : it
          )
        );
      }
      await loadItems();
    },
    [isAdmin, user?.uid, loadItems]
  );

  const saveContactMessage = useCallback(async (messageObj) => {
    initializePortalStorage();
    const existing = getStoredContactMessages();
    const savedMsg = {
      ...messageObj,
      id: messageObj.id || generateId("msg"),
      createdAt: messageObj.createdAt || new Date().toISOString(),
    };
    saveStoredContactMessages([savedMsg, ...existing]);
    return savedMsg;
  }, []);

  return (
    <ItemContext.Provider
      value={{
        allItems,
        lostItems,
        foundItems,
        myItems,
        loadingLost: loadingItems,
        loadingFound: loadingItems,
        loadingItems,
        toast,
        showToast,
        loadItems,
        addItemReport,
        getPrivateItemDetails,
        deleteItem,
        markItemResolved,
        submitModerationReport,
        fetchAdminData,
        toggleUserSuspension,
        updateModerationReport,
        saveContactMessage,
      }}
    >
      {children}
    </ItemContext.Provider>
  );
}

export function useItems() {
  const context = useContext(ItemContext);
  if (!context) {
    throw new Error("useItems must be used within an ItemProvider");
  }
  return context;
}
