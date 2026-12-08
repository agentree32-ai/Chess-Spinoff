// MateIQ · Edge Function "auth-login"
// Lets players who registered with an email also log in with their username.
//   POST { username, password }  →  { access_token, refresh_token }  |  { error }
// The email address is looked up on the server and never sent to the browser
// unless the password is correct (it is part of the player's own session then).
// The same error is returned for "no such user" and "wrong password".
//
// Deploy with "Verify JWT" switched OFF (people calling it are not logged in yet).
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const WRONG = "Wrong email/username or password.";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Invalid request" }, 400); }
  const username = typeof body?.username === "string" ? body.username.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username) || !password || password.length > 72) return json({ error: WRONG }, 400);

  const url = Deno.env.get("SUPABASE_URL");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") || service;
  if (!url || !service) return json({ error: "The server is not configured" }, 500);
  const opts = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, service, opts);

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const { data: email, error: lErr } = await admin.rpc("login_lookup", { name: username, client_ip: ip });
  if (lErr) { console.error("lookup", lErr); return json({ error: "Could not log in. Please try again." }, 500); }
  if (email === "LIMIT") return json({ error: "Too many attempts. Please wait 15 minutes and try again." }, 429);
  if (email === "NONE") return json({ error: WRONG }, 400);

  const login = createClient(url, anon!, opts); // separate client so the admin client keeps its service role
  const { data, error } = await login.auth.signInWithPassword({ email: String(email), password });
  if (error || !data.session) {
    if (error && /not confirmed/i.test(error.message)) return json({ error: "Please confirm your email first. Check your inbox (and spam folder) for the link.", code: "email_not_confirmed" }, 400);
    return json({ error: WRONG }, 400);
  }
  await admin.rpc("login_succeeded", { name: username, client_ip: ip });
  return json({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
});
