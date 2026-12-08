import { createHmac, timingSafeEqual } from "node:crypto";

export function env() {
  return {
    url: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
    anon: process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    service: process.env.SUPABASE_SERVICE_ROLE_KEY,
    resendKey: process.env.RESEND_API_KEY,
    from: process.env.RESEND_FROM,
    siteUrl: (process.env.SITE_URL || "").replace(/\/$/, ""),
    secret: process.env.UNSUBSCRIBE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
}

export async function rest(path, { method = "GET", body } = {}) {
  const { url, service } = env();
  const response = await fetch(`${url}/rest/v1/${path}`, {
    method,
    // New-style secret keys (sb_secret_...) are not JWTs: send them as apikey only.
    // Legacy service_role keys are JWTs and also go in Authorization.
    headers: {
      apikey: service,
      ...(String(service).startsWith("sb_") ? {} : { Authorization: `Bearer ${service}` }),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const error = new Error(data?.message || `Supabase error ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return data;
}

/* Confirms the caller is a logged-in ADMIN. Returns the user, or null. */
export async function verifyAdmin(req) {
  const { url, anon } = env();
  const header = req.headers.authorization || req.headers.Authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;

  const userResponse = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: anon, Authorization: `Bearer ${token}` },
  });
  if (!userResponse.ok) return null;

  const user = await userResponse.json();
  if (!user?.id) return null;

  const rows = await rest(`admins?user_id=eq.${encodeURIComponent(user.id)}&select=user_id`);
  return rows?.length ? user : null;
}

export function sign(email) {
  return createHmac("sha256", env().secret).update(String(email).toLowerCase()).digest("hex");
}

export function verifySignature(email, token) {
  try {
    const expected = Buffer.from(sign(email), "hex");
    const given = Buffer.from(String(token), "hex");
    return expected.length === given.length && timingSafeEqual(expected, given);
  } catch {
    return false;
  }
}

export function escapeHtml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

export function escapeLike(value) {
  return String(value).replace(/[\\%_]/g, (c) => `\\${c}`);
}
