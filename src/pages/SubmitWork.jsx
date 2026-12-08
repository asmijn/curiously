import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../supabase";
import { Sparkle, Lotus, Paisley } from "../components/Doodles";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB (also enforced by the bucket)
const MAX_BODY = 40000;

function isPdf(file) {
  return (
    file.type === "application/pdf" ||
    file.name.toLowerCase().endsWith(".pdf")
  );
}

export default function SubmitWork() {
  const [categories, setCategories] = useState([]);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [creditAs, setCreditAs] = useState("name");
  const [file, setFile] = useState(null);
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot, humans never see it

  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    document.title = "Submit your work · Curiously";

    supabase
      .from("categories")
      .select("id, name")
      .order("name", { ascending: true })
      .then(({ data }) => setCategories(data || []));
  }, []);

  function onFileChange(event) {
    const picked = event.target.files?.[0] || null;
    setStatus("");

    if (!picked) {
      setFile(null);
      return;
    }

    if (!isPdf(picked)) {
      setStatus("PLEASE CHOOSE A PDF FILE.");
      event.target.value = "";
      setFile(null);
      return;
    }

    if (picked.size > MAX_FILE_BYTES) {
      setStatus("THAT PDF IS OVER 10 MB. PLEASE SEND A SMALLER ONE.");
      event.target.value = "";
      setFile(null);
      return;
    }

    setFile(picked);
  }

  function reset() {
    setName("");
    setEmail("");
    setTitle("");
    setCategory("");
    setSummary("");
    setBody("");
    setCreditAs("name");
    setFile(null);
    setConsent(false);
    setStatus("");
    setDone(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    // Bots fill the hidden field. Pretend it worked, send nothing.
    if (website) {
      setDone(true);
      return;
    }

    if (!name.trim() || !email.trim() || !title.trim()) {
      setStatus("PLEASE FILL IN YOUR NAME, EMAIL AND A TITLE.");
      return;
    }

    if (!body.trim() && !file) {
      setStatus("PLEASE PASTE YOUR WORK OR ATTACH A PDF.");
      return;
    }

    if (body.length > MAX_BODY) {
      setStatus("YOUR TEXT IS TOO LONG. TRY A PDF INSTEAD.");
      return;
    }

    if (!consent) {
      setStatus("PLEASE TICK THE BOX TO CONFIRM THE WORK IS YOURS.");
      return;
    }

    setSending(true);
    setStatus("SENDING...");

    let filePath = null;

    if (file) {
      const id =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

      filePath = `${id}.pdf`;

      const { error: uploadError } = await supabase.storage
        .from("work-submissions")
        .upload(filePath, file, {
          contentType: "application/pdf",
          upsert: false,
        });

      if (uploadError) {
        console.error("Work upload error:", uploadError);
        setSending(false);
        setStatus("THE PDF COULD NOT BE UPLOADED. PLEASE TRY AGAIN.");
        return;
      }
    }

    const { error } = await supabase.from("work_submissions").insert({
      name: name.trim(),
      email: email.trim(),
      title: title.trim(),
      category_name: category || null,
      summary: summary.trim() || null,
      body: body.trim() || null,
      credit_as: creditAs,
      file_path: filePath,
      file_name: file ? file.name.slice(0, 200) : null,
    });

    setSending(false);

    if (error) {
      console.error("Work submission error:", error);
      setStatus("SOMETHING WENT WRONG. PLEASE TRY AGAIN.");
      return;
    }

    setStatus("");
    setDone(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (done) {
    return (
      <main className="sw-page">
        <section className="sw-thanks">
          <Lotus className="sw-thanks-lotus" />
          <h1>Thank you!</h1>
          <p>
            Your work is in our inbox. We read everything, and we’ll
            email you if we’d like to publish it.
          </p>
          <div className="sw-actions">
            <button type="button" className="hx-btn hx-btn-ghost" onClick={reset}>
              Send another
            </button>
            <Link to="/articles" className="hx-btn hx-btn-primary">
              Read the magazine →
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="sw-page">
      <Sparkle className="sw-spark" style={{ left: "8%", top: 110, width: 30 }} />
      <Sparkle className="sw-spark" color="var(--cantaloupe)" style={{ right: "10%", top: 170, width: 22 }} />

      <header className="sw-hero">
        <span className="hx-pill">OPEN CALL · ALWAYS OPEN</span>
        <h1>
          Got something <em>worth publishing?</em>
        </h1>
        <p>
          Essays, experiments, art, research, a weird little obsession.
          Send it to us as text or a PDF and our editors will read it.
        </p>
      </header>

      <form className="sw-form" onSubmit={handleSubmit} noValidate>
        <Paisley className="sw-paisley" fill="var(--yellow)" />

        {/* honeypot */}
        <div className="hx-sr" aria-hidden="true">
          <label htmlFor="sw-website">Leave this empty</label>
          <input
            id="sw-website"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        <div className="sw-grid">
          <div className="sw-field">
            <label htmlFor="sw-name">YOUR NAME *</label>
            <input
              id="sw-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              maxLength={120}
              required
            />
          </div>

          <div className="sw-field">
            <label htmlFor="sw-email">YOUR EMAIL *</label>
            <input
              id="sw-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              maxLength={200}
              required
            />
            <small>Private. Only used to reply about your work.</small>
          </div>

          <div className="sw-field sw-wide">
            <label htmlFor="sw-title">TITLE OF YOUR WORK *</label>
            <input
              id="sw-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              required
            />
          </div>

          <div className="sw-field">
            <label htmlFor="sw-category">CATEGORY</label>
            <select
              id="sw-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">Not sure / other</option>
              {categories.map((item) => (
                <option key={item.id} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <fieldset className="sw-field sw-credit">
            <legend>HOW SHOULD WE CREDIT YOU?</legend>
            <label>
              <input
                type="radio"
                name="credit"
                checked={creditAs === "name"}
                onChange={() => setCreditAs("name")}
              />
              With my name
            </label>
            <label>
              <input
                type="radio"
                name="credit"
                checked={creditAs === "anonymous"}
                onChange={() => setCreditAs("anonymous")}
              />
              Anonymously
            </label>
          </fieldset>

          <div className="sw-field sw-wide">
            <label htmlFor="sw-summary">ONE-LINE SUMMARY</label>
            <input
              id="sw-summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              maxLength={1000}
              placeholder="What is it about?"
            />
          </div>

          <div className="sw-field sw-wide">
            <label htmlFor="sw-body">PASTE YOUR WORK</label>
            <textarea
              id="sw-body"
              rows="9"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Paste your text here, or attach a PDF below. You can do both."
            />
          </div>

          <div className="sw-field sw-wide">
            <label htmlFor="sw-file">OR ATTACH A PDF (MAX 10 MB)</label>
            <input
              id="sw-file"
              type="file"
              accept="application/pdf,.pdf"
              onChange={onFileChange}
            />
            {file && <small>Attached: {file.name}</small>}
          </div>
        </div>

        <label className="sw-consent">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          <span>
            This work is mine, and I’m happy for Curiously to consider
            publishing it. Nothing is published without hearing from us first.
          </span>
        </label>

        {status && <p className="sw-status" role="status">{status}</p>}

        <button type="submit" className="hx-btn hx-btn-primary sw-submit" disabled={sending}>
          {sending ? "Sending…" : "Send it in ✦"}
        </button>
      </form>
    </main>
  );
}
