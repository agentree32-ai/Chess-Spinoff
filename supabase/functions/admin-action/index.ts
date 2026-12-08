// MateIQ — staff actions (Edge Function "admin-action")
//   POST { action, ...args } with the staff member's session token.
//   Every action checks the caller's permissions here on the server (the website only hides buttons),
//   checks rank (nobody acts on someone of the same or a higher rank, so owners are untouchable),
//   requires a reason for serious actions, rate-limits staff and writes public.admin_log.
//
// Deploy with "Verify JWT" switched OFF: this function checks the session itself.
// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

// Every permission that exists. Roles and individual grants may only use these.
const PERMS: Record<string, string> = {
  "users.view": "View players, their history, sanctions and moderation notes",
  "users.view_private": "See email addresses and last login",
  "users.edit": "Change usernames, pictures and bios",
  "users.logout": "Log players out of every device",
  "users.reset_login": "Reset a player's login (email link or temporary password)",
  "users.delete": "Delete accounts",
  "ban.temp": "Suspend accounts for up to 30 days",
  "ban.perm": "Ban accounts permanently (and lift permanent bans)",
  "ban.lift": "Lift temporary suspensions",
  "restrict.play": "Block players from starting online games",
  "rating.adjust": "Change or reset ratings",
  "match.view": "See every live match",
  "match.spectators": "Remove spectators from a match",
  "match.remove_player": "Remove a player from a match (the game is cancelled, no winner)",
  "match.cancel": "Cancel a match without a winner",
  "match.force_result": "Force a resignation or draw, or declare a winner",
  "match.restart": "Restart a match with the same players",
  "chat.delete": "Delete live-chat messages",
  "chat.bulk_delete": "Delete many messages at once / a player's recent messages",
  "chat.clear": "Clear the whole live chat",
  "chat.mute": "Mute players in chat for up to 7 days",
  "chat.ban": "Ban players from chat permanently",
  "chat.lock": "Lock the live chat for a while",
  "chat.settings": "Turn chat on/off, slow mode, limits and banned words",
  "chat.announce": "Send announcements to everyone",
  "reports.view": "See reports and escalate them",
  "reports.handle": "Close reports",
  "notes.write": "Write internal notes on players",
  "warn.issue": "Send warnings to players",
  "analytics.view": "See the dashboard numbers",
  "settings.manage": "Platform settings: game modes, maintenance, ratings, defaults",
  "staff.manage": "Give roles and permissions, create roles, suspend staff",
  "audit.view_all": "Read every staff member's actions",
};
const REASON_MIN = 3;
const RATE_PER_MIN = 30;
const UNAME_RESERVED = /^(guest|admin|administrator|mateiq|stockfish|system|moderator|support|root)/i;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const fail = (error: string, status = 400, extra: Record<string, unknown> = {}) => json({ error, ...extra }, status);
class Stop extends Error { msg: string; status: number; constructor(msg: string, status = 400) { super(msg); this.msg = msg; this.status = status; } }
const isId = (v: unknown) => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const clip = (v: unknown, n: number) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map((x) => ABC[x % 32]).join("");
// 'infinity' timestamps (permanent bans) arrive as the text "infinity"
const isForever = (v: unknown) => !!v && (/infinity/i.test(String(v)) || new Date(String(v)).getFullYear() > 9000);
const fmtMin = (m: number) => (m >= 1440 ? Math.round(m / 1440) + " day" + (m >= 2880 ? "s" : "") : m >= 60 ? Math.round(m / 60) + " hour" + (m >= 120 ? "s" : "") : m + " minutes");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("Method not allowed", 405);
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return fail("The server is not configured", 500);
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s*/i, "").trim();
  const { data: who } = token ? await db.auth.getUser(token) : { data: null };
  if (!who?.user) return fail("Please log in.", 401);
  const uid = who.user.id;
  let body: Record<string, any>;
  try { body = await req.json(); } catch { return fail("Invalid request"); }
  const action = String(body.action ?? "");

  // ---------- who is asking ----------
  const info = async (id: string) => { const { data, error } = await db.rpc("staff_info", { p_user: id }); if (error) throw error; return data ?? { rank: 0, perms: [] }; };
  const me = await info(uid);
  const myName = (await db.from("profiles").select("username").eq("id", uid).maybeSingle()).data?.username ?? "staff";
  if (!(me.rank > 0)) return fail("This is for MateIQ staff only.", 403);
  const can = (p: string) => me.owner || (me.perms ?? []).includes(p);
  const need = (p: string) => { if (!can(p)) throw new Stop("You don’t have permission for that (" + p + ").", 403); };
  const reasonOf = (required = true) => {
    const r = clip(body.reason, 300);
    if (required && r.length < REASON_MIN) throw new Stop("Please give a reason (it is saved in the audit log).");
    return r || null;
  };
  // the player being acted on, with the rank check
  const target = async (id: unknown, allowSelf = false, anyRank = false) => {
    if (!isId(id)) throw new Stop("Unknown player.");
    const { data: p } = await db.from("profiles").select("id,username,kind,role,avatar,bio").eq("id", id).maybeSingle();
    if (!p) throw new Stop("That player doesn’t exist.", 404);
    const ti = await info(p.id);
    if (p.id === uid && !allowSelf) throw new Stop("You can’t do that to yourself.");
    if (p.id !== uid && !anyRank && ti.rank >= me.rank) throw new Stop("You can’t act on staff of your rank or higher.", 403);
    return { ...p, staff: ti };
  };
  const log = async (act: string, o: Record<string, any> = {}) => {
    await db.from("admin_log").insert({ actor_id: uid, actor_name: myName, action: act, target_id: o.target?.id ?? o.target_id ?? null,
      target_name: o.target?.username ?? o.target_name ?? null, game_id: o.game_id ?? null, reason: o.reason ?? null,
      detail: o.detail ?? null, outcome: o.outcome ?? "ok" });
  };
  const notify = (user_id: string, kind: string, text: string, game_id: string | null = null) =>
    db.from("user_notices").insert({ user_id, kind, body: text.slice(0, 600), game_id });
  const sanctions = async (id: string) => (await db.from("user_sanctions").select("*").eq("user_id", id).maybeSingle()).data ?? {};
  const sanction = async (id: string, patch: Record<string, unknown>) => {
    const { error } = await db.from("user_sanctions").upsert({ user_id: id, ...patch, updated_at: new Date().toISOString() });
    if (error) throw error;
  };
  const game = async (id: unknown, strict = true) => {
    if (!isId(id)) throw new Stop("Unknown match.");
    const { data: g } = await db.from("games").select("*").eq("id", id).maybeSingle();
    if (!g) throw new Stop("That match doesn’t exist.", 404);
    if (!strict) return g;
    // no staff tools on your own games, and none on games of staff at or above your rank
    if ([g.white_id, g.black_id, g.creator_id].includes(uid)) throw new Stop("You can’t use staff tools on your own match.", 403);
    for (const p of [g.white_id, g.black_id].filter(Boolean)) if ((await info(p)).rank >= me.rank) throw new Stop("A player in this match is staff of your rank or higher.", 403);
    return g;
  };
  const setting = async (k: string) => (await db.from("app_settings").select("value").eq("key", k).maybeSingle()).data?.value ?? {};
  const putSetting = async (k: string, value: unknown) => {
    const { error } = await db.from("app_settings").upsert({ key: k, value, updated_at: new Date().toISOString(), updated_by: uid });
    if (error) throw error;
  };
  // end a live game without a winner (cancelled games are never rated)
  const cancelGame = async (g: any, why: string) => {
    if (!["active", "waiting"].includes(g.status)) throw new Stop("That match is already over.");
    const { data, error } = await db.from("games").update({ status: "aborted", reason: g.status === "waiting" ? "cancelled" : "aborted", draw_offer: null })
      .eq("id", g.id).in("status", ["active", "waiting"]).select().maybeSingle();
    if (error) throw error;
    if (!data) throw new Stop("That match just ended.");
    for (const p of [g.white_id, g.black_id].filter(Boolean)) await notify(p, "kick", why, g.id);
    return data;
  };

  // read-only actions are not rate-limited or logged; everything else is
  const READS = ["me", "dashboard", "users.search", "users.get", "matches.list", "reports.list", "log.list", "staff.list"];
  if (!READS.includes(action)) {
    const since = new Date(Date.now() - 60_000).toISOString();
    const { count } = await db.from("admin_log").select("id", { count: "exact", head: true }).eq("actor_id", uid).gte("created_at", since);
    if ((count ?? 0) >= RATE_PER_MIN) return fail("Slow down — too many staff actions in the last minute.", 429);
  }

  try {
    // ======================= reading =======================
    if (action === "me") {
      const { data: roles } = await db.from("staff_roles").select("*").order("rank", { ascending: false });
      return json({ ok: true, me: { ...me, id: uid, name: myName }, perms: PERMS, roles });
    }
    if (action === "dashboard") {
      need("analytics.view");
      const { data: stats, error } = await db.rpc("admin_stats");
      if (error) throw error;
      let q = db.from("admin_log").select("*").order("created_at", { ascending: false }).limit(15);
      if (!can("audit.view_all")) q = q.eq("actor_id", uid);
      return json({ ok: true, stats, recent: (await q).data ?? [] });
    }
    if (action === "users.search") {
      need("users.view");
      const s = clip(body.q, 80);
      if (s.length < 2) return json({ ok: true, users: [] });
      const ids = new Set<string>();
      const byId: Record<string, any> = {};
      if (isId(s)) ids.add(s.toLowerCase());
      const { data: byName } = await db.from("profiles").select("id").ilike("username", "%" + s.replace(/[%_\\]/g, "\\$&") + "%").limit(25);
      (byName ?? []).forEach((p: any) => ids.add(p.id));
      if (s.includes("@") && can("users.view_private")) {
        const { data: em } = await db.rpc("admin_find_users", { p_q: s });
        (em ?? []).forEach((u: any) => { ids.add(u.id); byId[u.id] = u; });
      }
      if (!ids.size) return json({ ok: true, users: [] });
      const { data: rows } = await db.from("profiles").select("id,username,kind,role,avatar,avatar_img,country,created_at,last_seen,player_stats(rating,games)").in("id", [...ids]);
      const { data: sn } = await db.from("user_sanctions").select("*").in("user_id", [...ids]);
      const S = Object.fromEntries((sn ?? []).map((x: any) => [x.user_id, x]));
      return json({ ok: true, users: (rows ?? []).map((p: any) => ({ ...p, email: can("users.view_private") ? byId[p.id]?.email : undefined, sanctions: S[p.id] ?? null })) });
    }
    if (action === "users.get") {
      need("users.view");
      if (!isId(body.id)) throw new Stop("Unknown player.");
      const { data: p } = await db.from("profiles").select("*,player_stats(*)").eq("id", body.id).maybeSingle();
      if (!p) throw new Stop("That player doesn’t exist.", 404);
      const out: Record<string, any> = { profile: p, staff: await info(p.id), sanctions: await sanctions(p.id) };
      if (can("users.view_private")) { const { data: a } = await db.rpc("admin_user_auth", { p_user: p.id }); out.auth = (a ?? [])[0] ?? null; }
      out.games = (await db.from("games").select("id,status,result,reason,white_id,black_id,white_name,black_name,rated,white_delta,black_delta,ply,time_base,time_inc,creature,created_at,ended_at")
        .or(`white_id.eq.${p.id},black_id.eq.${p.id}`).order("created_at", { ascending: false }).limit(25)).data ?? [];
      out.notes = (await db.from("mod_notes").select("*").eq("user_id", p.id).order("created_at", { ascending: false }).limit(50)).data ?? [];
      out.history = (await db.from("admin_log").select("*").eq("target_id", p.id).order("created_at", { ascending: false }).limit(50)).data ?? [];
      if (can("reports.view")) {
        out.reports_about = (await db.from("reports").select("*").eq("target_id", p.id).order("created_at", { ascending: false }).limit(30)).data ?? [];
        out.reports_by = (await db.from("reports").select("id,kind,status,target_name,created_at").eq("reporter_id", p.id).order("created_at", { ascending: false }).limit(15)).data ?? [];
      }
      return json({ ok: true, ...out });
    }
    if (action === "matches.list") {
      need("match.view");
      const { data } = await db.from("games").select("id,code,status,white_id,black_id,white_name,black_name,ply,fen,time_base,time_inc,white_ms,black_ms,started_at,created_at,updated_at,last_move_at,creature,rated")
        .in("status", ["active", "waiting"]).order("created_at", { ascending: false }).limit(200);
      return json({ ok: true, games: data ?? [] });
    }
    if (action === "reports.list") {
      need("reports.view");
      const st = ["open", "escalated", "closed"].includes(body.status) ? body.status : null;
      let q = db.from("reports").select("*").order("created_at", { ascending: false }).limit(100);
      q = st ? q.eq("status", st) : q.in("status", ["open", "escalated"]);
      return json({ ok: true, reports: (await q).data ?? [] });
    }
    if (action === "log.list") {
      let q = db.from("admin_log").select("*").order("created_at", { ascending: false }).limit(100);
      if (!can("audit.view_all")) q = q.eq("actor_id", uid);
      else if (isId(body.actor)) q = q.eq("actor_id", body.actor);
      if (Number(body.before) > 0) q = q.lt("id", Number(body.before));
      if (body.act) q = q.ilike("action", clip(body.act, 40) + "%");
      return json({ ok: true, log: (await q).data ?? [], all: can("audit.view_all") });
    }
    if (action === "staff.list") {
      need("staff.manage");
      const { data: ps } = await db.from("profiles").select("id,username,role,avatar,avatar_img,last_seen").not("role", "is", null).order("username");
      const staff = [];
      for (const p of ps ?? []) staff.push({ ...p, staff: await info(p.id) });
      const { data: roles } = await db.from("staff_roles").select("*").order("rank", { ascending: false });
      const since = new Date(Date.now() - 7 * 86400_000).toISOString();
      const { data: acts } = await db.from("admin_log").select("actor_id").gte("created_at", since).limit(5000);
      const n: Record<string, number> = {};
      (acts ?? []).forEach((a: any) => n[a.actor_id] = (n[a.actor_id] ?? 0) + 1);
      return json({ ok: true, staff: staff.map((s) => ({ ...s, actions_7d: n[s.id] ?? 0 })), roles, perms: PERMS });
    }

    // ======================= players =======================
    if (action === "user.edit") {
      need("users.edit");
      // the owner may rename anyone, themselves included; other staff only players below their rank
      const owner = !!me.owner, t = await target(body.id, owner, owner), self = t.id === uid;
      const reason = self ? reasonOf(false) : reasonOf(), patch: Record<string, unknown> = {};
      let newName = "";
      if (body.username != null && body.username !== t.username) {
        const u = clip(body.username, 20);
        if (!/^[A-Za-z0-9_]{3,20}$/.test(u)) throw new Stop("Usernames have 3–20 letters, numbers or underscores.");
        if (!owner && UNAME_RESERVED.test(u)) throw new Stop("That username is reserved.");
        const { data: taken } = await db.from("profiles").select("id").ilike("username", u.replace(/_/g, "\\_")).neq("id", t.id).maybeSingle();
        if (taken) throw new Stop("That username is already taken.");
        newName = u;
      }
      if (body.clear_picture) { patch.avatar_img = null; patch.avatar = "🙂"; }
      if (body.bio != null && body.bio !== (t.bio ?? "")) patch.bio = clip(body.bio, 200);
      if (!newName && !Object.keys(patch).length) throw new Stop("Nothing to change.");
      if (newName) {
        // also moves the login address of username-only accounts, so they can log in with the new name
        const { data: r, error } = await db.rpc("admin_rename", { p_user: t.id, p_name: newName });
        if (error) {
          if (t.kind === "username") throw new Stop("Run the 0012_rename migration in Supabase first (needed to rename username accounts).");
          patch.username = newName;
        } else if (r !== "ok") throw new Stop(String(r));
      }
      if (Object.keys(patch).length) { const { error } = await db.from("profiles").update(patch).eq("id", t.id); if (error) throw error; }
      await log("user.edit", { target: t, reason, detail: { username: newName || undefined, old_username: newName ? t.username : undefined, bio: patch.bio, avatar_img: patch.avatar_img === null ? "removed" : undefined } });
      if (!self) await notify(t.id, "notice", "MateIQ staff changed your profile" + (newName ? ` (your username is now ${newName}` + (t.kind === "username" ? " — use it to log in" : "") + ")" : "") + ". Reason: " + reason);
      return json({ ok: true, username: newName || t.username });
    }
    if (action === "user.ban" || action === "user.unban") {
      const t = await target(body.id), reason = reasonOf(), s = await sanctions(t.id);
      if (action === "user.unban") {
        const perm = isForever(s.banned_until);
        need(perm ? "ban.perm" : "ban.lift");
        await sanction(t.id, { banned_until: null, ban_reason: null });
        await db.auth.admin.updateUserById(t.id, { ban_duration: "none" });
        await log("user.unban", { target: t, reason });
        return json({ ok: true });
      }
      const perm = !!body.permanent, min = Math.floor(Number(body.minutes) || 0);
      if (perm) need("ban.perm"); else { need("ban.temp"); if (min < 10 || min > 43200) throw new Stop("Suspensions last 10 minutes to 30 days."); }
      const until = perm ? "infinity" : new Date(Date.now() + min * 60_000).toISOString();
      await sanction(t.id, { banned_until: until, ban_reason: reason });
      const { error: be } = await db.auth.admin.updateUserById(t.id, { ban_duration: perm ? "876000h" : min + "m" });
      await notify(t.id, "logout", (perm ? "Your account has been banned" : "Your account is suspended for " + fmtMin(min)) + ". Reason: " + reason);
      await db.rpc("admin_kill_sessions", { p_user: t.id });
      const { data: live } = await db.from("games").select("*").in("status", ["active", "waiting"]).or(`white_id.eq.${t.id},black_id.eq.${t.id},creator_id.eq.${t.id}`);
      for (const g of live ?? []) { try { await cancelGame(g, "The match was cancelled by MateIQ staff (a player was removed)."); } catch { /* already over */ } }
      await log(perm ? "user.ban" : "user.suspend", { target: t, reason, detail: { minutes: perm ? null : min, auth_ban: be ? be.message : "ok" } });
      return json({ ok: true });
    }
    if (action === "user.logout") {
      need("users.logout");
      const t = await target(body.id), reason = reasonOf();
      await notify(t.id, "logout", "You were logged out by MateIQ staff. Reason: " + reason);
      const { data: n } = await db.rpc("admin_kill_sessions", { p_user: t.id });
      await log("user.logout", { target: t, reason, detail: { sessions: n } });
      return json({ ok: true, sessions: n });
    }
    if (action === "user.reset_login") {
      need("users.reset_login");
      const t = await target(body.id), reason = reasonOf();
      const { data: a } = await db.rpc("admin_user_auth", { p_user: t.id });
      const email = (a ?? [])[0]?.email ?? "";
      if (!email || t.kind === "guest") throw new Stop("Guest accounts have no login to reset.");
      if (!email.endsWith("@users.mateiq.invalid")) {
        const site = /^https:\/\/[\w.-]+(\/[\w./-]*)?$/.test(String(body.site ?? "")) ? String(body.site) : undefined;
        const { error } = await db.auth.resetPasswordForEmail(email, site ? { redirectTo: site } : undefined);
        if (error) throw new Stop("Couldn’t send the reset email: " + error.message, 502);
        await log("user.reset_login", { target: t, reason, detail: { method: "email" } });
        return json({ ok: true, method: "email" });
      }
      // username accounts have no email: set a one-time password the owner passes on privately
      const pw = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => ABC[x % 32]).join("");
      const { error } = await db.auth.admin.updateUserById(t.id, { password: pw });
      if (error) throw error;
      await db.rpc("admin_kill_sessions", { p_user: t.id });
      await log("user.reset_login", { target: t, reason, detail: { method: "temporary password" } });
      return json({ ok: true, method: "password", password: pw });
    }
    if (action === "user.delete") {
      need("users.delete");
      const t = await target(body.id), reason = reasonOf();
      if (String(body.confirm ?? "").toLowerCase() !== t.username.toLowerCase()) throw new Stop("Type the player’s username to confirm.");
      await log("user.delete", { target: t, reason });
      const { error } = await db.auth.admin.deleteUser(t.id);
      if (error) { await log("user.delete", { target: t, reason, outcome: "failed: " + error.message }); throw error; }
      return json({ ok: true });
    }
    if (action === "user.restrict_play") {
      need("restrict.play");
      const t = await target(body.id), reason = reasonOf(), min = Math.floor(Number(body.minutes) || 0);
      if (min < 0 || min > 525600) throw new Stop("Between 0 (lift) and 365 days.");
      await sanction(t.id, { play_blocked_until: min ? new Date(Date.now() + min * 60_000).toISOString() : null, play_reason: min ? reason : null });
      if (min) await notify(t.id, "sanction", "You can’t start online games for " + fmtMin(min) + ". Reason: " + reason);
      await log(min ? "user.restrict_play" : "user.unrestrict_play", { target: t, reason, detail: { minutes: min } });
      return json({ ok: true });
    }
    if (action === "user.mute" || action === "user.unmute") {
      const t = await target(body.id);
      if (action === "user.unmute") {
        const s = await sanctions(t.id), perm = isForever(s.chat_muted_until);
        need(perm ? "chat.ban" : "chat.mute");
        await sanction(t.id, { chat_muted_until: null, mute_reason: null });
        await log("user.unmute", { target: t, reason: reasonOf(false) });
        return json({ ok: true });
      }
      const reason = reasonOf(), perm = !!body.permanent, min = Math.floor(Number(body.minutes) || 0);
      if (perm) need("chat.ban"); else { need("chat.mute"); if (min < 1 || min > 10080) throw new Stop("Mutes last 1 minute to 7 days."); }
      await sanction(t.id, { chat_muted_until: perm ? "infinity" : new Date(Date.now() + min * 60_000).toISOString(), mute_reason: reason });
      await notify(t.id, "sanction", (perm ? "You’re banned from chat" : "You’re muted in chat for " + fmtMin(min)) + ". Reason: " + reason);
      await log(perm ? "user.chat_ban" : "user.mute", { target: t, reason, detail: { minutes: perm ? null : min } });
      return json({ ok: true });
    }
    if (action === "user.warn") {
      need("warn.issue");
      const t = await target(body.id), reason = reasonOf();
      await notify(t.id, "warning", reason);
      await log("user.warn", { target: t, reason });
      return json({ ok: true });
    }
    if (action === "user.note") {
      need("notes.write");
      const t = await target(body.id, true), text = clip(body.text, 1000);
      if (text.length < 2) throw new Stop("Write a note first.");
      const { error } = await db.from("mod_notes").insert({ user_id: t.id, author_id: uid, author_name: myName, body: text });
      if (error) throw error;
      await log("user.note", { target: t });
      return json({ ok: true });
    }
    if (action === "user.rating") {
      need("rating.adjust");
      const t = await target(body.id), reason = reasonOf(), r = Math.round(Number(body.rating));
      if (!(r >= 100 && r <= 3500)) throw new Stop("Ratings go from 100 to 3500.");
      const { data: old } = await db.from("player_stats").select("rating").eq("user_id", t.id).maybeSingle();
      const { error } = await db.from("player_stats").update({ rating: r, updated_at: new Date().toISOString() }).eq("user_id", t.id);
      if (error) throw error;
      await notify(t.id, "notice", `MateIQ staff set your rating to ${r}. Reason: ${reason}`);
      await log("user.rating", { target: t, reason, detail: { from: old?.rating, to: r } });
      return json({ ok: true });
    }

    // ======================= matches =======================
    if (action === "match.cancel") {
      need("match.cancel");
      const g = await game(body.game_id), reason = reasonOf();
      const r = await cancelGame(g, "Your match was cancelled by MateIQ staff. Reason: " + reason);
      await log("match.cancel", { game_id: g.id, reason, detail: { white: g.white_name, black: g.black_name, ply: g.ply } });
      return json({ ok: true, game: r });
    }
    if (action === "match.remove_player") {
      need("match.remove_player");
      const g = await game(body.game_id), t = await target(body.user_id), reason = reasonOf();
      if (![g.white_id, g.black_id, g.creator_id].includes(t.id)) throw new Stop("That player isn’t in this match.");
      const r = await cancelGame(g, `The match was cancelled: ${t.username} was removed by MateIQ staff.`);
      await notify(t.id, "kick", "You were removed from your match by MateIQ staff. Reason: " + reason, g.id);
      await log("match.remove_player", { target: t, game_id: g.id, reason });
      return json({ ok: true, game: r });
    }
    if (action === "match.result") {
      need("match.force_result");
      const g = await game(body.game_id), reason = reasonOf();
      if (g.status !== "active") throw new Stop("Only live matches can be decided.");
      const how = String(body.how ?? "");
      let result: string, why: string;
      if (how === "resign_w") { result = "0-1"; why = "resign"; }
      else if (how === "resign_b") { result = "1-0"; why = "resign"; }
      else if (how === "draw") { result = "1/2-1/2"; why = "staff"; }
      else if (how === "white" || how === "black") { result = how === "white" ? "1-0" : "0-1"; why = "staff"; }
      else throw new Stop("Choose an outcome.");
      const { data: r, error } = await db.from("games").update({ status: "finished", result, reason: why, draw_offer: null }).eq("id", g.id).eq("status", "active").select().maybeSingle();
      if (error) throw error;
      if (!r) throw new Stop("That match just ended.");
      for (const p of [g.white_id, g.black_id].filter(Boolean))
        await notify(p, "kick", `MateIQ staff ended your match (${result}). Reason: ${reason}`, g.id);
      await log("match.result", { game_id: g.id, reason, detail: { how, result, white: g.white_name, black: g.black_name } });
      return json({ ok: true, game: r });
    }
    if (action === "match.restart") {
      need("match.restart");
      const g = await game(body.game_id), reason = reasonOf();
      if (!g.white_id || !g.black_id) throw new Stop("This match has no second player yet.");
      if (["active", "waiting"].includes(g.status)) await cancelGame(g, "Your match is being restarted by MateIQ staff. Reason: " + reason);
      const now = new Date().toISOString(), ms = g.time_base ? g.time_base * 1000 : null;
      let ng = null;
      for (let i = 0; i < 6 && !ng; i++) {
        const roll = g.creature_choice && g.creature_choice !== "none"
          ? { creature: g.creature_choice === "random" ? g.creature : g.creature_choice, creature_seed: crypto.getRandomValues(new Uint32Array(1))[0] } : {};
        const { data, error } = await db.from("games").insert({
          code: newCode(), creator_id: g.creator_id, creator_color: g.creator_color, status: "active",
          white_id: g.white_id, black_id: g.black_id, white_name: g.white_name, black_name: g.black_name,
          time_base: g.time_base, time_inc: g.time_inc, white_ms: ms, black_ms: ms, start_fen: g.start_fen, fen: g.start_fen,
          started_at: now, last_move_at: now, creature_choice: g.creature_choice ?? "none", ...roll,
        }).select().single();
        if (!error) ng = data; else if (error.code !== "23505") throw error;
      }
      if (!ng) throw new Stop("Couldn’t create the new match.", 500);
      await db.from("games").update({ rematch_id: ng.id }).eq("id", g.id);
      for (const p of [g.white_id, g.black_id]) await notify(p, "kick", "MateIQ staff restarted your match — the new game is ready.", ng.id);
      await log("match.restart", { game_id: g.id, reason, detail: { new_game: ng.id } });
      return json({ ok: true, game: ng });
    }
    if (action === "match.kick_spectator") {
      need("match.spectators");
      const g = await game(body.game_id, false), t = await target(body.user_id);
      const { error } = await db.from("spectate_bans").upsert({ game_id: g.id, user_id: t.id });
      if (error) throw error;
      await notify(t.id, "kick", "You were removed from watching that match by MateIQ staff.", g.id);
      await log("match.kick_spectator", { target: t, game_id: g.id, reason: reasonOf(false) });
      return json({ ok: true });
    }

    // ======================= chat =======================
    if (action === "chat.delete") {
      need("chat.delete");
      const ids = (Array.isArray(body.ids) ? body.ids : [body.id]).map(Number).filter((x: number) => x > 0).slice(0, 200);
      if (!ids.length) throw new Stop("No messages selected.");
      if (ids.length > 1) need("chat.bulk_delete");
      const { data: ms } = await db.from("chat_messages").select("id,game_id,sender_id,sender_name,body").in("id", ids);
      const ok = [];
      for (const m of ms ?? []) {
        if (m.game_id) continue;                                   // private game chats are not moderated here
        if (m.sender_id && m.sender_id !== uid && (await info(m.sender_id)).rank >= me.rank) continue;
        ok.push(m);
      }
      if (!ok.length) throw new Stop("You can’t delete those messages.", 403);
      await db.from("chat_messages").delete().in("id", ok.map((m) => m.id));
      await log("chat.delete", { target_id: ok.length === 1 ? ok[0].sender_id : null, target_name: ok.length === 1 ? ok[0].sender_name : null,
        reason: reasonOf(false), detail: { count: ok.length, sample: ok.slice(0, 5).map((m) => m.sender_name + ": " + String(m.body).slice(0, 120)) } });
      return json({ ok: true, deleted: ok.map((m) => m.id) });
    }
    if (action === "chat.purge_user") {
      need("chat.bulk_delete");
      const t = await target(body.id), min = Math.min(10080, Math.max(1, Math.floor(Number(body.minutes) || 60)));
      const { data: ms } = await db.from("chat_messages").delete().is("game_id", null).eq("sender_id", t.id)
        .gte("created_at", new Date(Date.now() - min * 60_000).toISOString()).select("id");
      await log("chat.purge_user", { target: t, reason: reasonOf(false), detail: { minutes: min, count: ms?.length ?? 0 } });
      return json({ ok: true, deleted: (ms ?? []).map((m: any) => m.id) });
    }
    if (action === "chat.clear") {
      need("chat.clear");
      const reason = reasonOf();
      const { data: ms } = await db.from("chat_messages").delete().is("game_id", null).select("id");
      await log("chat.clear", { reason, detail: { count: ms?.length ?? 0 } });
      return json({ ok: true, deleted: (ms ?? []).length });
    }
    if (action === "chat.lock") {
      need("chat.lock");
      const min = Math.floor(Number(body.minutes) || 0), reason = min ? reasonOf() : reasonOf(false);
      if (min < 0 || min > (can("chat.settings") ? 43200 : 1440)) throw new Stop(can("chat.settings") ? "Up to 30 days." : "Helpers can lock the chat for up to 24 hours.");
      const c = await setting("chat");
      await putSetting("chat", { ...c, locked_until: min ? new Date(Date.now() + min * 60_000).toISOString() : null, lock_reason: min ? clip(reason, 120) : "" });
      await log(min ? "chat.lock" : "chat.unlock", { reason, detail: { minutes: min } });
      return json({ ok: true });
    }
    if (action === "chat.settings") {
      need("chat.settings");
      const c = await setting("chat"), n = (v: unknown, lo: number, hi: number, d: number) => (v == null ? d : Math.min(hi, Math.max(lo, Math.floor(Number(v) || 0))));
      const nc = { ...c, enabled: body.enabled == null ? c.enabled !== false : !!body.enabled, cooldown_s: n(body.cooldown_s, 0, 600, c.cooldown_s ?? 0),
        per10s: n(body.per10s, 1, 20, c.per10s ?? 5), max_len: n(body.max_len, 20, 300, c.max_len ?? 300) };
      await putSetting("chat", nc);
      await log("chat.settings", { reason: reasonOf(false), detail: nc });
      return json({ ok: true, chat: nc });
    }
    if (action === "chat.filter") {
      need("chat.settings");
      const norm = (w: unknown) => clip(w, 40).toLowerCase();
      const add = (Array.isArray(body.add) ? body.add : []).map(norm).filter((w: string) => /^[a-z0-9][a-z0-9 _'-]{1,39}$/.test(w)).slice(0, 100);
      const rem = (Array.isArray(body.remove) ? body.remove : []).map(norm).slice(0, 100);
      if (add.length) { const { error } = await db.from("chat_filter").upsert(add.map((word: string) => ({ word }))); if (error) throw error; }
      if (rem.length) await db.from("chat_filter").delete().in("word", rem);
      await log("chat.filter", { detail: { added: add.length, removed: rem.length } });   // the words themselves are not logged
      const { data } = await db.from("chat_filter").select("word").order("word");
      return json({ ok: true, words: (data ?? []).map((x: any) => x.word) });
    }
    if (action === "announce") {
      need("chat.announce");
      const text = clip(body.text, 280), level = ["info", "warning", "danger"].includes(body.level) ? body.level : "info";
      if (!body.clear && text.length < 3) throw new Stop("Write the announcement first.");
      if (body.clear) { await putSetting("announcement", { text: "", level: "info", id: Date.now() }); await log("announce.clear"); return json({ ok: true }); }
      if (body.banner !== false) await putSetting("announcement", { text, level, id: Date.now() });
      if (body.chat) { const { error } = await db.from("chat_messages").insert({ sender_name: "MateIQ", sender_kind: "system", sender_role: "owner", body: "📢 " + text }); if (error) throw error; }
      await log("announce", { detail: { text, level, banner: body.banner !== false, chat: !!body.chat } });
      return json({ ok: true });
    }

    // ======================= reports =======================
    if (action === "report.update") {
      const id = Number(body.id), st = String(body.status ?? "");
      if (!["open", "escalated", "closed"].includes(st)) throw new Stop("Unknown status.");
      need(st === "closed" ? "reports.handle" : "reports.view");
      const resolution = clip(body.resolution, 500) || null;
      if (st === "closed" && !resolution) throw new Stop("Say how the report was resolved.");
      const { data: r, error } = await db.from("reports").update({ status: st, resolution, handled_by: uid, updated_at: new Date().toISOString() }).eq("id", id).select().maybeSingle();
      if (error) throw error;
      if (!r) throw new Stop("Report not found.", 404);
      await log("report." + st, { target_id: r.target_id, target_name: r.target_name, game_id: r.game_id, reason: resolution, detail: { report: id } });
      return json({ ok: true, report: r });
    }

    // ======================= platform =======================
    if (action === "settings.set") {
      need("settings.manage");
      const k = String(body.key ?? ""), v = body.value ?? {}, old = await setting(k);
      let nv: Record<string, unknown>;
      if (k === "maintenance") nv = { on: !!v.on, msg: clip(v.msg, 300) || "MateIQ is being updated. Please come back in a few minutes." };
      else if (k === "features") nv = { online: v.online !== false, creatures: v.creatures !== false, chess960: v.chess960 !== false, four_player: !!v.four_player };
      else if (k === "featured") nv = { mode: clip(v.mode, 40), text: clip(v.text, 160) };
      else if (k === "defaults") nv = { tc: ["0,0", "60,0", "180,2", "300,0", "600,0", "900,10", "1800,0"].includes(v.tc) ? v.tc : "600,0" };
      else if (k === "rating") {
        const n = (x: unknown, lo: number, hi: number, d: number) => Math.min(hi, Math.max(lo, Math.round(Number(x) || d)));
        nv = { k_new: n(v.k_new, 1, 100, 40), k: n(v.k, 1, 100, 20), new_games: n(v.new_games, 0, 100, 10) };
      } else throw new Stop("Unknown setting.");
      await putSetting(k, nv);
      await log("settings." + k, { reason: reasonOf(false), detail: { from: old, to: nv } });
      return json({ ok: true, value: nv });
    }

    // ======================= staff =======================
    if (action === "staff.set_role") {
      need("staff.manage");
      const t = await target(body.id), reason = reasonOf(), role = body.role ? String(body.role) : null;
      if (t.kind === "guest" && role) throw new Stop("Guests can’t become staff — they need an account first.");
      if (role) {
        const { data: r } = await db.from("staff_roles").select("*").eq("name", role).maybeSingle();
        if (!r) throw new Stop("Unknown role.");
        if (r.rank >= me.rank) throw new Stop("You can only give roles below your own rank.", 403);
        if (!me.owner && (r.perms ?? []).some((p: string) => p === "*" || !can(p))) throw new Stop("That role has permissions you don’t have.", 403);
      }
      const { error } = await db.from("profiles").update({ role }).eq("id", t.id);
      if (error) throw error;
      if (!role) await db.from("staff_overrides").delete().eq("user_id", t.id);
      await notify(t.id, "notice", role ? `You are now MateIQ ${role}. Reload the page to see your new tools.` : "Your MateIQ staff role was removed.");
      await log("staff.set_role", { target: t, reason, detail: { from: t.role, to: role } });
      return json({ ok: true });
    }
    if (action === "staff.set_perms") {
      need("staff.manage");
      const t = await target(body.id), reason = reasonOf(false);
      if (!t.role) throw new Stop("Give them a role first.");
      const clean = (a: unknown) => [...new Set((Array.isArray(a) ? a : []).map(String).filter((p) => p in PERMS))];
      const add = clean(body.add), remove = clean(body.remove).filter((p) => !add.includes(p));
      const bad = [...add, ...remove].filter((p) => !can(p));
      if (bad.length) throw new Stop("You can’t hand out or take away permissions you don’t have: " + bad.join(", "), 403);
      const { error } = await db.from("staff_overrides").upsert({ user_id: t.id, perm_add: add, perm_remove: remove, updated_at: new Date().toISOString() });
      if (error) throw error;
      await log("staff.set_perms", { target: t, reason, detail: { add, remove } });
      return json({ ok: true, staff: await info(t.id) });
    }
    if (action === "staff.suspend") {
      need("staff.manage");
      const t = await target(body.id), reason = reasonOf(), on = !!body.suspended;
      if (!t.role) throw new Stop("They aren’t staff.");
      const { error } = await db.from("staff_overrides").upsert({ user_id: t.id, suspended: on, updated_at: new Date().toISOString() });
      if (error) throw error;
      await notify(t.id, "notice", on ? "Your MateIQ staff powers have been suspended. Reason: " + reason : "Your MateIQ staff powers are back.");
      await log(on ? "staff.suspend" : "staff.unsuspend", { target: t, reason });
      return json({ ok: true });
    }
    if (action === "roles.save") {
      need("staff.manage");
      const name = clip(body.name, 24).toLowerCase(), label = clip(body.label, 24) || name, rank = Math.round(Number(body.rank));
      if (!/^[a-z][a-z0-9_]{1,23}$/.test(name)) throw new Stop("Role ids use 2–24 lowercase letters, numbers or underscores.");
      if (!(rank >= 1 && rank < me.rank)) throw new Stop("The rank must be below your own (" + me.rank + ").");
      const perms = [...new Set((Array.isArray(body.perms) ? body.perms : []).map(String).filter((p: string) => p in PERMS))];
      const bad = perms.filter((p) => !can(p));
      if (bad.length) throw new Stop("You can’t put permissions you don’t have into a role: " + bad.join(", "), 403);
      const color = /^#[0-9a-fA-F]{6}$/.test(String(body.color)) ? body.color : "#2f7fd6";
      const { data: old } = await db.from("staff_roles").select("*").eq("name", name).maybeSingle();
      if (old && (old.name === "owner" || old.rank >= me.rank)) throw new Stop("You can’t edit that role.", 403);
      const { error } = await db.from("staff_roles").upsert({ name, label, rank, perms, color, builtin: old?.builtin ?? false });
      if (error) throw error;
      await log(old ? "roles.edit" : "roles.create", { reason: reasonOf(false), detail: { name, label, rank, perms, from: old ? old.perms : null } });
      return json({ ok: true });
    }
    if (action === "roles.delete") {
      need("staff.manage");
      const { data: r } = await db.from("staff_roles").select("*").eq("name", String(body.name ?? "")).maybeSingle();
      if (!r) throw new Stop("Unknown role.");
      if (r.builtin || r.rank >= me.rank) throw new Stop("Built-in roles and roles at or above your rank can’t be deleted.", 403);
      const { error } = await db.from("staff_roles").delete().eq("name", r.name);
      if (error) throw error;
      await log("roles.delete", { reason: reasonOf(false), detail: { name: r.name } });
      return json({ ok: true });
    }

    return fail("Unknown action.");
  } catch (e) {
    if (e instanceof Stop) { if (e.status === 403) await log(action, { outcome: "refused: " + e.msg }).catch(() => {}); return fail(e.msg, e.status); }
    console.error(action, e);
    return fail("Something went wrong: " + (e?.message ?? "unknown error"), 500);
  }
});
