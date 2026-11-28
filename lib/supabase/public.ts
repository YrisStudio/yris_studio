import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;

// Lecture des données publiques (articles, collections) sans lire les cookies du visiteur :
// les pages qui s'en servent peuvent être préparées à l'avance et servies tout de suite.
export function createPublicClient() {
  if (!url || !key) return null;
  client ??= createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}
