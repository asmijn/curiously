import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { supabase } from "../supabase";
import { useAuth } from "../auth/authContext";
import { Lotus, Sparkle } from "../components/Doodles";

const ARTICLE_FIELDS = "id, slug, title, subtitle, cover_image, color, published, categories(name)";
const TONE = { pink: "pink", yellow: "yellow", blue: "blue", lavender: "salmon", mint: "sage" };

function StoryTile({ article, progress, resume }) {
  return (
    <Link to={`/article/${article.slug}${resume ? "?resume=1" : ""}`} className={`lb-tile hx-tone-${TONE[article.color] || "pink"}`}>
      <span className="hx-pill">{article.categories?.name || "STORY"}</span>
      <h3>{article.title}</h3>
      {article.subtitle && <p>{article.subtitle}</p>}
      {typeof progress === "number" && (
        <div className="lb-progress" aria-label={`${Math.round(progress)} percent read`}>
          <span style={{ width: `${Math.max(4, Math.min(100, progress))}%` }} />
          <em>{Math.round(progress)}% READ · CONTINUE →</em>
        </div>
      )}
    </Link>
  );
}

export default function Library() {
  const { user, profile, isAdmin, loading, signOut, refreshProfile } = useAuth();
  const [saved, setSaved] = useState([]);
  const [reading, setReading] = useState([]);
  const [finished, setFinished] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [loadingLists, setLoadingLists] = useState(true);
  const userId = user?.id;

  useEffect(() => { document.title = "Your library · Curiously"; }, []);

  useEffect(() => {
    if (!userId) return undefined;
    let alive = true;
    async function load() {
      const [bookmarks, progress] = await Promise.all([
        supabase.from("user_bookmarks").select(`created_at, articles!inner(${ARTICLE_FIELDS})`).eq("articles.published", true).order("created_at", { ascending: false }),
        supabase.from("reading_progress").select(`progress, completed, updated_at, articles!inner(${ARTICLE_FIELDS})`).eq("articles.published", true).order("updated_at", { ascending: false }),
      ]);
      if (!alive) return;
      if (bookmarks.error) console.error("Bookmarks error:", bookmarks.error);
      if (progress.error) console.error("Progress error:", progress.error);
      const rows = progress.data || [];
      setSaved((bookmarks.data || []).map((r) => r.articles).filter(Boolean));
      setReading(rows.filter((r) => !r.completed && Number(r.progress) >= 2));
      setFinished(rows.filter((r) => r.completed));
      setLoadingLists(false);
    }
    load();
    return () => { alive = false; };
  }, [userId]);

  if (!loading && !user) return <Navigate to="/account?next=/library" replace />;
  if (loading || !user) return <main className="lb-page"><p className="hx-empty">LOADING YOUR LIBRARY…</p></main>;

  const subscribed = Boolean(profile?.subscribed);
  const displayName = profile?.display_name || user.email?.split("@")[0];

  async function toggleSubscription() {
    setBusy(true);
    setMessage("");
    const { error } = await supabase.from("profiles").update({ subscribed: !subscribed }).eq("id", user.id);
    setBusy(false);
    if (error) { console.error("Subscription error:", error); setMessage("Something went wrong. Please try again."); return; }
    refreshProfile();
  }

  async function saveName(event) {
    event.preventDefault();
    const value = name.trim();
    if (!value) return;
    setBusy(true);
    const { error } = await supabase.from("profiles").update({ display_name: value }).eq("id", user.id);
    setBusy(false);
    if (error) { setMessage("We couldn't save your name."); return; }
    setName("");
    setMessage("Name saved.");
    refreshProfile();
  }

  return (
    <main className="lb-page">
      <Sparkle className="ac-spark" style={{ left: "6%", top: 90, width: 26 }} />
      <header className="lb-hero">
        <span className="hx-pill">YOUR LIBRARY</span>
        <h1>Hi, <em>{displayName}.</em></h1>
        <div className="lb-hero-actions">
          {isAdmin && <Link to="/admin" className="hx-btn hx-btn-ghost">Admin</Link>}
          <button type="button" className="hx-btn hx-btn-ghost" onClick={signOut}>Log out</button>
        </div>
      </header>

      <section className={`lb-member ${subscribed ? "is-on" : ""}`}>
        <Lotus className="lb-member-lotus" />
        <div>
          <span className="hx-script">{subscribed ? "you’re a subscriber ✦" : "join the inner circle"}</span>
          <h2>{subscribed ? "Members-only updates are yours." : "Subscribe to Curiously."}</h2>
          <p>{subscribed ? "You’ll get our updates and newsletters by email, and can read them any time in the members area." : "Free. Get members-only updates, messages and newsletters by email and in the members area."}</p>
        </div>
        <div className="lb-member-actions">
          {subscribed && <Link to="/members" className="hx-btn hx-btn-primary">Open members area →</Link>}
          <button type="button" className={`hx-btn ${subscribed ? "hx-btn-ghost" : "hx-btn-primary"}`} onClick={toggleSubscription} disabled={busy}>
            {subscribed ? "Unsubscribe" : "Subscribe, it’s free"}
          </button>
        </div>
      </section>
      {message && <p className="sw-status" role="status">{message}</p>}

      <section className="lb-section">
        <h2>Continue reading</h2>
        {loadingLists ? <p className="hx-empty">LOADING…</p> : reading.length === 0 ? (
          <p className="lb-empty">Nothing in progress. Start a story and we’ll save your place.</p>
        ) : (
          <div className="lb-grid">{reading.map((r) => <StoryTile key={r.articles.id} article={r.articles} progress={Number(r.progress)} resume />)}</div>
        )}
      </section>

      <section className="lb-section">
        <h2>Saved for later</h2>
        {loadingLists ? null : saved.length === 0 ? (
          <p className="lb-empty">No saved stories yet. Tap the bookmark on any story. <Link to="/articles">Browse the magazine →</Link></p>
        ) : (
          <div className="lb-grid">{saved.map((a) => <StoryTile key={a.id} article={a} />)}</div>
        )}
      </section>

      {finished.length > 0 && (
        <section className="lb-section">
          <h2>Finished</h2>
          <div className="lb-grid">{finished.map((r) => <StoryTile key={r.articles.id} article={r.articles} />)}</div>
        </section>
      )}

      <section className="lb-section lb-settings">
        <h2>Your details</h2>
        <p className="lb-empty">{user.email}</p>
        <form onSubmit={saveName} className="lb-name-form">
          <label htmlFor="lb-name" className="hx-sr">Display name</label>
          <input id="lb-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={`Display name (now: ${displayName})`} maxLength={60} />
          <button type="submit" className="hx-btn hx-btn-ghost" disabled={busy || !name.trim()}>Save name</button>
        </form>
      </section>
    </main>
  );
}
