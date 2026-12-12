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
  getStoredClaims,
  saveStoredClaims,
  getStoredClaimContactsMap,
  saveStoredClaimContactsMap,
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
  const [myClaims, setMyClaims] = useState([]);
  const [incomingClaims, setIncomingClaims] = useState([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [loadingClaims, setLoadingClaims] = useState(false);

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

  const loadClaims = useCallback(async () => {
    if (!isVerifiedStudent || !user?.uid) {
      setMyClaims([]);
      setIncomingClaims([]);
      setLoadingClaims(false);
      return;
    }

    setLoadingClaims(true);
    try {
      initializePortalStorage();
      const claims = getStoredClaims();
      setMyClaims(
        sortByCreatedDesc(claims.filter((c) => c.claimantId === user.uid))
      );
      setIncomingClaims(
        sortByCreatedDesc(claims.filter((c) => c.itemOwnerId === user.uid))
      );
    } catch (err) {
      showToast(err.message || "Unable to load claims.", "error");
    } finally {
      setLoadingClaims(false);
    }
  }, [isVerifiedStudent, user?.uid, showToast]);

  useEffect(() => {
    if (isVerifiedStudent) {
      loadItems();
      loadClaims();
    } else {
      setAllItems([]);
      setMyClaims([]);
      setIncomingClaims([]);
    }
  }, [isVerifiedStudent, loadItems, loadClaims]);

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
        approvedClaimId: null,
        approvedClaimantId: null,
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

  const submitClaim = useCallback(
    async (item, claimData) => {
      if (!isVerifiedStudent || !user?.uid) {
        throw new Error("Verified college login is required to submit a claim.");
      }
      if (!item || !item.id) {
        throw new Error("Invalid item.");
      }
      if (item.ownerId === user.uid) {
        throw new Error("You cannot submit a claim on your own report.");
      }
      if (item.status === "Resolved") {
        throw new Error("This item has already been marked as Resolved.");
      }

      const existingClaims = getStoredClaims();
      const duplicatePending = existingClaims.some(
        (c) =>
          c.itemId === item.id &&
          c.claimantId === user.uid &&
          c.status === "Pending"
      );
      if (duplicatePending) {
        throw new Error("You already have a pending claim for this item.");
      }

      const claimId = generateId("claim");
      const now = new Date().toISOString();

      const claimDoc = {
        id: claimId,
        itemId: item.id,
        itemType: item.type,
        itemName: item.itemName,
        itemCategory: item.category,
        itemLocation: item.location,
        itemOwnerId: item.ownerId,
        claimantId: user.uid,
        claimantName: user.name || "Verified Student",
        claimantStudentId: user.studentId || "",
        claimantDepartment: user.department || "",
        identifyingDetails: claimData.identifyingDetails.trim(),
        incidentDate: claimData.incidentDate,
        incidentLocation: claimData.incidentLocation.trim(),
        uniqueMarks: claimData.uniqueMarks.trim(),
        additionalProof: (claimData.additionalProof || "").trim(),
        proofImageUrl: claimData.proofImageData || "",
        status: "Pending",
        ownerContact: null,
        reviewNote: "",
        reviewedBy: null,
        reviewedAt: null,
        createdAt: now,
        updatedAt: now,
      };

      const privateContactDoc = {
        claimantId: user.uid,
        name: user.name || "",
        email: user.email || "",
        phone: (claimData.contactPhone || user.phone || "").trim(),
      };

      const prevContactsMap = getStoredClaimContactsMap();
      const prevItems = getStoredItems();

      saveStoredClaimContactsMap({
        ...prevContactsMap,
        [claimId]: privateContactDoc,
      });

      try {
        saveStoredClaims([claimDoc, ...existingClaims]);
        if (item.status === "Lost" || item.status === "Found") {
          saveStoredItems(
            prevItems.map((it) =>
              it.id === item.id
                ? { ...it, status: "Pending Claim", updatedAt: now }
                : it
            )
          );
        }
      } catch (err) {
        saveStoredClaimContactsMap(prevContactsMap);
        saveStoredClaims(existingClaims);
        saveStoredItems(prevItems);
        throw err;
      }

      await Promise.all([loadItems(), loadClaims()]);
      return claimDoc;
    },
    [isVerifiedStudent, user, loadItems, loadClaims]
  );

  const reviewClaim = useCallback(
    async (claim, decision, reviewNote = "") => {
      if (!isVerifiedStudent || !user?.uid) {
        throw new Error("Verified authentication required.");
      }
      if (claim.claimantId === user.uid) {
        throw new Error("A claimant cannot review or approve their own claim.");
      }
      if (claim.itemOwnerId !== user.uid && !isAdmin) {
        throw new Error("Only the item owner or an authorized admin can review this claim.");
      }
      if (decision !== "Approved" && decision !== "Rejected") {
        throw new Error("Invalid claim decision.");
      }

      const now = new Date().toISOString();
      let ownerContact = null;

      if (decision === "Approved") {
        const detailsMap = getStoredPrivateItemDetailsMap();
        const priv = detailsMap[claim.itemId];
        if (priv) {
          ownerContact = {
            name: priv.contactName || "",
            email: priv.contactEmail || "",
            phone: priv.contactPhone || "",
          };
        } else {
          const users = getStoredUsers();
          const ownerUser = users.find(
            (u) => (u.uid || u.id) === claim.itemOwnerId
          );
          ownerContact = {
            name: ownerUser?.name || user.name || "Campus Staff",
            email: ownerUser?.email || user.email || "",
            phone: ownerUser?.phone || user.phone || "",
          };
        }
      }

      const claims = getStoredClaims();
      const updatedClaims = claims.map((c) =>
        c.id === claim.id
          ? {
              ...c,
              status: decision,
              ownerContact,
              reviewNote: (reviewNote || "").trim(),
              reviewedBy: user.uid,
              reviewedAt: now,
              updatedAt: now,
            }
          : c
      );
      saveStoredClaims(updatedClaims);

      const items = getStoredItems();
      let updatedItems = items;

      if (decision === "Approved") {
        updatedItems = items.map((it) =>
          it.id === claim.itemId
            ? {
                ...it,
                status: "Claimed",
                approvedClaimId: claim.id,
                approvedClaimantId: claim.claimantId,
                updatedAt: now,
              }
            : it
        );
      } else {
        const targetItem = items.find((it) => it.id === claim.itemId);
        if (targetItem && targetItem.status === "Pending Claim") {
          const otherPending = updatedClaims.some(
            (c) =>
              c.itemId === claim.itemId &&
              c.id !== claim.id &&
              c.status === "Pending"
          );
          if (!otherPending) {
            updatedItems = items.map((it) =>
              it.id === claim.itemId
                ? {
                    ...it,
                    status: targetItem.type === "found" ? "Found" : "Lost",
                    updatedAt: now,
                  }
                : it
            );
          }
        }
      }

      saveStoredItems(updatedItems);
      await Promise.all([loadItems(), loadClaims()]);
    },
    [isVerifiedStudent, user, isAdmin, loadItems, loadClaims]
  );

  const getApprovedClaimantContact = useCallback(
    async (claimId) => {
      if (!isVerifiedStudent) {
        throw new Error("Authentication required.");
      }
      const contactsMap = getStoredClaimContactsMap();
      return contactsMap[claimId] || null;
    },
    [isVerifiedStudent]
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
      claims: sortByCreatedDesc(getStoredClaims()),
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
        myClaims,
        incomingClaims,
        loadingLost: loadingItems,
        loadingFound: loadingItems,
        loadingItems,
        loadingClaims,
        toast,
        showToast,
        loadItems,
        loadClaims,
        addItemReport,
        getPrivateItemDetails,
        deleteItem,
        markItemResolved,
        submitClaim,
        reviewClaim,
        getApprovedClaimantContact,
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
