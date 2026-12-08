// MateIQ · Edge Function "auth-username"
// Creates a username-only account (no email) as a real Supabase Auth user.
//   POST { username, password }  →  { ok: true }  |  { error }
// The browser then logs in normally with signInWithPassword, using the
// internal address <username>@users.mateiq.invalid. Passwords are hashed by
// Supabase Auth; nothing here stores them. The service-role key is read from
// the function's environment and never leaves the server.
//
// Deploy with "Verify JWT" switched OFF (visitors calling it are not logged in yet).
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const DOMAIN = "users.mateiq.invalid";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

function passwordProblem(pw: string, username: string): string | null {
  if (pw.length < 8) return "Password must be at least 8 characters";
  if (pw.length > 72) return "Password must be at most 72 characters";
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/[0-9]/.test(pw))
    return "Password needs a lowercase letter, an uppercase letter and a number";
  if (pw.toLowerCase().includes(username.toLowerCase())) return "Password must not contain your username";
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Invalid request" }, 400); }
  const username = typeof body?.username === "string" ? body.username.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!/^[A-Za-z0-9_]{3,20}$/.test(username))
    return json({ error: "Username must be 3–20 letters, numbers or underscores" }, 400);
  const pp = passwordProblem(password, username);
  if (pp) return json({ error: pp }, 400);

  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return json({ error: "The server is not configured" }, 500);
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const { data: ticket, error: tErr } = await admin.rpc("issue_username_ticket", { name: username, client_ip: ip });
  if (tErr) { console.error("ticket", tErr); return json({ error: "Could not create the account. Please try again." }, 500); }
  if (ticket !== "ok") return json({ error: String(ticket) }, ticket === "That username is already taken" ? 409 : 400);

  const { error } = await admin.auth.admin.createUser({
    email: `${username.toLowerCase()}@${DOMAIN}`,
    password,
    email_confirm: true,
    user_metadata: { username },
  });
  if (error) {
    console.error("createUser", error);
    const m = error.message || "";
    if (/already|registered|exists/i.test(m)) return json({ error: "That username is already taken" }, 409);
    if (/password/i.test(m)) return json({ error: m }, 400);
    return json({ error: "Could not create the account. Please try again." }, 500);
  }
  return json({ ok: true });
});
