import { useEffect, useState } from "react";
import { supabase } from "../supabase";

// Flip to true once Resend + a verified domain are set up (see api/send-newsletter.js).
const EMAIL_ENABLED = false;

const EMPTY = { id: "", title: "", kind: "update", body: "" };
const formatDate = (v) => (v ? new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");

/* Admin panel: write members-only posts, publish them, and email subscribers. */
export default function AdminMemberPosts() {
  const [posts, setPosts] = useState([]);
  const [counts, setCounts] = useState({ members: 0, list: 0 });
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    async function load() {
      const [postsResult, members, list] = await Promise.all([
        supabase.from("member_posts").select("*").order("created_at", { ascending: false }),
        supabase.from("profiles").select("id", { count: "exact", head: true }).eq("subscribed", true),
        supabase.from("subscribers").select("id", { count: "exact", head: true }).eq("active", true),
      ]);
      if (!alive) return;
      if (postsResult.error) {
        console.error("Member posts error:", postsResult.error);
        setError(postsResult.error.code === "42P01" || postsResult.error.code === "PGRST205"
          ? "The member_posts table doesn't exist yet. Run supabase/accounts.sql in the Supabase SQL Editor."
          : "Could not load members-only posts.");
      } else { setError(""); setPosts(postsResult.data || []); }
      setCounts({ members: members.count || 0, list: list.count || 0 });
      setLoading(false);
    }
    load();
    return () => { alive = false; };
  }, [reloadKey]);

  const reload = () => setReloadKey((n) => n + 1);
  const update = (field, value) => setForm((c) => ({ ...c, [field]: value }));

  async function save(publish) {
    const title = form.title.trim();
    const body = form.body.trim();
    if (!title || !body) { setNotice("Please add a title and some text."); return null; }

    setBusy("save");
    setNotice("");
    const existing = posts.find((p) => p.id === form.id);
    const row = { title, body, kind: form.kind };
    if (publish) {
      row.published = true;
      if (!existing?.published) row.published_at = new Date().toISOString();
    }
    const query = form.id
      ? supabase.from("member_posts").update(row).eq("id", form.id).select().single()
      : supabase.from("member_posts").insert(row).select().single();
    const { data, error: saveError } = await query;
    setBusy("");
    if (saveError) { console.error("Save post error:", saveError); setNotice("Could not save that post."); return null; }
    setForm(EMPTY);
    reload();
    return data;
  }

  async function emailPost(post) {
    const ok = window.confirm(`Email "${post.title}" to your subscribers now? (${counts.members} members + ${counts.list} on the email list, duplicates removed.) This can't be undone.`);
    if (!ok) return;

    setBusy(post.id);
    setNotice("");
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const response = await fetch("/api/send-newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessionData.session?.access_token || ""}` },
        body: JSON.stringify({ postId: post.id }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(response.status === 404 ? "Email sending only works on the deployed site (not on a local `npm run dev`)." : result.error || "The email could not be sent.");
      } else {
        setNotice(result.sent
          ? `Sent to ${result.sent} subscriber${result.sent === 1 ? "" : "s"}${result.failed ? ` (${result.failed} failed)` : ""}.`
          : result.note || "No subscribers to email yet.");
      }
    } catch (sendError) {
      console.error("Send error:", sendError);
      setNotice("The email could not be sent. Check your connection and try again.");
    }
    setBusy("");
    reload();
  }

  async function publishAndEmail() {
    const saved = await save(true);
    if (saved) await emailPost(saved);
  }

  async function togglePublished(post) {
    setBusy(post.id);
    const next = !post.published;
    const { error: e } = await supabase.from("member_posts")
      .update({ published: next, published_at: next ? post.published_at || new Date().toISOString() : post.published_at }).eq("id", post.id);
    setBusy("");
    if (e) { setNotice("Could not change that post."); return; }
    reload();
  }

  async function remove(post) {
    if (!window.confirm(`Delete "${post.title}"?`)) return;
    setBusy(post.id);
    const { error: e } = await supabase.from("member_posts").delete().eq("id", post.id);
    setBusy("");
    if (e) { setNotice("Could not delete that post."); return; }
    reload();
  }

  return (
    <section className="admin-section wk-section mp-section" id="member-posts">
      <div className="wk-heading">
        <h2>Members &amp; newsletters</h2>
        <p>Write updates, messages and newsletters. Published posts appear in the members area for subscribers. <strong>{counts.members}</strong> member{counts.members === 1 ? "" : "s"} subscribed · <strong>{counts.list}</strong> on the homepage email list.</p>
      </div>

      {error && <p className="wk-error">{error}</p>}
      {notice && <p className="wk-notice" role="status">{notice}</p>}

      {!error && (<>
        <div className="mp-form">
          <div className="mp-row">
            <div className="sw-field">
              <label htmlFor="mp-title">TITLE</label>
              <input id="mp-title" value={form.title} onChange={(e) => update("title", e.target.value)} maxLength={200} />
            </div>
            <div className="sw-field">
              <label htmlFor="mp-kind">TYPE</label>
              <select id="mp-kind" value={form.kind} onChange={(e) => update("kind", e.target.value)}>
                <option value="update">Update</option>
                <option value="newsletter">Newsletter</option>
                <option value="message">Message</option>
              </select>
            </div>
          </div>
          <div className="sw-field">
            <label htmlFor="mp-body">TEXT (blank line = new paragraph)</label>
            <textarea id="mp-body" rows="8" value={form.body} onChange={(e) => update("body", e.target.value)} />
          </div>
          <div className="wk-actions">
            <button type="button" disabled={busy === "save"} onClick={() => save(false)}>{form.id ? "Save changes" : "Save draft"}</button>
            <button type="button" disabled={busy === "save"} onClick={() => save(true)}>Publish to members</button>
            {EMAIL_ENABLED && <button type="button" className="wk-primary" disabled={busy === "save"} onClick={publishAndEmail}>Publish + email subscribers</button>}
            {form.id && <button type="button" onClick={() => setForm(EMPTY)}>Cancel editing</button>}
          </div>
        </div>

        {loading ? <p className="wk-empty">LOADING…</p> : posts.length === 0 ? <p className="wk-empty">NO POSTS YET ✦</p> : (
          <ul className="wk-list">
            {posts.map((post) => (
              <li key={post.id} className="wk-item">
                <div className="mp-post">
                  <div>
                    <span className={`wk-status wk-status-${post.published ? "accepted" : "reviewing"}`}>{post.published ? "published" : "draft"}</span>{" "}
                    <span className="wk-status">{post.kind}</span>
                    <strong className="mp-title">{post.title}</strong>
                    <span className="wk-meta mp-meta">
                      {formatDate(post.published_at || post.created_at)}
                      {EMAIL_ENABLED ? (post.emailed_at ? ` · emailed to ${post.email_count ?? "?"} on ${formatDate(post.emailed_at)}` : " · not emailed") : ""}
                    </span>
                  </div>
                  <div className="wk-actions">
                    <button type="button" disabled={busy === post.id} onClick={() => setForm({ id: post.id, title: post.title, kind: post.kind, body: post.body })}>Edit</button>
                    <button type="button" disabled={busy === post.id} onClick={() => togglePublished(post)}>{post.published ? "Unpublish" : "Publish"}</button>
                    {EMAIL_ENABLED && post.published && <button type="button" className="wk-primary" disabled={busy === post.id} onClick={() => emailPost(post)}>{post.emailed_at ? "Email again" : "Email subscribers"}</button>}
                    <button type="button" className="wk-danger" disabled={busy === post.id} onClick={() => remove(post)}>Delete</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </>)}
    </section>
  );
}
