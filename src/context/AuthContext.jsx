import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendEmailVerification,
  sendPasswordResetEmail,
  onAuthStateChanged,
  updateProfile,
} from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import {
  auth,
  db,
  isFirebaseConfigured,
  isCollegeEmail,
} from "../firebase/config";

const AuthContext = createContext(null);

function mapFirebaseAuthError(err) {
  const code = err?.code || "";
  switch (code) {
    case "auth/email-already-in-use":
      return "This college email is already registered. Please log in instead.";
    case "auth/invalid-email":
      return "Please enter a valid college email address.";
    case "auth/weak-password":
      return "Password is too weak. Please use at least 6 characters.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Invalid college email or password. Please verify and try again.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a few minutes before trying again.";
    default:
      return err?.message || "Authentication failed. Please try again.";
  }
}

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(isFirebaseConfigured);

  const loadUserProfile = useCallback(async (fbUser) => {
    if (!fbUser || !db) {
      setUser(null);
      return null;
    }

    if (!fbUser.emailVerified || !isCollegeEmail(fbUser.email)) {
      setUser({
        uid: fbUser.uid,
        id: fbUser.uid,
        name: fbUser.displayName || "Student",
        email: fbUser.email || "",
        emailVerified: Boolean(fbUser.emailVerified),
        role: "student",
        suspended: false,
        profileLoaded: false,
      });
      return null;
    }

    const userRef = doc(db, "users", fbUser.uid);
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const data = snap.data();
      if (!data.emailVerified && fbUser.emailVerified) {
        try {
          await updateDoc(userRef, {
            emailVerified: true,
            updatedAt: new Date().toISOString(),
          });
        } catch {
          // Non-blocking sync
        }
      }
      const merged = {
        ...data,
        uid: fbUser.uid,
        id: fbUser.uid,
        emailVerified: Boolean(fbUser.emailVerified),
        profileLoaded: true,
      };
      setUser(merged);
      return merged;
    }

    // Create a baseline profile if the auth account existed prior to profile creation
    const fallbackProfile = {
      uid: fbUser.uid,
      name: fbUser.displayName || "College Student",
      email: (fbUser.email || "").toLowerCase(),
      studentId: "",
      department: "",
      year: "",
      phone: "",
      role: "student",
      suspended: false,
      emailVerified: true,
      reportCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await setDoc(userRef, fallbackProfile);
    const merged = { ...fallbackProfile, id: fbUser.uid, profileLoaded: true };
    setUser(merged);
    return merged;
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        try {
          await loadUserProfile(fbUser);
        } catch {
          setUser(null);
        }
      } else {
        setUser(null);
      }
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, [loadUserProfile]);

  const register = useCallback(
    async ({ name, email, phone, studentId, department, year, password }) => {
      if (!isFirebaseConfigured || !auth || !db) {
        throw new Error(
          "Firebase is not configured. Copy .env.example to .env and add your Firebase keys."
        );
      }

      const cleanEmail = email.trim().toLowerCase();
      if (!isCollegeEmail(cleanEmail)) {
        throw new Error(
          "Only official college email addresses are allowed to register."
        );
      }

      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: name.trim() });

        const profileData = {
          uid: cred.user.uid,
          name: name.trim(),
          email: cleanEmail,
          studentId: studentId.trim(),
          department: department.trim(),
          year: year.trim(),
          phone: phone.trim(),
          role: "student",
          suspended: false,
          emailVerified: false,
          reportCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        await setDoc(doc(db, "users", cred.user.uid), profileData);
        await sendEmailVerification(cred.user);

        return {
          uid: cred.user.uid,
          email: cleanEmail,
          verificationSent: true,
        };
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err));
      }
    },
    []
  );

  const login = useCallback(
    async (email, password) => {
      if (!isFirebaseConfigured || !auth) {
        throw new Error(
          "Firebase is not configured. Copy .env.example to .env and add your Firebase keys."
        );
      }

      const cleanEmail = email.trim().toLowerCase();
      if (!isCollegeEmail(cleanEmail)) {
        throw new Error(
          "Access restricted: Please sign in using your verified college email ID."
        );
      }

      try {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        await cred.user.reload();
        const refreshedUser = auth.currentUser || cred.user;
        setFirebaseUser(refreshedUser);

        if (!refreshedUser.emailVerified) {
          throw new Error(
            "EMAIL_NOT_VERIFIED: Your college email is not verified yet. Please check your inbox/spam folder and click the verification link."
          );
        }

        const profile = await loadUserProfile(refreshedUser);
        if (profile && profile.suspended) {
          await signOut(auth);
          setUser(null);
          throw new Error(
            "Your account has been suspended by campus administration. Please contact the Lost & Found office."
          );
        }

        return profile;
      } catch (err) {
        if (String(err?.message || "").startsWith("EMAIL_NOT_VERIFIED:")) {
          throw err;
        }
        throw new Error(mapFirebaseAuthError(err));
      }
    },
    [loadUserProfile]
  );

  const logout = useCallback(async () => {
    if (auth) {
      await signOut(auth);
    }
    setFirebaseUser(null);
    setUser(null);
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth || !auth.currentUser) {
      throw new Error("Please sign in first to resend your verification email.");
    }
    try {
      await sendEmailVerification(auth.currentUser);
      return true;
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const refreshVerificationStatus = useCallback(async () => {
    if (!auth || !auth.currentUser) {
      return false;
    }
    await auth.currentUser.reload();
    const updated = auth.currentUser;
    setFirebaseUser({ ...updated });
    if (updated.emailVerified) {
      await loadUserProfile(updated);
      return true;
    }
    return false;
  }, [loadUserProfile]);

  const resetPassword = useCallback(async (email) => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error("Firebase is not configured.");
    }
    const cleanEmail = (email || "").trim().toLowerCase();
    if (!isCollegeEmail(cleanEmail)) {
      throw new Error("Please enter your registered college email address.");
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      return true;
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const updateUserProfile = useCallback(
    async (updates) => {
      if (!db || !user?.uid) {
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

      await updateDoc(doc(db, "users", user.uid), allowedUpdates);
      if (auth?.currentUser && allowedUpdates.name) {
        try {
          await updateProfile(auth.currentUser, { displayName: allowedUpdates.name });
        } catch {
          // Non-blocking
        }
      }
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
        firebaseUser,
        authLoading,
        isVerifiedStudent,
        isAdmin,
        login,
        register,
        logout,
        resendVerificationEmail,
        refreshVerificationStatus,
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
