import { useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "../supabase";
import { useAuth } from "../auth/authContext";
import { Sparkle, Lotus } from "../components/Doodles";

const COPY = {
  login: { title: "Welcome back.", button: "Log in" },
  signup: { title: "Join Curiously.", button: "Create my account" },
  forgot: { title: "Forgot it?", button: "Send reset link" },
  reset: { title: "New password.", button: "Save new password" },
};

export default function Account() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { user, loading } = useAuth();

  const startMode = params.get("mode");
  const [mode, setMode] = useState(COPY[startMode] ? startMode : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [subscribe, setSubscribe] = useState(true);
  const [status, setStatus] = useState("");
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { document.title = "Account · Curiously"; }, []);

  const rawNext = params.get("next") || "/library";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/library";

  function switchMode(newMode) {
    setMode(newMode);
    setStatus("");
    setIsError(false);
    const query = {};
    if (newMode !== "login") query.mode = newMode;
    if (next !== "/library") query.next = next;
    setParams(query, { replace: true });
  }

  function fail(message) {
    setIsError(true);
    setStatus(message);
    setBusy(false);
  }

  if (!loading && user && mode !== "reset") return <Navigate to={next} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setIsError(false);
    setStatus("");

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) return fail("Incorrect email or password.");
      navigate(next, { replace: true });
      return;
    }

    if (mode === "signup") {
      if (password.length < 8) return fail("Please choose a password with at least 8 characters.");
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { display_name: name.trim(), subscribe }, emailRedirectTo: `${window.location.origin}/library` },
      });
      if (error) return fail(error.message || "We couldn't create that account.");
      if (data.user && data.user.identities?.length === 0) return fail("There's already an account with that email. Try logging in.");
      if (data.session) { navigate(next, { replace: true }); return; }
      setBusy(false);
      setStatus("Almost there! Check your email and click the link to confirm your account.");
      return;
    }

    if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/account?mode=reset` });
      if (error) return fail("We couldn't send that email. Please try again.");
      setBusy(false);
      setStatus("If an account exists for that email, a reset link is on its way.");
      return;
    }

    if (mode === "reset") {
      if (password.length < 8) return fail("Please choose a password with at least 8 characters.");
      const { error } = await supabase.auth.updateUser({ password });
      if (error) return fail("We couldn't update your password. The link may have expired.");
      navigate("/library", { replace: true });
    }
  }

  const needsEmail = mode !== "reset";
  const needsPassword = mode !== "forgot";

  return (
    <main className="ac-page">
      <Sparkle className="ac-spark" style={{ left: "10%", top: 120, width: 28 }} />
      <Sparkle className="ac-spark" color="var(--cantaloupe)" style={{ right: "12%", top: 200, width: 20 }} />

      <section className="ac-card">
        <Lotus className="ac-lotus" />
        <span className="hx-script">{mode === "signup" ? "psst… it’s free" : "hello again"}</span>
        <h1>{COPY[mode].title}</h1>

        {mode === "signup" && <p className="ac-intro">Save stories, pick up where you left off, and get the members-only updates and newsletters.</p>}
        {mode === "reset" && !user && !loading && <p className="ac-intro">Open the reset link from your email to choose a new password.</p>}

        <form onSubmit={handleSubmit}>
          {mode === "signup" && (
            <div className="sw-field">
              <label htmlFor="ac-name">NAME</label>
              <input id="ac-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" maxLength={60} />
            </div>
          )}
          {needsEmail && (
            <div className="sw-field">
              <label htmlFor="ac-email">EMAIL</label>
              <input id="ac-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </div>
          )}
          {needsPassword && (
            <div className="sw-field">
              <label htmlFor="ac-password">{mode === "reset" ? "NEW PASSWORD" : "PASSWORD"}</label>
              <input id="ac-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "login" ? undefined : 8} required />
            </div>
          )}
          {mode === "signup" && (
            <label className="sw-consent ac-subscribe">
              <input type="checkbox" checked={subscribe} onChange={(e) => setSubscribe(e.target.checked)} />
              <span>Subscribe me to Curiously: members-only updates and newsletters by email. Free, unsubscribe any time.</span>
            </label>
          )}

          {status && <p className={`sw-status ${isError ? "" : "ac-ok"}`} role="status">{status}</p>}

          <button type="submit" className="hx-btn hx-btn-primary ac-submit" disabled={busy || (mode === "reset" && !user)}>
            {busy ? "One moment…" : COPY[mode].button}
          </button>
        </form>

        <div className="ac-links">
          {mode === "login" && (<>
            <button type="button" onClick={() => switchMode("signup")}>New here? Create an account</button>
            <button type="button" onClick={() => switchMode("forgot")}>Forgot password?</button>
          </>)}
          {mode === "signup" && <button type="button" onClick={() => switchMode("login")}>Already have an account? Log in</button>}
          {(mode === "forgot" || mode === "reset") && <button type="button" onClick={() => switchMode("login")}>Back to log in</button>}
        </div>
      </section>
    </main>
  );
}
