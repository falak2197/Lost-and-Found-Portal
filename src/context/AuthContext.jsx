import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import {
  isCollegeEmail,
  initializePortalStorage,
  getStoredUsers,
  saveStoredUsers,
  getCurrentUserId,
  setCurrentUserId,
  sanitizeUser,
  generateId,
} from "../utils/storage";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    initializePortalStorage();

    const currentUid = getCurrentUserId();
    if (currentUid) {
      const users = getStoredUsers();
      const found = users.find((u) => (u.uid || u.id) === currentUid);
      if (found && !found.suspended && isCollegeEmail(found.email)) {
        setUser({ ...sanitizeUser(found), profileLoaded: true });
      } else {
        setCurrentUserId("");
        setUser(null);
      }
    } else {
      setUser(null);
    }

    setAuthLoading(false);
  }, []);

  const register = useCallback(
    async ({ name, email, phone, studentId, department, year, password }) => {
      initializePortalStorage();

      const cleanEmail = (email || "").trim().toLowerCase();
      if (!isCollegeEmail(cleanEmail)) {
        throw new Error(
          "Only official college email addresses are allowed to register."
        );
      }

      const users = getStoredUsers();
      const duplicate = users.some(
        (u) => (u.email || "").trim().toLowerCase() === cleanEmail
      );
      if (duplicate) {
        throw new Error(
          "This college email is already registered. Please log in instead."
        );
      }

      const now = new Date().toISOString();
      const uid = generateId("usr");
      const newUser = {
        uid,
        id: uid,
        name: (name || "").trim(),
        email: cleanEmail,
        password,
        studentId: (studentId || "").trim(),
        department: (department || "").trim(),
        year: (year || "").trim(),
        phone: (phone || "").trim(),
        role: "student",
        suspended: false,
        emailVerified: true,
        reportCount: 0,
        createdAt: now,
        updatedAt: now,
      };

      saveStoredUsers([...users, newUser]);

      return {
        uid,
        email: cleanEmail,
        name: newUser.name,
      };
    },
    []
  );

  const login = useCallback(async (email, password) => {
    initializePortalStorage();

    const cleanEmail = (email || "").trim().toLowerCase();
    if (!isCollegeEmail(cleanEmail)) {
      throw new Error(
        "Access restricted: Please sign in using your verified college email ID."
      );
    }

    const users = getStoredUsers();
    const matched = users.find(
      (u) =>
        (u.email || "").trim().toLowerCase() === cleanEmail &&
        u.password === password
    );

    if (!matched) {
      throw new Error(
        "Invalid college email or password. Please verify and try again."
      );
    }

    if (matched.suspended) {
      throw new Error(
        "Your account has been suspended by campus administration. Please contact the Lost & Found office."
      );
    }

    const safeProfile = { ...sanitizeUser(matched), profileLoaded: true };
    setCurrentUserId(safeProfile.uid);
    setUser(safeProfile);
    return safeProfile;
  }, []);

  const logout = useCallback(async () => {
    setCurrentUserId("");
    setUser(null);
  }, []);

  const resetPassword = useCallback(async (email) => {
    initializePortalStorage();
    const cleanEmail = (email || "").trim().toLowerCase();
    if (!isCollegeEmail(cleanEmail)) {
      throw new Error("Please enter your registered college email address.");
    }
    const users = getStoredUsers();
    const exists = users.some(
      (u) => (u.email || "").trim().toLowerCase() === cleanEmail
    );
    if (!exists) {
      throw new Error("No registered account found for that college email address.");
    }
    return { handledLocally: true, email: cleanEmail };
  }, []);

  const updateUserProfile = useCallback(
    async (updates) => {
      if (!user?.uid) {
        throw new Error("You must be signed in to update your profile.");
      }

      const allowedUpdates = {
        name: (updates.name || user.name || "").trim(),
        phone: (updates.phone || user.phone || "").trim(),
        studentId: (updates.studentId || user.studentId || "").trim(),
        department: (updates.department || user.department || "").trim(),
        year: (updates.year || user.year || "").trim(),
        updatedAt: new Date().toISOString(),
      };

      const users = getStoredUsers();
      const updatedUsers = users.map((u) =>
        (u.uid || u.id) === user.uid ? { ...u, ...allowedUpdates } : u
      );
      saveStoredUsers(updatedUsers);

      setUser((prev) => (prev ? { ...prev, ...allowedUpdates } : prev));
      return allowedUpdates;
    },
    [user]
  );

  const isVerifiedStudent = Boolean(
    user &&
      user.emailVerified &&
      isCollegeEmail(user.email) &&
      !user.suspended
  );

  const isAdmin = Boolean(isVerifiedStudent && user.role === "admin");

  const isItemOwner = useCallback(
    (item) => {
      if (!item || !user?.uid) return false;
      const ownerId = item.ownerId || item.userId;
      return Boolean(ownerId && String(user.uid) === String(ownerId));
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        isVerifiedStudent,
        isAdmin,
        login,
        register,
        logout,
        resetPassword,
        updateUserProfile,
        isItemOwner,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
