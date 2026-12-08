import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase";
import { AuthContext } from "./authContext";

const VISITOR_KEY = "curiously_visitor_id";

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined); // undefined = still checking
  const [extra, setExtra] = useState({ userId: null, profile: null, isAdmin: false });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) setSession(data.session || null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, next) => setSession(next || null));
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  const user = session?.user || null;
  const userId = user?.id || null;

  useEffect(() => {
    if (!userId) return undefined;
    let alive = true;

    async function loadAccount() {
      const [profileResult, adminResult] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
        supabase.rpc("is_admin"),
      ]);
      if (!alive) return;
      setExtra({ userId, profile: profileResult.data || null, isAdmin: adminResult.data === true });

      // One-time: carry this browser's anonymous saved stories into the account.
      const flag = `curiously_bookmarks_migrated_${userId}`;
      const visitorId = localStorage.getItem(VISITOR_KEY);
      if (visitorId && !localStorage.getItem(flag)) {
        const { data: old } = await supabase.from("article_bookmarks").select("article_id").eq("visitor_id", visitorId);
        if (old?.length) {
          await supabase.from("user_bookmarks").upsert(
            old.map((r) => ({ user_id: userId, article_id: r.article_id })),
            { onConflict: "user_id,article_id", ignoreDuplicates: true }
          );
        }
        localStorage.setItem(flag, "1");
      }
    }

    loadAccount();
    return () => { alive = false; };
  }, [userId, reloadKey]);

  const refreshProfile = useCallback(() => setReloadKey((n) => n + 1), []);
  const signOut = useCallback(async () => { await supabase.auth.signOut(); }, []);

  const value = useMemo(() => {
    const ready = !userId || extra.userId === userId;
    return {
      user,
      profile: ready ? extra.profile : null,
      isAdmin: ready ? extra.isAdmin : false,
      loading: session === undefined || !ready,
      refreshProfile,
      signOut,
    };
  }, [user, userId, extra, session, refreshProfile, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
