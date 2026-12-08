import { env, rest, verifyAdmin, sign, escapeHtml } from "./_shared.js";

const KIND_LABEL = {
  update: "An update from Curiously",
  newsletter: "The Curiously newsletter",
  message: "A message from Curiously",
};

const paragraphs = (body) => String(body).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

function buildEmail(post, siteUrl, unsubscribeUrl) {
  const intro = KIND_LABEL[post.kind] || KIND_LABEL.update;
  const html = `<!doctype html>
<html><body style="margin:0;padding:0;background:#fdf3f5;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fdf3f5;padding:28px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff8f5;border:2px solid #6b2c40;border-radius:18px;">
<tr><td style="padding:34px 34px 8px;font-family:Georgia,serif;">
<div style="font:700 11px Arial,sans-serif;letter-spacing:2px;color:#b83a67;text-transform:uppercase;">${escapeHtml(intro)}</div>
<h1 style="margin:14px 0 18px;font:italic 700 34px/1.1 Georgia,serif;color:#5a2236;">${escapeHtml(post.title)}</h1></td></tr>
<tr><td style="padding:0 34px 10px;font:16px/1.65 Georgia,serif;color:#5a2236;">
${paragraphs(post.body).map((p) => `<p style="margin:0 0 16px;">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("")}
</td></tr>
<tr><td style="padding:8px 34px 30px;"><a href="${siteUrl}/members" style="display:inline-block;background:#b83a67;color:#fff8f5;text-decoration:none;font:700 12px Arial,sans-serif;letter-spacing:1.5px;text-transform:uppercase;padding:14px 22px;border-radius:999px;">Read it on Curiously</a></td></tr>
</table>
<p style="max-width:520px;margin:18px auto 0;font:12px/1.6 Arial,sans-serif;color:#8a5d69;">You’re getting this because you subscribed to Curiously. <a href="${unsubscribeUrl}" style="color:#8a5d69;">Unsubscribe</a></p>
</td></tr></table></body></html>`;

  const text = [intro.toUpperCase(), "", post.title, "", paragraphs(post.body).join("\n\n"), "", `Read it on Curiously: ${siteUrl}/members`, "", `Unsubscribe: ${unsubscribeUrl}`].join("\n");
  return { html, text };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Use POST." });
  }

  const config = env();
  const missing = [
    !config.url && "SUPABASE_URL (or VITE_SUPABASE_URL)",
    !config.service && "SUPABASE_SERVICE_ROLE_KEY",
    !config.resendKey && "RESEND_API_KEY",
    !config.from && "RESEND_FROM",
  ].filter(Boolean);
  if (missing.length) {
    return res.status(500).json({ error: `Email isn't set up yet. Missing environment variable(s): ${missing.join(", ")}.` });
  }

  try {
    if (!(await verifyAdmin(req))) return res.status(403).json({ error: "Admins only." });

    const postId = req.body?.postId;
    if (!postId || !/^[0-9a-f-]{36}$/i.test(String(postId))) {
      return res.status(400).json({ error: "Missing or invalid postId." });
    }

    const post = (await rest(`member_posts?id=eq.${postId}&select=id,title,kind,body,published`))?.[0];
    if (!post) return res.status(404).json({ error: "Post not found." });
    if (!post.published) return res.status(400).json({ error: "Publish the post before emailing it." });

    const [members, list] = await Promise.all([
      rest("profiles?subscribed=eq.true&select=email"),
      rest("subscribers?active=eq.true&select=email"),
    ]);

    const seen = new Set();
    const recipients = [];
    for (const row of [...(members || []), ...(list || [])]) {
      const email = String(row?.email || "").trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || seen.has(email)) continue;
      seen.add(email);
      recipients.push(email);
    }
    if (!recipients.length) return res.status(200).json({ sent: 0, failed: 0, note: "No subscribers yet." });

    const siteUrl = config.siteUrl || `https://${req.headers["x-forwarded-host"] || req.headers.host}`;
    let sent = 0, failed = 0, firstError = "";

    for (let i = 0; i < recipients.length; i += 100) {
      const chunk = recipients.slice(i, i + 100);
      const messages = chunk.map((email) => {
        const unsubscribeUrl = `${siteUrl}/api/unsubscribe?e=${encodeURIComponent(email)}&t=${sign(email)}`;
        const { html, text } = buildEmail(post, siteUrl, unsubscribeUrl);
        return {
          from: config.from, to: [email], subject: post.title, html, text,
          headers: { "List-Unsubscribe": `<${unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        };
      });

      const response = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${config.resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(messages),
      });

      if (response.ok) sent += chunk.length;
      else {
        failed += chunk.length;
        if (!firstError) firstError = (await response.json().catch(() => ({})))?.message || `Resend error ${response.status}`;
      }
    }

    if (sent > 0) {
      await rest(`member_posts?id=eq.${postId}`, { method: "PATCH", body: { emailed_at: new Date().toISOString(), email_count: sent } });
    }
    return res.status(failed && !sent ? 502 : 200).json({ sent, failed, ...(firstError ? { error: firstError } : {}) });
  } catch (error) {
    console.error("send-newsletter error:", error);
    return res.status(500).json({ error: "Something went wrong sending the email." });
  }
}
