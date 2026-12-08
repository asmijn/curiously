import { useEffect, useState } from "react";
import { supabase } from "../supabase";
import { AskContext } from "./askContext";

export function ThanksModal({ title, body, onClose }) {
  useEffect(() => {
    function onKey(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="hx-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="hx-modal hx-modal-thanks" role="dialog" aria-modal="true" aria-label={title}>
        <svg aria-hidden="true" viewBox="0 0 120 84" width="120" height="84">
          <g stroke="var(--rule)" strokeWidth="2.5" strokeLinejoin="round">
            <path d="M58 78C34 78 12 58 10 30C36 34 54 54 58 78Z" fill="var(--paper2)" />
            <path d="M62 78C86 78 108 58 110 30C84 34 66 54 62 78Z" fill="var(--paper2)" />
            <path d="M60 80C38 68 36 36 60 4C84 36 82 68 60 80Z" fill="var(--red)" />
            <path d="M60 80C50 66 50 40 60 24C70 40 70 66 60 80Z" fill="var(--yellow)" />
          </g>
        </svg>
        <h3>{title}</h3>
        <p>{body}</p>
        <button type="button" className="hx-btn hx-btn-dark" onClick={onClose} autoFocus>
          Close
        </button>
      </div>
    </div>
  );
}

export function AskProvider({ children }) {
  const [open, setOpen] = useState(false);
  const [thanks, setThanks] = useState(false);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKey(event) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function handleSubmit(event) {
    event.preventDefault();

    const text = message.trim();
    if (!text) {
      setStatus("PLEASE TELL US WHAT'S ON YOUR MIND.");
      return;
    }

    setSending(true);
    setStatus("SENDING...");

    // Same table and shape as the /ask page.
    const { error } = await supabase.from("submissions").insert({
      name: name.trim() || null,
      email: null,
      type: "QUESTION",
      message: text,
      status: "new",
    });

    setSending(false);

    if (error) {
      console.error("Submission error:", error);
      setStatus("SOMETHING WENT WRONG. PLEASE TRY AGAIN.");
      return;
    }

    setName("");
    setMessage("");
    setStatus("");
    setOpen(false);
    setThanks(true);
  }

  return (
    <AskContext.Provider value={{ openAsk: () => setOpen(true) }}>
      {children}

      {open && (
        <div className="hx-overlay" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <form className="hx-modal" role="dialog" aria-modal="true" aria-label="Ask Curiously" onSubmit={handleSubmit}>
            <i className="hx-tape" aria-hidden="true" />
            <button type="button" className="hx-modal-close" aria-label="Close" onClick={() => setOpen(false)}>
              ×
            </button>

            <span className="hx-script">got a question?</span>
            <h3>Ask Curiously</h3>

            <label htmlFor="hx-ask-name">YOUR NAME (OPTIONAL)</label>
            <input id="hx-ask-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />

            <label htmlFor="hx-ask-message">WHAT ARE YOU WONDERING?</label>
            <textarea
              id="hx-ask-message"
              rows="4"
              placeholder="Why does…"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              autoFocus
            />

            {status && <p className="hx-modal-status">{status}</p>}

            <div className="hx-modal-actions">
              <button type="button" className="hx-btn hx-btn-ghost" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="hx-btn hx-btn-primary" disabled={sending}>
                {sending ? "Sending…" : "Send it"}
              </button>
            </div>
          </form>
        </div>
      )}

      {thanks && (
        <ThanksModal
          title="Question sent!"
          body="We read every one. Yours might become a story."
          onClose={() => setThanks(false)}
        />
      )}
    </AskContext.Provider>
  );
}
