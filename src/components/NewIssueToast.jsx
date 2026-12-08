import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";

const KEY = "curiously-toast-dismissed";

export default function NewIssueToast() {
  const { pathname } = useLocation();
  const [ready, setReady] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(KEY) === "1";
    } catch {
      return false; // storage unavailable: just show it
    }
  });

  useEffect(() => {
    if (dismissed) return undefined;
    const timer = setTimeout(() => setReady(true), 1800);
    return () => clearTimeout(timer);
  }, [dismissed]);

  function dismiss() {
    setDismissed(true);
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      /* ignore */
    }
  }

  if (!ready || dismissed || pathname !== "/") return null;

  return (
    <aside className="hx-toast" aria-label="New issue">
      <i className="hx-tape" aria-hidden="true" />
      <button type="button" className="hx-toast-close" aria-label="Dismiss" onClick={dismiss}>
        ×
      </button>
      <span className="hx-script">psst… new issue!</span>
      <p>Issue No. 001 just dropped. Come take a look.</p>
      <Link to="/articles" onClick={dismiss}>
        READ IT →
      </Link>
    </aside>
  );
}
