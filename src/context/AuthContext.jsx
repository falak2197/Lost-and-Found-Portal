import { createContext, useContext, useState, useEffect, useCallback } from "react";
import * as accounts from "../services/profiles";
import { keys } from "../utils/storage";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    function restore(event) {
      if (event?.key && ![keys.users, keys.session].includes(event.key)) return;
      try {
        setUser(accounts.restoreSession());
        setAuthError("");
      } catch (error) {
        setUser(null);
        setAuthError(error.message);
      } finally {
        setAuthLoading(false);
      }
    }
    restore();
    window.addEventListener("storage", restore);
    return () => window.removeEventListener("storage", restore);
  }, []);

  const login = useCallback(async (email, password) => {
    const account = await accounts.login(email, password);
    setAuthError("");
    setUser(account);
  }, []);

  const logout = useCallback(() => {
    accounts.logout();
    setUser(null);
  }, []);

  const updateUserProfile = useCallback(fields => {
    const updated = accounts.saveProfile(fields);
    setUser(updated);
    return updated;
  }, []);

  const isItemOwner = useCallback(item => Boolean(user && item?.ownerId === user.id), [user]);
  return (
    <AuthContext.Provider value={{
      user, authLoading, authError, isSignedIn: Boolean(user), isAdmin: user?.role === "admin",
      login, register: accounts.register, logout, updateUserProfile, isItemOwner,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
