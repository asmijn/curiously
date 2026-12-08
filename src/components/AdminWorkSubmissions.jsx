import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../supabase";

const STATUSES = ["new", "reviewing", "accepted", "rejected", "published"];

function slugify(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/*
 * Admin panel for work that readers send in at /submit.
 * Rendered inside the existing Admin page. Admin.jsx already checks login.
 */
export default function AdminWorkSubmissions({ categories = [] }) {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("new");
  const [openId, setOpenId] = useState("");
  const [busyId, setBusyId] = useState("");
  const [pdfUrls, setPdfUrls] = useState({});
  const [notes, setNotes] = useState({});

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const { data, error: loadError } = await supabase
        .from("work_submissions")
        .select("*")
        .order("created_at", { ascending: false });

      if (cancelled) return;

      if (loadError) {
        console.error("Work submissions error:", loadError);
        setError(
          loadError.code === "42P01" || loadError.code === "PGRST205"
            ? "The work_submissions table doesn't exist yet. Run supabase/work_submissions.sql in the Supabase SQL Editor."
            : "Could not load submissions."
        );
        setItems([]);
      } else {
        setItems(data || []);
      }

      setLoading(false);
    }

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  const counts = useMemo(() => {
    const result = { all: items.length };
    STATUSES.forEach((status) => {
      result[status] = items.filter((item) => item.status === status).length;
    });
    return result;
  }, [items]);

  const visible =
    filter === "all" ? items : items.filter((item) => item.status === filter);

  async function toggleOpen(item) {
    const next = openId === item.id ? "" : item.id;
    setOpenId(next);

    // PDFs live in a private bucket: make a short-lived link on demand.
    if (next && item.file_path && !pdfUrls[item.id]) {
      const { data, error: urlError } = await supabase.storage
        .from("work-submissions")
        .createSignedUrl(item.file_path, 60 * 30);

      if (urlError) {
        console.error("Signed URL error:", urlError);
        return;
      }

      setPdfUrls((current) => ({ ...current, [item.id]: data.signedUrl }));
    }
  }

  async function patch(item, changes) {
    setBusyId(item.id);
    setNotice("");

    const { error: updateError } = await supabase
      .from("work_submissions")
      .update(changes)
      .eq("id", item.id);

    setBusyId("");

    if (updateError) {
      console.error("Update error:", updateError);
      setNotice("Could not save that change.");
      return false;
    }

    setItems((current) =>
      current.map((row) => (row.id === item.id ? { ...row, ...changes } : row))
    );
    return true;
  }

  async function saveNotes(item) {
    const value = (notes[item.id] ?? item.admin_notes ?? "").trim();
    const ok = await patch(item, { admin_notes: value || null });
    if (ok) setNotice("Notes saved.");
  }

  async function remove(item) {
    if (!window.confirm(`Delete "${item.title}"? This also deletes its PDF.`)) {
      return;
    }

    setBusyId(item.id);

    if (item.file_path) {
      await supabase.storage.from("work-submissions").remove([item.file_path]);
    }

    const { error: deleteError } = await supabase
      .from("work_submissions")
      .delete()
      .eq("id", item.id);

    setBusyId("");

    if (deleteError) {
      console.error("Delete error:", deleteError);
      setNotice("Could not delete that submission.");
      return;
    }

    setItems((current) => current.filter((row) => row.id !== item.id));
  }

  /*
   * Turns a submission into an UNPUBLISHED draft article, then opens it in
   * the normal editor so it can be polished and published from there.
   */
  async function createDraft(item) {
    setBusyId(item.id);
    setNotice("");

    const slug = `${slugify(item.title) || "submission"}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;

    const matched = categories.find(
      (category) =>
        category.name?.toLowerCase() === (item.category_name || "").toLowerCase()
    );

    const text =
      item.body?.trim() ||
      item.summary?.trim() ||
      "This piece was submitted as a PDF. See the original PDF in The Receipts below.";

    const { data: article, error: articleError } = await supabase
      .from("articles")
      .insert({
        slug,
        title: item.title,
        subtitle: item.summary || "",
        category_id: matched?.id || null,
        format: "",
        tag: "",
        read_time: "",
        date: "",
        color: "pink",
        dek: item.credit_as === "anonymous" ? "Submitted anonymously" : `By ${item.name}`,
        cover_image: null,
        content: "",
        published: false,
        sections: [{ heading: "", body: text }],
        secret: false,
        secret_code: null,
        marginalia: [],
      })
      .select("id, slug")
      .single();

    if (articleError) {
      console.error("Create draft error:", articleError);
      setBusyId("");
      setNotice("Could not create the draft article.");
      return;
    }

    // Copy the PDF somewhere public and link it from the article's receipts.
    if (item.file_path) {
      try {
        const { data: blob, error: downloadError } = await supabase.storage
          .from("work-submissions")
          .download(item.file_path);

        if (downloadError) throw downloadError;

        const publicPath = `submissions/${slug}.pdf`;

        const { error: uploadError } = await supabase.storage
          .from("article-covers")
          .upload(publicPath, blob, {
            contentType: "application/pdf",
            upsert: false,
          });

        if (uploadError) throw uploadError;

        const { data: publicData } = supabase.storage
          .from("article-covers")
          .getPublicUrl(publicPath);

        const { error: receiptError } = await supabase
          .from("article_receipts")
          .insert({
            article_id: article.id,
            type: "SOURCE",
            title: "Read the original PDF",
            description: item.file_name || null,
            source_url: publicData.publicUrl,
            image_url: null,
            author: item.credit_as === "anonymous" ? null : item.name,
            publication: "Curiously",
            published_date: null,
            sort_order: 0,
          });

        if (receiptError) throw receiptError;
      } catch (pdfError) {
        console.error("PDF attach error:", pdfError);
        setNotice(
          "Draft created, but the PDF couldn't be attached automatically. Add it in the editor."
        );
      }
    }

    await patch(item, { status: "accepted", article_slug: article.slug });
    setBusyId("");
    navigate(`/admin/edit/${article.slug}`);
  }

  return (
    <section className="admin-section wk-section" id="work-submissions">
      <div className="wk-heading">
        <h2>
          Submitted work
          {counts.new > 0 && <span className="wk-badge">{counts.new} new</span>}
        </h2>
        <p>
          Work readers send in at <code>/submit</code>. Review it, then turn it
          into a draft article.
        </p>
      </div>

      {error && <p className="wk-error">{error}</p>}

      {!error && (
        <>
          <div className="wk-filters" role="tablist" aria-label="Filter submissions">
            {["new", "reviewing", "accepted", "published", "rejected", "all"].map(
              (key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={filter === key}
                  className={`wk-filter ${filter === key ? "is-active" : ""}`}
                  onClick={() => setFilter(key)}
                >
                  {key.toUpperCase()} · {counts[key] ?? 0}
                </button>
              )
            )}
          </div>

          {notice && <p className="wk-notice" role="status">{notice}</p>}

          {loading ? (
            <p className="wk-empty">LOADING…</p>
          ) : visible.length === 0 ? (
            <p className="wk-empty">NOTHING HERE YET ✦</p>
          ) : (
            <ul className="wk-list">
              {visible.map((item) => {
                const open = openId === item.id;
                const busy = busyId === item.id;

                return (
                  <li key={item.id} className={`wk-item wk-${item.status}`}>
                    <button
                      type="button"
                      className="wk-row"
                      aria-expanded={open}
                      onClick={() => toggleOpen(item)}
                    >
                      <span className={`wk-status wk-status-${item.status}`}>
                        {item.status}
                      </span>
                      <strong>{item.title}</strong>
                      <span className="wk-meta">
                        {item.name} · {formatDate(item.created_at)}
                        {item.file_path ? " · PDF" : ""}
                        {item.body ? " · TEXT" : ""}
                      </span>
                    </button>

                    {open && (
                      <div className="wk-detail">
                        <dl className="wk-facts">
                          <div>
                            <dt>FROM</dt>
                            <dd>
                              {item.name} ·{" "}
                              <a
                                href={`mailto:${item.email}?subject=${encodeURIComponent(
                                  `Your submission to Curiously: ${item.title}`
                                )}`}
                              >
                                {item.email}
                              </a>
                            </dd>
                          </div>
                          <div>
                            <dt>CATEGORY</dt>
                            <dd>{item.category_name || "Not specified"}</dd>
                          </div>
                          <div>
                            <dt>CREDIT</dt>
                            <dd>
                              {item.credit_as === "anonymous"
                                ? "Anonymous"
                                : "With their name"}
                            </dd>
                          </div>
                        </dl>

                        {item.summary && (
                          <p className="wk-summary">{item.summary}</p>
                        )}

                        {item.file_path && (
                          <p>
                            {pdfUrls[item.id] ? (
                              <a
                                className="wk-pdf"
                                href={pdfUrls[item.id]}
                                target="_blank"
                                rel="noreferrer"
                              >
                                Open PDF: {item.file_name || "submission.pdf"} ↗
                              </a>
                            ) : (
                              <span className="wk-meta">Preparing PDF link…</span>
                            )}
                          </p>
                        )}

                        {item.body && (
                          <pre className="wk-body">{item.body}</pre>
                        )}

                        <label className="wk-notes-label" htmlFor={`notes-${item.id}`}>
                          PRIVATE NOTES
                        </label>
                        <textarea
                          id={`notes-${item.id}`}
                          rows="3"
                          className="wk-notes"
                          value={notes[item.id] ?? item.admin_notes ?? ""}
                          onChange={(e) =>
                            setNotes((current) => ({
                              ...current,
                              [item.id]: e.target.value,
                            }))
                          }
                        />

                        <div className="wk-actions">
                          <button type="button" disabled={busy} onClick={() => saveNotes(item)}>
                            Save notes
                          </button>

                          {item.status !== "reviewing" && (
                            <button type="button" disabled={busy} onClick={() => patch(item, { status: "reviewing" })}>
                              Mark reviewing
                            </button>
                          )}

                          {item.status !== "rejected" && (
                            <button type="button" disabled={busy} onClick={() => patch(item, { status: "rejected" })}>
                              Reject
                            </button>
                          )}

                          {item.article_slug ? (
                            <>
                              <button
                                type="button"
                                className="wk-primary"
                                onClick={() => navigate(`/admin/edit/${item.article_slug}`)}
                              >
                                Open draft article →
                              </button>
                              {item.status !== "published" && (
                                <button type="button" disabled={busy} onClick={() => patch(item, { status: "published" })}>
                                  Mark as published
                                </button>
                              )}
                            </>
                          ) : (
                            <button
                              type="button"
                              className="wk-primary"
                              disabled={busy}
                              onClick={() => createDraft(item)}
                            >
                              {busy ? "Creating…" : "Accept + create draft article"}
                            </button>
                          )}

                          <button type="button" className="wk-danger" disabled={busy} onClick={() => remove(item)}>
                            Delete
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
