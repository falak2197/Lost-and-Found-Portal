import { createContext, useContext, useState, useEffect, useCallback } from "react";
import * as accounts from "../services/profiles";
import { TOKEN_KEY } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    let pending;
    function expired(event) {
      pending?.abort();
      setUser(null);
      setAuthError(event.detail || "");
      setAuthLoading(false);
    }
    async function restore(event) {
      if (event?.key && event.key !== TOKEN_KEY) return;
      pending?.abort();
      pending = new AbortController();
      const { signal } = pending;
      setAuthLoading(true);
      setUser(null);
      try {
        const account = await accounts.restoreSession(signal);
        if (signal.aborted) return;
        setUser(account);
        setAuthError("");
      } catch (error) {
        if (signal.aborted) return;
        setUser(null);
        setAuthError(error.message);
      } finally {
        if (!signal.aborted) setAuthLoading(false);
      }
    }
    window.addEventListener("auth:expired", expired);
    window.addEventListener("storage", restore);
    void restore();
    return () => {
      pending?.abort();
      window.removeEventListener("auth:expired", expired);
      window.removeEventListener("storage", restore);
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const account = await accounts.login(email, password);
    setAuthError("");
    setUser(account);
  }, []);

  const logout = useCallback(async () => {
    await accounts.logout();
    setAuthError("");
    setUser(null);
  }, []);

  const updateUserProfile = useCallback(async fields => {
    const updated = await accounts.saveProfile(fields);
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
