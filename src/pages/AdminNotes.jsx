import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, Save, Send, Trash2 } from "lucide-react";
import { supabase } from "../supabase";
import "../styles/curious-note.css";

const emptyForm = {
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  note_type: "EDITORIAL NOTE",
  author: "ASMI JAIN",
};

function makeSlug(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export default function AdminNotes() {
  const navigate = useNavigate();
  const [notes, setNotes] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    async function init() {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        navigate("/admin/login");
        return;
      }

      const { data: adminRecord, error: adminError } = await supabase
        .from("curious_note_admins")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (adminError || !adminRecord) {
        setStatus("THIS ACCOUNT DOES NOT HAVE ACCESS TO THE CURIOUS NOTE EDITOR.");
        setLoading(false);
        return;
      }

      await loadNotes();
    }
    init();
  }, [navigate]);

  async function loadNotes() {
    const { data, error } = await supabase
      .from("curious_notes")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      console.error("Admin notes error:", error);
      setStatus("COULD NOT LOAD NOTES. CHECK THE SUPABASE TABLE AND POLICIES.");
    } else {
      setNotes(data || []);
    }
    setLoading(false);
  }

  function updateField(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === "title" && !editingId ? { slug: makeSlug(value) } : {}),
    }));
  }

  function startNew() {
    setEditingId(null);
    setForm(emptyForm);
    setStatus("");
  }

  function startEdit(note) {
    setEditingId(note.id);
    setForm({
      title: note.title || "",
      slug: note.slug || "",
      excerpt: note.excerpt || "",
      content: note.content || "",
      note_type: note.note_type || "EDITORIAL NOTE",
      author: note.author || "ASMI JAIN",
    });
    setStatus("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveNote(publish) {
    if (!form.title.trim() || !form.content.trim()) {
      setStatus("ADD A TITLE AND THE NOTE BEFORE SAVING.");
      return;
    }
    setSaving(true);
    setStatus("");
    const payload = {
      ...form,
      title: form.title.trim(),
      slug: (form.slug || makeSlug(form.title)).trim(),
      excerpt: form.excerpt.trim(),
      content: form.content.trim(),
      author: form.author.trim() || "CURIOUSLY EDITORIAL",
      published: publish,
      published_at: publish ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    };

    const query = editingId
      ? supabase.from("curious_notes").update(payload).eq("id", editingId)
      : supabase.from("curious_notes").insert(payload);

    const { error } = await query;
    if (error) {
      console.error("Saving Curious Note failed:", error);
      setStatus(error.code === "23505" ? "THAT URL SLUG IS ALREADY IN USE." : "SAVE FAILED. CHECK YOUR ADMIN ACCESS AND SUPABASE POLICIES.");
    } else {
      setStatus(publish ? "NOTE PUBLISHED." : "DRAFT SAVED.");
      setForm(emptyForm);
      setEditingId(null);
      await loadNotes();
    }
    setSaving(false);
  }

  async function deleteNote(note) {
    if (!window.confirm(`Delete "${note.title}"? This cannot be undone.`)) return;
    const { error } = await supabase.from("curious_notes").delete().eq("id", note.id);
    if (error) {
      console.error("Deleting Curious Note failed:", error);
      setStatus("COULD NOT DELETE THAT NOTE.");
    } else {
      setNotes((current) => current.filter((item) => item.id !== note.id));
      if (editingId === note.id) startNew();
      setStatus("NOTE DELETED.");
    }
  }

  return (
    <main className="admin-curious-notes">
      <header className="admin-curious-notes-header">
        <button type="button" className="curious-note-back" onClick={() => navigate("/admin")}><ArrowLeft size={14} /> BACK TO ADMIN</button>
        <span className="section-kicker">YOUR MAGAZINE / EDITORIAL</span>
        <h1>THE <em>CURIOUS</em> NOTE.</h1>
        <p>Write the little updates that happen between the big stories.</p>
      </header>

      <section className="admin-note-editor">
        <div className="admin-note-editor-heading">
          <h2>{editingId ? "EDIT NOTE" : "WRITE A NOTE"}</h2>
          <button type="button" onClick={startNew}><Plus size={14} /> NEW NOTE</button>
        </div>

        <label>TITLE
          <input value={form.title} onChange={(event) => updateField("title", event.target.value)} placeholder="A little update from our desk" />
        </label>
        <label>URL SLUG
          <input value={form.slug} onChange={(event) => updateField("slug", event.target.value)} placeholder="a-little-update" />
        </label>
        <label>SHORT INTRO
          <textarea rows="2" value={form.excerpt} onChange={(event) => updateField("excerpt", event.target.value)} placeholder="A sentence to introduce this note..." />
        </label>
        <label>NOTE TYPE
          <select value={form.note_type} onChange={(event) => updateField("note_type", event.target.value)}>
            <option>EDITORIAL NOTE</option>
            <option>COMING SOON</option>
            <option>BEHIND THE STORY</option>
            <option>CURRENTLY CURIOUS</option>
          </select>
        </label>
        <label>BYLINE
          <input value={form.author} onChange={(event) => updateField("author", event.target.value)} placeholder="ASMI JAIN" />
        </label>
        <label>THE NOTE
          <textarea rows="12" value={form.content} onChange={(event) => updateField("content", event.target.value)} placeholder="Write a note to your readers..." />
        </label>

        {status && <p className="admin-note-status">{status}</p>}
        <div className="admin-note-actions">
          <button type="button" onClick={() => saveNote(false)} disabled={saving}><Save size={14} /> SAVE DRAFT</button>
          <button type="button" onClick={() => saveNote(true)} disabled={saving}><Send size={14} /> {saving ? "SAVING..." : "PUBLISH NOTE"}</button>
        </div>
      </section>

      <section className="admin-note-list">
        <div className="admin-note-editor-heading">
          <h2>YOUR NOTES ({notes.length})</h2>
        </div>
        {loading ? <p>LOADING NOTES...</p> : notes.length === 0 ? <p className="curious-note-empty">NO NOTES YET. START WRITING ABOVE.</p> : notes.map((note) => (
          <article key={note.id} className="admin-note-row">
            <div>
              <span className={note.published ? "admin-note-state published" : "admin-note-state"}>{note.published ? "PUBLISHED" : "DRAFT"}</span>
              <h3>{note.title}</h3>
              <p>/{note.slug}</p>
            </div>
            <div className="admin-note-row-actions">
              <button type="button" onClick={() => startEdit(note)}>EDIT</button>
              <button type="button" onClick={() => deleteNote(note)} aria-label={`Delete ${note.title}`}><Trash2 size={14} /></button>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
