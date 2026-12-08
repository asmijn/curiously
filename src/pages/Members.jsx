import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../supabase";
import { useAuth } from "../auth/authContext";
import { Lotus, Paisley, Sparkle } from "../components/Doodles";

const KIND = {
  update: { label: "UPDATE", tone: "yellow" },
  newsletter: { label: "NEWSLETTER", tone: "pink" },
  message: { label: "MESSAGE", tone: "blue" },
};

const formatDate = (v) => (v ? new Date(v).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "");

export default function Members() {
  const { user, profile, isAdmin, loading, refreshProfile } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState("");
  const [busy, setBusy] = useState(false);
  const canRead = Boolean(profile?.subscribed) || isAdmin;

  useEffect(() => { document.title = "Members · Curiously"; }, []);

  useEffect(() => {
    if (!canRead) return undefined;
    let alive = true;
    async function load() {
      const { data, error: loadError } = await supabase.from("member_posts")
        .select("id, title, kind, body, published_at, created_at").eq("published", true).order("published_at", { ascending: false });
      if (!alive) return;
      if (loadError) { console.error("Member posts error:", loadError); setError("We couldn't load the members area. Please try again."); }
      else { setPosts(data || []); setOpenId(data?.[0]?.id || ""); }
      setLoadingPosts(false);
    }
    load();
    return () => { alive = false; };
  }, [canRead]);

  async function subscribe() {
    setBusy(true);
    const { error: updateError } = await supabase.from("profiles").update({ subscribed: true }).eq("id", user.id);
    setBusy(false);
    if (updateError) { setError("Something went wrong. Please try again."); return; }
    refreshProfile();
  }

  if (loading) return <main className="mb-page"><p className="hx-empty">LOADING…</p></main>;

  if (!user) {
    return (
      <main className="mb-page">
        <section className="mb-gate">
          <Paisley className="mb-gate-paisley" fill="var(--yellow)" />
          <span className="hx-script">members only</span>
          <h1>The inner <em>circle.</em></h1>
          <p>Updates, messages and newsletters from Curiously, just for subscribers. Free to join.</p>
          <div className="sw-actions">
            <Link to="/account?mode=signup&next=/members" className="hx-btn hx-btn-primary">Create a free account</Link>
            <Link to="/account?next=/members" className="hx-btn hx-btn-ghost">Log in</Link>
          </div>
        </section>
      </main>
    );
  }

  if (!canRead) {
    return (
      <main className="mb-page">
        <section className="mb-gate">
          <Lotus className="mb-gate-lotus" />
          <span className="hx-script">one more step</span>
          <h1>Subscribe to <em>unlock.</em></h1>
          <p>Subscribing is free. You’ll get updates and newsletters by email, and can read them all here.</p>
          {error && <p className="sw-status">{error}</p>}
          <button type="button" className="hx-btn hx-btn-primary" onClick={subscribe} disabled={busy}>{busy ? "One moment…" : "Subscribe, it’s free ✦"}</button>
        </section>
      </main>
    );
  }

  return (
    <main className="mb-page">
      <Sparkle className="ac-spark" style={{ right: "9%", top: 110, width: 26 }} />
      <header className="lb-hero">
        <span className="hx-pill">MEMBERS ONLY</span>
        <h1>From the <em>inside.</em></h1>
        <p className="mb-sub">Updates, messages and newsletters, newest first.</p>
      </header>
      {error && <p className="sw-status">{error}</p>}
      {loadingPosts ? <p className="hx-empty">LOADING…</p> : posts.length === 0 ? (
        <p className="lb-empty mb-empty">Nothing here yet. The first update is coming soon ✦</p>
      ) : (
        <ul className="mb-list">
          {posts.map((post) => {
            const kind = KIND[post.kind] || KIND.update;
            const open = openId === post.id;
            return (
              <li key={post.id} className={`mb-post hx-tone-${kind.tone}`}>
                <button type="button" className="mb-post-head" aria-expanded={open} onClick={() => setOpenId(open ? "" : post.id)}>
                  <span className="hx-pill">{kind.label}</span>
                  <strong>{post.title}</strong>
                  <span className="mb-date">{formatDate(post.published_at || post.created_at)}</span>
                </button>
                {open && <div className="mb-body">{post.body}</div>}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
