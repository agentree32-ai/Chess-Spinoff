// MateIQ · Edge Function "game-action" — the only way an online game changes.
//   POST { action, ... } with the player's session (Authorization: Bearer <access token>)
//   actions: create, join, sync, move, resign, abort, offer_draw, accept_draw, decline_draw,
//            claim_timeout, claim_abandon, rematch, decline_rematch
//   → { ok: true, game, server_now }  |  { error, code?, game? }
// Every move is replayed and checked with chess.js on the server: legality, turn,
// expected ply (no duplicates / no simultaneous moves) and the clock, which is
// measured with the database's own time. Writes are compare-and-set.
//
// Deploy with "Verify JWT" switched OFF: this function checks the session itself
// (works with both legacy and new Supabase API keys).
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { Chess } from "npm:chess.js@1.4.0";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const fail = (error: string, status = 400, extra: Record<string, unknown> = {}) => json({ error, ...extra }, status);

const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const BASES = [60, 120, 180, 300, 600, 900, 1800, 3600];
const ABANDON_MS = 5 * 60_000;
const INVITE_TTL_MS = 24 * 3600_000;

type Game = Record<string, any>;
const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map((x) => ABC[x % 32]).join("");
const opp = (c: string) => (c === "w" ? "b" : "w");
const winFor = (c: string) => (c === "w" ? "1-0" : "0-1");

// Same rule as the app's FIDE timeout check: can this side still deliver mate at all?
function canMate(fen: string, c: "w" | "b"): boolean {
  const s: any = { w: { p: 0, n: 0, b: 0, r: 0, q: 0, bl: 0, bd: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0, bl: 0, bd: 0 } };
  new Chess(fen).board().forEach((row, r) => row.forEach((x, f) => {
    if (!x || x.type === "k") return;
    s[x.color][x.type]++;
    if (x.type === "b") s[x.color][(r + f) % 2 ? "bd" : "bl"]++;
  }));
  const me = s[c], op = s[opp(c)];
  if (me.p || me.r || me.q) return true;
  if (!me.n && !me.b) return false;
  if (me.n && me.b) return true;
  if (me.b) { if (me.bl && me.bd) return true; const oth = me.bl ? "bd" : "bl"; return op.p > 0 || op.n > 0 || op[oth] > 0; }
  if (me.n >= 2) return true;
  return op.p + op.n + op.b + op.r > 0;
}
const timeoutResult = (fen: string, flagged: "w" | "b") => (canMate(fen, opp(flagged) as "w" | "b") ? winFor(opp(flagged)) : "1/2-1/2");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("Method not allowed", 405);

  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return fail("The server is not configured", 500);
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s*/i, "").trim();
  if (!token) return fail("Please log in (or continue as a guest) to play online.", 401, { code: "auth" });
  const { data: who, error: whoErr } = await db.auth.getUser(token);
  if (whoErr || !who?.user) return fail("Please log in (or continue as a guest) to play online.", 401, { code: "auth" });
  const uid = who.user.id;

  let body: Record<string, any>;
  try { body = await req.json(); } catch { return fail("Invalid request"); }

  // ---------- helpers ----------
  const state = async (id: string): Promise<Game | null> => {
    if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return null;
    const { data, error } = await db.rpc("mp_state", { p_game: id });
    if (error) throw error;
    return data as Game | null;
  };
  const ok = (g: Game) => json({ ok: true, game: g, server_now: g.server_now ?? g.updated_at });
  // Compare-and-set update: applies only if every `where` column still has the given value.
  const cas = async (id: string, where: Record<string, unknown>, patch: Record<string, unknown>): Promise<Game | null> => {
    let q = db.from("games").update(patch).eq("id", id);
    for (const [k, v] of Object.entries(where)) q = v === null ? q.is(k, null) : q.eq(k, v as any);
    const { data, error } = await q.select().maybeSingle();
    if (error) throw error;
    return data as Game | null;
  };
  const colorOf = (g: Game) => (g.white_id === uid ? "w" : g.black_id === uid ? "b" : null);
  const names = async (ids: string[]) => {
    const { data } = await db.from("profiles").select("id,username").in("id", ids);
    return Object.fromEntries((data ?? []).map((p: any) => [p.id, p.username]));
  };
  const replay = (g: Game) => {
    const ch = new Chess(g.start_fen);
    for (const u of g.moves ?? []) ch.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
    return ch;
  };
  const stale = async (id: string, msg = "The game changed — syncing.") => fail(msg, 409, { code: "stale", game: await state(id) });

  const action = String(body.action ?? "");
  try {
    if (action === "create") {
      const color = ["w", "b", "r"].includes(body.color) ? body.color : "r";
      const base = body.base == null || body.base === 0 ? null : Number(body.base);
      if (base !== null && !BASES.includes(base)) return fail("Unsupported time control");
      const inc = base === null ? 0 : Math.max(0, Math.min(60, Math.floor(Number(body.inc) || 0)));
      // one open invitation per player: cancel older ones
      await db.from("games").update({ status: "aborted", reason: "cancelled" }).eq("creator_id", uid).eq("status", "waiting");
      for (let i = 0; i < 6; i++) {
        const { data, error } = await db.from("games")
          .insert({ code: newCode(), creator_id: uid, creator_color: color, time_base: base, time_inc: inc })
          .select().single();
        if (!error) return ok(data);
        if (error.code !== "23505") throw error;
      }
      return fail("Could not create a game code. Please try again.", 500);
    }

    if (action === "join") {
      const code = String(body.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!/^[A-Z2-9]{6}$/.test(code)) return fail("Game codes have 6 letters and numbers, like K7QF2M.");
      const { data: g, error } = await db.from("games").select("*").eq("code", code).maybeSingle();
      if (error) throw error;
      if (!g) return fail("No game found with that code. Check it and try again.", 404, { code: "not_found" });
      if (g.creator_id === uid || g.white_id === uid || g.black_id === uid) return ok((await state(g.id))!); // rejoin
      if (g.status === "active") return fail("This game already has two players.", 409, { code: "full" });
      if (g.status !== "waiting") return fail("This game has ended or was cancelled.", 410, { code: "ended" });
      if (Date.parse(g.created_at) < Date.now() - INVITE_TTL_MS) return fail("This invitation has expired. Ask for a new one.", 410, { code: "expired" });
      const cc = g.creator_color === "r" ? (crypto.getRandomValues(new Uint8Array(1))[0] < 128 ? "w" : "b") : g.creator_color;
      const white = cc === "w" ? g.creator_id : uid, black = cc === "w" ? uid : g.creator_id;
      const n = await names([white, black]);
      const now = (await state(g.id))!.server_now;
      const ms = g.time_base ? g.time_base * 1000 : null;
      const r = await cas(g.id, { status: "waiting" }, {
        status: "active", white_id: white, black_id: black, white_name: n[white] ?? "White", black_name: n[black] ?? "Black",
        started_at: now, last_move_at: now, white_ms: ms, black_ms: ms,
      });
      if (!r) return fail("Someone else joined this game first.", 409, { code: "full" });
      return ok(r);
    }

    // ---------- everything below acts on one existing game ----------
    const g = await state(body.game_id);
    if (!g) return fail("Game not found.", 404, { code: "not_found" });
    const me = colorOf(g);
    // The creator of a waiting game isn't White or Black yet, but may still view (sync) or cancel (abort) it.
    if (!me && !((action === "abort" || action === "sync") && g.creator_id === uid)) return fail("You are not playing in this game.", 403);
    const nowMs = Date.parse(g.server_now);

    if (action === "sync") return ok(g);   // reconnect: current state + server clock

    if (action === "move") {
      const uci = String(body.uci ?? "").toLowerCase();
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return fail("Invalid move.");
      if (g.status !== "active") return fail("This game is over.", 409, { code: "over", game: g });
      if (Number(body.ply) !== g.ply) return stale(g.id, "The position changed — syncing.");
      const ch = replay(g);
      if (ch.turn() !== me) return fail("It's not your turn.", 409, { code: "turn", game: g });

      let wms = g.white_ms, bms = g.black_ms;
      if (g.time_base && g.ply >= 2) {           // clocks start after both players' first move
        const el = nowMs - Date.parse(g.last_move_at);
        if (me === "w") wms -= el; else bms -= el;
        if ((me === "w" ? wms : bms) <= 0) {
          const r = await cas(g.id, { status: "active", ply: g.ply }, {
            status: "finished", result: timeoutResult(g.fen, me), reason: "timeout",
            white_ms: Math.max(0, wms), black_ms: Math.max(0, bms),
          });
          return fail("Your time ran out.", 409, { code: "over", game: r ?? (await state(g.id)) });
        }
      }

      let mv: any = null;
      try { mv = ch.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined }); } catch { mv = null; }
      if (!mv) return fail("That move isn't legal.", 400, { code: "illegal", game: g });
      if (g.time_base) { if (me === "w") wms += g.time_inc * 1000; else bms += g.time_inc * 1000; }

      let status = "active", result: string | null = null, reason: string | null = null;
      if (ch.isCheckmate()) { status = "finished"; result = winFor(me!); reason = "checkmate"; }
      else if (ch.isStalemate()) { status = "finished"; result = "1/2-1/2"; reason = "stalemate"; }
      else if (ch.isInsufficientMaterial()) { status = "finished"; result = "1/2-1/2"; reason = "insufficient"; }
      else if (ch.isThreefoldRepetition()) { status = "finished"; result = "1/2-1/2"; reason = "repetition"; }
      else if (ch.isDraw()) { status = "finished"; result = "1/2-1/2"; reason = "fifty"; }

      const { data, error } = await db.rpc("mp_commit_move", {
        p_game: g.id, p_ply: g.ply, p_uci: mv.from + mv.to + (mv.promotion ?? ""), p_san: mv.san, p_fen: ch.fen(),
        p_by: uid, p_color: me, p_white_ms: wms, p_black_ms: bms, p_at: g.server_now,
        p_status: status, p_result: result, p_reason: reason,
      });
      if (error) throw error;
      if (!data) return stale(g.id);
      return ok(data);
    }

    if (action === "resign") {
      if (g.status !== "active") return fail("This game is over.", 409, { code: "over", game: g });
      const r = await cas(g.id, { status: "active" }, { status: "finished", result: winFor(opp(me!)), reason: "resign", draw_offer: null });
      return r ? ok(r) : stale(g.id);
    }

    if (action === "abort") {
      if (g.status === "waiting" && g.creator_id === uid) {
        const r = await cas(g.id, { status: "waiting" }, { status: "aborted", reason: "cancelled" });
        return r ? ok(r) : stale(g.id);
      }
      if (g.status !== "active" || !me) return fail("This game can't be aborted.", 409, { game: g });
      if (g.ply >= 2) return fail("Too late to abort — both players have moved. You can resign instead.", 409, { game: g });
      const r = await cas(g.id, { status: "active", ply: g.ply }, { status: "aborted", reason: "aborted", draw_offer: null });
      return r ? ok(r) : stale(g.id);
    }

    if (action === "offer_draw" || action === "accept_draw" || action === "decline_draw") {
      if (g.status !== "active") return fail("This game is over.", 409, { code: "over", game: g });
      const o = opp(me!);
      if (action === "accept_draw" || (action === "offer_draw" && g.draw_offer === o)) {
        const r = await cas(g.id, { status: "active", draw_offer: o }, { status: "finished", result: "1/2-1/2", reason: "agreement", draw_offer: null });
        return r ? ok(r) : stale(g.id, "The draw offer is no longer open.");
      }
      if (action === "decline_draw") {
        const r = await cas(g.id, { status: "active", draw_offer: o }, { draw_offer: null });
        return r ? ok(r) : stale(g.id);
      }
      if (g.ply < 2) return fail("You can offer a draw after the first moves.", 409, { game: g });
      if (g.draw_offer === me) return ok(g);
      const r = await cas(g.id, { status: "active", draw_offer: null }, { draw_offer: me });
      return r ? ok(r) : stale(g.id);
    }

    if (action === "claim_timeout") {
      if (g.status !== "active") return ok(g);
      if (!g.time_base || g.ply < 2) return fail("There is no running clock to claim on.", 409, { game: g });
      const side = g.fen.split(" ")[1] as "w" | "b";
      const left = (side === "w" ? g.white_ms : g.black_ms) - (nowMs - Date.parse(g.last_move_at));
      if (left > 0) return fail("The clock hasn't run out yet.", 409, { code: "early", game: g, left_ms: left });
      const r = await cas(g.id, { status: "active", ply: g.ply }, {
        status: "finished", result: timeoutResult(g.fen, side), reason: "timeout", [side === "w" ? "white_ms" : "black_ms"]: 0,
      });
      return r ? ok(r) : stale(g.id);
    }

    if (action === "claim_abandon") {
      if (g.status !== "active") return ok(g);
      const side = g.fen.split(" ")[1];
      if (side === me) return fail("It's your turn — make a move.", 409, { game: g });
      if (g.time_base) return fail("In timed games the clock decides — wait for it to run out.", 409, { game: g });
      const idle = nowMs - Date.parse(g.last_move_at);
      if (idle < ABANDON_MS) return fail("Your opponent still has time to come back.", 409, { code: "early", game: g, left_ms: ABANDON_MS - idle });
      const patch = g.ply < 2 ? { status: "aborted", reason: "aborted" } : { status: "finished", result: winFor(me!), reason: "abandoned" };
      const r = await cas(g.id, { status: "active", ply: g.ply }, { ...patch, draw_offer: null });
      return r ? ok(r) : stale(g.id);
    }

    if (action === "rematch" || action === "decline_rematch") {
      if (g.status !== "finished" && g.status !== "aborted") return fail("Finish this game first.", 409, { game: g });
      if (!g.white_id || !g.black_id) return fail("Your opponent is no longer available.", 409, { game: g });
      const o = opp(me!);
      if (action === "decline_rematch") {
        const r = await cas(g.id, { rematch_offer: o, rematch_id: null }, { rematch_offer: null });
        return r ? ok(r) : ok(g);
      }
      if (g.rematch_id) return ok((await state(g.rematch_id)) ?? g);
      if (g.rematch_offer === o) {
        const ms = g.time_base ? g.time_base * 1000 : null;
        let ng: Game | null = null;
        for (let i = 0; i < 6 && !ng; i++) {
          const { data, error } = await db.from("games").insert({
            code: newCode(), creator_id: uid, creator_color: me === "w" ? "b" : "w", status: "active",
            white_id: g.black_id, black_id: g.white_id, white_name: g.black_name, black_name: g.white_name,
            time_base: g.time_base, time_inc: g.time_inc, white_ms: ms, black_ms: ms,
            started_at: g.server_now, last_move_at: g.server_now, rematch_of: g.id,
          }).select().single();
          if (!error) ng = data; else if (error.code !== "23505") throw error;
        }
        if (!ng) return fail("Could not start the rematch. Please try again.", 500);
        const r = await cas(g.id, { rematch_id: null, rematch_offer: o }, { rematch_id: ng.id, rematch_offer: null });
        if (!r) { await db.from("games").delete().eq("id", ng.id); return stale(g.id); } // someone else won the race
        return ok(ng);
      }
      if (g.rematch_offer === me) return ok(g);
      const r = await cas(g.id, { rematch_offer: null, rematch_id: null }, { rematch_offer: me });
      return r ? ok(r) : stale(g.id);
    }

    return fail("Unknown action.");
  } catch (e) {
    console.error(action, e);
    return fail("Something went wrong on the server. Please try again.", 500);
  }
});
