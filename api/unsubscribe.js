import { env, rest, verifySignature, escapeHtml, escapeLike } from "./_shared.js";

const page = (title, message) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;background:#fdf3f5;font-family:Georgia,serif;color:#5a2236;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:20px;">
<div style="max-width:440px;text-align:center;background:#fff8f5;border:2px solid #6b2c40;border-radius:18px;padding:40px 30px;box-shadow:6px 6px 0 #f6bfd3;">
<h1 style="margin:0 0 12px;font-style:italic;font-size:34px;">${escapeHtml(title)}</h1>
<p style="margin:0 0 24px;font-size:17px;line-height:1.5;">${escapeHtml(message)}</p>
<a href="/" style="color:#b83a67;font:700 12px Arial,sans-serif;letter-spacing:1.5px;">BACK TO CURIOUSLY →</a></div></body></html>`;

export default async function handler(req, res) {
  const email = String(req.query?.e || "").trim().toLowerCase();
  const token = String(req.query?.t || "");
  res.setHeader("Content-Type", "text/html; charset=utf-8");

  if (!email || !verifySignature(email, token)) {
    return res.status(400).send(page("Link not valid", "This unsubscribe link looks broken. Please use the link in your most recent email."));
  }
  if (!env().service) return res.status(500).send(page("Not set up", "Unsubscribe isn't configured yet."));

  try {
    const pattern = encodeURIComponent(escapeLike(email));
    await Promise.all([
      rest(`profiles?email=ilike.${pattern}`, { method: "PATCH", body: { subscribed: false } }),
      rest(`subscribers?email=ilike.${pattern}`, { method: "PATCH", body: { active: false } }),
    ]);
    if (req.method === "POST") return res.status(200).send("ok");
    return res.status(200).send(page("You’re unsubscribed", "You won’t get any more emails from Curiously. You can rejoin any time from your library."));
  } catch (error) {
    console.error("unsubscribe error:", error);
    return res.status(500).send(page("Something went wrong", "We couldn’t unsubscribe you just now. Please try again."));
  }
}
