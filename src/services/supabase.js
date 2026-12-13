import { createClient } from "@supabase/supabase-js";
import { campusEnv } from "../utils/campusEnv";

const url = campusEnv.VITE_SUPABASE_URL;
const key = campusEnv.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key?.startsWith("sb_publishable_")) {
  throw new Error("Configure your Supabase project URL and browser publishable key in .env.local.");
}

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
