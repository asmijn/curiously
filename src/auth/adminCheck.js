import { supabase } from "../supabase";

/*
 * Like supabase.auth.getUser(), but `user` is only returned for real admins
 * (public.is_admin() in supabase/accounts.sql). Readers get `user: null`.
 * Fails closed if the check can't run.
 */
export async function getAdminAuth() {
  const { data, error } = await supabase.auth.getUser();
  const user = data?.user || null;
  if (error || !user) return { data: { user: null }, error };

  const { data: isAdmin, error: adminError } = await supabase.rpc("is_admin");
  if (adminError) {
    console.error("Admin check failed:", adminError);
    return { data: { user: null }, error: adminError };
  }
  return { data: { user: isAdmin === true ? user : null }, error: null };
}
