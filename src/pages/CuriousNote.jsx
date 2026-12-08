import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Mail } from "lucide-react";
import { supabase } from "../supabase";
import "../styles/curious-note.css";

function formatDate(value) {
  if (!value) return "A NOTE FROM CURIOUSLY";
  return new Date(value).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export default function CuriousNote() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadNotes() {
      const { data, error } = await supabase
        .from("curious_notes")
        .select("id, title, slug, excerpt, content, note_type, author, published_at, created_at")
        .eq("published", true)
        .order("published_at", { ascending: false });

      if (error) {
        console.error("Curious Note loading error:", error);
        setNotes([]);
      } else {
        setNotes(data || []);
      }
      setLoading(false);
    }

    loadNotes();
  }, []);

  return (
    <main className="curious-note-page">
      <header className="curious-note-hero">
        <div className="curious-note-kicker">A LETTER FROM THE EDITORS / VOL. 01</div>
        <div className="curious-note-title-wrap">
          <span className="curious-note-doodle" aria-hidden="true">✳</span>
          <h1>THE <em>CURIOUS</em> NOTE.</h1>
          <span className="curious-note-heart" aria-hidden="true">♡</span>
        </div>
        <p className="curious-note-deck">
          Little updates from the people behind the rabbit holes.
          What we're working on, what we're wondering about, and
          what we can't wait to share.
        </p>
        <div className="curious-note-hero-foot">
          <span>EDITOR'S LETTERS · BEHIND THE STORIES · THINGS TO COME</span>
          <span>EST. 2026</span>
        </div>
      </header>

      <section className="curious-note-archive">
        <div className="curious-note-section-heading">
          <div>
            <span className="section-kicker">FROM OUR DESK</span>
            <h2>THE NOTEBOOK</h2>
          </div>
          <span className="curious-note-count">{notes.length.toString().padStart(2, "0")} ENTRIES</span>
        </div>

        {loading ? (
          <p className="curious-note-empty">OPENING THE NOTEBOOK...</p>
        ) : notes.length === 0 ? (
          <div className="curious-note-empty">
            <span>✎</span>
            <h3>THE FIRST NOTE IS ON ITS WAY.</h3>
            <p>We're putting a few thoughts together. Check back soon.</p>
            <Link to="/#mail" className="curious-note-inline-link">GET THE NEXT UPDATE <ArrowRight size={14} /></Link>
          </div>
        ) : (
          <div className="curious-note-list">
            {notes.map((note, index) => (
              <article className="curious-note-entry" key={note.id}>
                <div className="curious-note-entry-index">{String(index + 1).padStart(2, "0")}</div>
                <div className="curious-note-entry-main">
                  <div className="curious-note-entry-meta">
                    <span>{note.note_type || "EDITORIAL NOTE"}</span>
                    <span>·</span>
                    <time>{formatDate(note.published_at || note.created_at)}</time>
                  </div>
                  <h2>{note.title}</h2>
                  {note.excerpt && <p className="curious-note-excerpt">{note.excerpt}</p>}
                  <div className="curious-note-content">
                    {(note.content || "").split("\n").filter(Boolean).map((paragraph, paragraphIndex) => (
                      <p key={paragraphIndex}>{paragraph}</p>
                    ))}
                  </div>
                  <div className="curious-note-byline">A NOTE FROM {note.author || "CURIOUSLY EDITORIAL"}</div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="curious-note-signoff">
        <div className="curious-note-signoff-mark">♡</div>
        <span className="section-kicker">STAY A LITTLE CURIOUS</span>
        <h2>MORE NOTES.<br /><em>MORE RABBIT HOLES.</em></h2>
        <p>Get new stories, editor's notes, and little discoveries in your inbox.</p>
        <Link to="/#mail" className="curious-note-button"><Mail size={15} /> JOIN THE LIST</Link>
        <Link to="/" className="curious-note-back"><ArrowLeft size={13} /> BACK TO CURIOUSLY</Link>
      </section>
    </main>
  );
}
