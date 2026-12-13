import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { supabase } from "../services/supabase";
import { editableFields, loadProfile, saveProfile } from "../services/profiles";
import { isValidEmail } from "../utils/campus";
import { clearLegacyAuth } from "../utils/storage";

const AuthContext = createContext(null);

function normalizeEmail(email) {
  const address = (email || "").trim().toLowerCase();
  if (!isValidEmail(address)) throw new Error("Enter a valid email address.");
  return address;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [sessionEvent, setSessionEvent] = useState(null);

  useEffect(() => {
    clearLegacyAuth();
    // INITIAL_SESSION restores existing sessions. Keep network calls outside the SDK callback.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const id = session?.user?.id;
      setUser(previous => previous?.id === id ? previous : null);
      setSessionEvent({ id, event });
      if (!id) setAuthLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!sessionEvent?.id) return;
    let active = true;
    setAuthError("");
    loadProfile(sessionEvent.id).then(profile => {
      if (active) setUser(profile);
    }).catch(error => {
      if (active) {
        setUser(null);
        setAuthError(error.message);
      }
    }).finally(() => {
      if (active) setAuthLoading(false);
    });
    return () => { active = false; };
  }, [sessionEvent]);

  const register = useCallback(async ({ email, password, ...fields }) => {
    const { error } = await supabase.auth.signUp({
      email: normalizeEmail(email), password,
      options: { data: editableFields(fields), emailRedirectTo: window.location.origin + "/login" },
    });
    if (error) throw error;
  }, []);

  const login = useCallback(async (email, password) => {
    setAuthError("");
    const { error } = await supabase.auth.signInWithPassword({
      email: normalizeEmail(email), password,
    });
    if (error) throw error;
  }, []);

  const logout = useCallback(async () => {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) throw error;
    setUser(null);
    setAuthError("");
  }, []);

  const resetPassword = useCallback(async email => {
    const { error } = await supabase.auth.resetPasswordForEmail(normalizeEmail(email), {
      redirectTo: window.location.origin + "/reset-password",
    });
    if (error) throw error;
  }, []);

  const changePassword = useCallback(async password => {
    if (!user || password.length < 8) throw new Error("Use at least eight characters.");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    await logout();
  }, [user, logout]);

  const updateUserProfile = useCallback(async updates => {
    if (!user) throw new Error("Sign in to edit your profile.");
    const updated = await saveProfile(user.id, updates);
    setUser(current => current?.id === updated.id ? { ...current, ...updated } : current);
    return updated;
  }, [user]);

  const isVerifiedStudent = Boolean(user?.emailVerified && !user.suspended);
  const isAdmin = Boolean(isVerifiedStudent && user.role === "admin");
  const isItemOwner = useCallback(item =>
    Boolean(user && item && (item.ownerId || item.userId) === user.id), [user]);

  return (
    <AuthContext.Provider value={{
      user, authLoading, authError, isVerifiedStudent, isAdmin, login, register,
      logout, resetPassword, changePassword, updateUserProfile, isItemOwner,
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
