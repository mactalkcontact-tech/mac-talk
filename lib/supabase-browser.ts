import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://gprdmwjqgyrvqrgjkycc.supabase.co";
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_uBlQa2v-VS9OYVRk3FEE4A_CwmVPVH4";

let client: SupabaseClient | null = null;
export function getSupabaseBrowser() {
  if (!client) client = createClient(url, key);
  return client;
}
