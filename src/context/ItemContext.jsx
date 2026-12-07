import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  writeBatch,
} from "firebase/firestore";
import { ref as storageRef, uploadBytes, getDownloadURL } from "firebase/storage";
import {
  db,
  storage,
  isFirebaseConfigured,
  ENABLE_FIREBASE_STORAGE,
} from "../firebase/config";
import { useAuth } from "./AuthContext";

const ItemContext = createContext(null);

function sortByCreatedDesc(list) {
  return [...list].sort((a, b) => {
    const tA = new Date(a.createdAt || a.reportedAt || 0).getTime();
    const tB = new Date(b.createdAt || b.reportedAt || 0).getTime();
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

  const uploadPrivateImageIfNeeded = useCallback(
    async (folderPath, file, compressedDataUrl) => {
      if (ENABLE_FIREBASE_STORAGE && storage && file) {
        const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const fileRef = storageRef(storage, `${folderPath}/${safeName}`);
        await uploadBytes(fileRef, file);
        return getDownloadURL(fileRef);
      }
      return compressedDataUrl || "";
    },
    []
  );

  const loadItems = useCallback(async () => {
    if (!isFirebaseConfigured || !db || !isVerifiedStudent) {
      setAllItems([]);
      setLoadingItems(false);
      return [];
    }

    setLoadingItems(true);
    try {
      const snap = await getDocs(collection(db, "items"));
      const items = sortByCreatedDesc(
        snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      );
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
    if (!isFirebaseConfigured || !db || !isVerifiedStudent || !user?.uid) {
      setMyClaims([]);
      setIncomingClaims([]);
      setLoadingClaims(false);
      return;
    }

    setLoadingClaims(true);
    try {
      const myQuery = query(
        collection(db, "claims"),
        where("claimantId", "==", user.uid)
      );
      const ownerQuery = query(
        collection(db, "claims"),
        where("itemOwnerId", "==", user.uid)
      );

      const [mySnap, ownerSnap] = await Promise.all([
        getDocs(myQuery),
        getDocs(ownerQuery),
      ]);

      setMyClaims(
        sortByCreatedDesc(mySnap.docs.map((d) => ({ id: d.id, ...d.data() })))
      );
      setIncomingClaims(
        sortByCreatedDesc(ownerSnap.docs.map((d) => ({ id: d.id, ...d.data() })))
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
   * Saves public listing fields to items/{id} and private verification & contact
   * fields to items/{id}/private/details atomically.
   */
  const addItemReport = useCallback(
    async (type, formData) => {
      if (!isFirebaseConfigured || !db || !isVerifiedStudent || !user?.uid) {
        throw new Error("You must be a verified college student to submit a report.");
      }

      const itemRef = doc(collection(db, "items"));
      const now = new Date().toISOString();

      const privateImageUrl = await uploadPrivateImageIfNeeded(
        `items/${user.uid}/${itemRef.id}`,
        formData.imageFile,
        formData.imageData
      );

      const publicDoc = {
        id: itemRef.id,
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
        privateImageUrl: privateImageUrl || "",
        contactName: formData.contactName.trim(),
        contactEmail: formData.contactEmail.trim(),
        contactPhone: formData.contactPhone.trim(),
        updatedAt: now,
      };

      const batch = writeBatch(db);
      batch.set(itemRef, publicDoc);
      batch.set(doc(db, "items", itemRef.id, "private", "details"), privateDoc);
      await batch.commit();

      await loadItems();
      return publicDoc;
    },
    [isVerifiedStudent, user?.uid, uploadPrivateImageIfNeeded, loadItems]
  );

  const getPrivateItemDetails = useCallback(
    async (itemId) => {
      if (!isFirebaseConfigured || !db || !isVerifiedStudent) {
        throw new Error("Verified college authentication required.");
      }
      const privRef = doc(db, "items", itemId, "private", "details");
      const snap = await getDoc(privRef);
      return snap.exists() ? snap.data() : null;
    },
    [isVerifiedStudent]
  );

  const deleteItem = useCallback(
    async (itemId) => {
      if (!isFirebaseConfigured || !db || !isVerifiedStudent) {
        throw new Error("Authentication required.");
      }
      try {
        await deleteDoc(doc(db, "items", itemId, "private", "details"));
      } catch {
        // Private doc may not exist if item was legacy/minimal
      }
      await deleteDoc(doc(db, "items", itemId));
      setAllItems((prev) => prev.filter((it) => it.id !== itemId));
    },
    [isVerifiedStudent]
  );

  const markItemResolved = useCallback(
    async (itemId) => {
      if (!isFirebaseConfigured || !db || !isVerifiedStudent || !user?.uid) {
        throw new Error("Authentication required.");
      }
      const now = new Date().toISOString();
      await updateDoc(doc(db, "items", itemId), {
        status: "Resolved",
        resolvedAt: now,
        resolvedBy: user.uid,
        updatedAt: now,
      });
      await loadItems();
    },
    [isVerifiedStudent, user?.uid, loadItems]
  );

  const submitClaim = useCallback(
    async (item, claimData) => {
      if (!isFirebaseConfigured || !db || !isVerifiedStudent || !user?.uid) {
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

      const duplicatePending = myClaims.some(
        (c) => c.itemId === item.id && c.status === "Pending"
      );
      if (duplicatePending) {
        throw new Error("You already have a pending claim for this item.");
      }

      const claimRef = doc(collection(db, "claims"));
      const now = new Date().toISOString();

      const proofImageUrl = await uploadPrivateImageIfNeeded(
        `claims/${claimRef.id}/${user.uid}`,
        claimData.proofImageFile,
        claimData.proofImageData
      );

      const claimDoc = {
        id: claimRef.id,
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
        proofImageUrl: proofImageUrl || "",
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

      const batch = writeBatch(db);
      batch.set(claimRef, claimDoc);
      batch.set(
        doc(db, "claims", claimRef.id, "private", "contact"),
        privateContactDoc
      );

      if (item.status === "Lost" || item.status === "Found") {
        batch.update(doc(db, "items", item.id), {
          status: "Pending Claim",
          updatedAt: now,
        });
      }

      await batch.commit();
      await Promise.all([loadItems(), loadClaims()]);
      return claimDoc;
    },
    [
      isVerifiedStudent,
      user,
      myClaims,
      uploadPrivateImageIfNeeded,
      loadItems,
      loadClaims,
    ]
  );

  const reviewClaim = useCallback(
    async (claim, decision, reviewNote = "") => {
      if (!isFirebaseConfigured || !db || !isVerifiedStudent || !user?.uid) {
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
        const privSnap = await getDoc(
          doc(db, "items", claim.itemId, "private", "details")
        );
        if (privSnap.exists()) {
          const priv = privSnap.data();
          ownerContact = {
            name: priv.contactName || "",
            email: priv.contactEmail || "",
            phone: priv.contactPhone || "",
          };
        } else {
          ownerContact = {
            name: user.name || "Campus Staff",
            email: user.email || "",
            phone: user.phone || "",
          };
        }
      }

      const batch = writeBatch(db);
      batch.update(doc(db, "claims", claim.id), {
        status: decision,
        ownerContact,
        reviewNote: (reviewNote || "").trim(),
        reviewedBy: user.uid,
        reviewedAt: now,
        updatedAt: now,
      });

      if (decision === "Approved") {
        batch.update(doc(db, "items", claim.itemId), {
          status: "Claimed",
          approvedClaimId: claim.id,
          approvedClaimantId: claim.claimantId,
          updatedAt: now,
        });
      } else {
        const itemSnap = await getDoc(doc(db, "items", claim.itemId));
        if (itemSnap.exists() && itemSnap.data().status === "Pending Claim") {
          const itemData = itemSnap.data();
          const otherPending = incomingClaims.some(
            (c) =>
              c.itemId === claim.itemId &&
              c.id !== claim.id &&
              c.status === "Pending"
          );
          if (!otherPending) {
            batch.update(doc(db, "items", claim.itemId), {
              status: itemData.type === "found" ? "Found" : "Lost",
              updatedAt: now,
            });
          }
        }
      }

      await batch.commit();
      await Promise.all([loadItems(), loadClaims()]);
    },
    [isVerifiedStudent, user, isAdmin, incomingClaims, loadItems, loadClaims]
  );

  const getApprovedClaimantContact = useCallback(
    async (claimId) => {
      if (!isFirebaseConfigured || !db || !isVerifiedStudent) {
        throw new Error("Authentication required.");
      }
      const contactSnap = await getDoc(
        doc(db, "claims", claimId, "private", "contact")
      );
      return contactSnap.exists() ? contactSnap.data() : null;
    },
    [isVerifiedStudent]
  );

  const submitModerationReport = useCallback(
    async ({ targetType, targetId, itemId = "", itemName = "", reportedUserId = "", reason }) => {
      if (!isFirebaseConfigured || !db || !isVerifiedStudent || !user?.uid) {
        throw new Error("Verified college login is required.");
      }
      if (!(reason || "").trim()) {
        throw new Error("Please enter a reason for reporting.");
      }

      await addDoc(collection(db, "moderationReports"), {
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
      });
    },
    [isVerifiedStudent, user]
  );

  const fetchAdminData = useCallback(async () => {
    if (!isFirebaseConfigured || !db || !isAdmin) {
      throw new Error("Admin authorization required.");
    }

    const [usersSnap, itemsSnap, claimsSnap, reportsSnap, messagesSnap] =
      await Promise.all([
        getDocs(collection(db, "users")),
        getDocs(collection(db, "items")),
        getDocs(collection(db, "claims")),
        getDocs(collection(db, "moderationReports")),
        getDocs(collection(db, "contactMessages")),
      ]);

    return {
      students: sortByCreatedDesc(
        usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
      ),
      items: sortByCreatedDesc(
        itemsSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
      ),
      claims: sortByCreatedDesc(
        claimsSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
      ),
      moderationReports: sortByCreatedDesc(
        reportsSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
      ),
      contactMessages: sortByCreatedDesc(
        messagesSnap.docs.map((d) => ({ id: d.id, ...d.data() }))
      ),
    };
  }, [isAdmin]);

  const toggleUserSuspension = useCallback(
    async (targetUid, suspended) => {
      if (!isFirebaseConfigured || !db || !isAdmin) {
        throw new Error("Admin authorization required.");
      }
      if (targetUid === user?.uid) {
        throw new Error("You cannot suspend your own admin account.");
      }
      await updateDoc(doc(db, "users", targetUid), {
        suspended: Boolean(suspended),
        updatedAt: new Date().toISOString(),
      });
    },
    [isAdmin, user?.uid]
  );

  const updateModerationReport = useCallback(
    async (reportId, status, itemIdToFlag = "", flagged = null) => {
      if (!isFirebaseConfigured || !db || !isAdmin) {
        throw new Error("Admin authorization required.");
      }
      const now = new Date().toISOString();
      await updateDoc(doc(db, "moderationReports", reportId), {
        status,
        reviewedBy: user?.uid || "",
        reviewedAt: now,
      });
      if (itemIdToFlag && flagged !== null) {
        await updateDoc(doc(db, "items", itemIdToFlag), {
          flagged: Boolean(flagged),
          updatedAt: now,
        });
      }
      await loadItems();
    },
    [isAdmin, user?.uid, loadItems]
  );

  const saveContactMessage = useCallback(async (messageObj) => {
    if (!isFirebaseConfigured || !db) {
      throw new Error(
        "Firebase is not configured yet. Please configure .env first."
      );
    }
    const docRef = await addDoc(collection(db, "contactMessages"), {
      ...messageObj,
      createdAt: new Date().toISOString(),
    });
    return { id: docRef.id, ...messageObj };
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
