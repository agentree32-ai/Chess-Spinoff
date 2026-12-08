// MateIQ · Edge Function "game-action" — the only way an online game changes.
//   POST { action, ... } with the player's session (Authorization: Bearer <access token>)
//   actions: create, peek, join, sync, move, resign, abort, offer_draw, accept_draw, decline_draw,
//            claim_timeout, claim_abandon, rematch, decline_rematch
//   → { ok: true, game, server_now }  |  { error, code?, game? }
// Every move is replayed and checked with chess.js on the server: legality, turn,
// expected ply (no duplicates / no simultaneous moves) and the clock, which is
// measured with the database's own time. Writes are compare-and-set.
//
// Horror creatures: their rules are a copy of the website's src/05d_crcore.js (see the CREATURE CORE block
// below, kept in sync by tools/sync-core.mjs), so the server enforces exactly what players see.
//
// Deploy with "Verify JWT" switched OFF: this function checks the session itself
// (works with both legacy and new Supabase API keys).
// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { Chess as Chess1 } from "npm:chess.js@1.4.0";

// chess.js 1.x behind the method names of the website's chess.js 0.10, so the shared creature rules run unchanged.
class Chess {
  c: any;
  constructor(fen?: string) { this.c = new Chess1(); if (fen) this.c.load(fen); }
  load(f: string) { try { this.c.load(f); return true; } catch { return false; } }
  fen() { return this.c.fen(); }
  turn() { return this.c.turn(); }
  get(s: string) { return this.c.get(s) || null; }
  put(p: any, s: string) { return this.c.put(p, s); }
  remove(s: string) { return this.c.remove(s); }
  board() { return this.c.board(); }
  in_check() { return this.c.inCheck(); }
  in_checkmate() { return this.c.isCheckmate(); }
  moves(o?: any) { return this.c.moves(o); }
  move(m: any) { try { return this.c.move(m); } catch { return null; } }
}
const FL = "abcdefgh", sqn = (f: number, r: number) => FL[f] + (8 - r);
// ==== BEGIN CREATURE CORE (copied from src/05d_crcore.js by tools/sync-core.mjs — edit it there) ====
/* ===================== HORROR CREATURES =====================
   At most ONE creature per game (or none). Everything a creature does is a pure function of
   (creature, seed, game history), so a position always has exactly one creature state: the same
   for both players, the bot and the server.
   Rules shared by every creature:
   - Effects that restrict moves are switched off while the side to move is in check, and are
     ignored if they would leave no legal move at all. Checkmate and stalemate therefore stay
     exactly as in normal chess, and no creature can decide a game by itself.
   - Visual effects never change the real position, the move list or the legal moves. */

function crHash(seed,a,b){let h=(seed>>>0)^Math.imul((a|0)+0x632be5ab,0x9E3779B1)^Math.imul((b|0)+0x165667b1,0x85EBCA6B);
 h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);h^=h>>>16;return h>>>0}
const CR_SQ=[];for(let r=8;r>=1;r--)for(let f=0;f<8;f++)CR_SQ.push(FL[f]+r);
const crOpp=c=>c=="w"?"b":"w";
const CR_PN={p:"pawn",n:"knight",b:"bishop",r:"rook",q:"queen",k:"king"};
const crSide=c=>c=="w"?"White":"Black";
function crPieces(ch,c){const out=[];ch.board().forEach((row,r)=>row.forEach((x,f)=>{if(x&&(!c||x.color==c))out.push({sq:FL[f]+(8-r),type:x.type,color:x.color})}));return out}
// squares strictly between a and b on a straight or diagonal line ([] for knight jumps)
function crBetween(a,b){const fa=FL.indexOf(a[0]),ra=+a[1],fb=FL.indexOf(b[0]),rb=+b[1],df=Math.sign(fb-fa),dr=Math.sign(rb-ra);
 if(a==b||!(fa==fb||ra==rb||Math.abs(fb-fa)==Math.abs(rb-ra)))return[];const out=[];let f=fa+df,r=ra+dr;while(f!=fb||r!=rb){out.push(FL[f]+r);f+=df;r+=dr}return out}
function crPick(seed,a,list,n){const out=[];for(let i=0;out.length<n&&i<40&&list.length;i++){const s=list[crHash(seed,a,i)%list.length];if(!out.includes(s))out.push(s)}return out}

/* A context describes one moment of a game: ply = half-moves played so far. */
function crCtx(cre,ply,ch,H,getF,getRaw){let F=null,raw=null;
 return{id:cre.id,seed:cre.seed,ply,ch,H,F:i=>{F=F||getF();return F[i]},raw:()=>{raw=raw||getRaw();return raw}}}
const crAt=(x,i)=>new Chess(x.F(i));

const CRE={
 boiled:{n:"The Boiled One",ic:"📺",col:"#c0392b",tag:"Analog-horror interference that hides parts of the board.",
  rules:["Every 6 half-moves a broadcast interference covers 3 squares with static for 2 turns — one turn for each player.","Covered squares hide what stands on them. The pieces are still there and every move works normally. Kings are never covered and check is always shown.","Every 12 half-moves the signal drops out completely for a moment, so stay alert.","It never moves a piece or changes which moves are legal."],
  fx(x){const o={},p=x.ply;
   if(p>=6&&p%6<2){const e=p-p%6,st=crAt(x,e),ks=crPieces(st).filter(q=>q.type=="k").map(q=>q.sq),kn=crPieces(x.ch).filter(q=>q.type=="k").map(q=>q.sq);
    o.obscure=crPick(x.seed,e,CR_SQ.filter(s=>!ks.includes(s)),3).filter(s=>!kn.includes(s));
    o.status="📡 Interference: squares are covered by static "+(p%6==0?"for 2 turns":"for this turn");if(p%6==0)o.say="📺 The Boiled One’s broadcast covers part of the board"}
   else{const n=p<6?6-p:6-p%6;o.status="Next interference in "+n+" half-move"+(n==1?"":"s")}
   if(p>0&&p%12==0)o.event="blackout";return o}},
 swapper:{n:"The Swapper",ic:"🔀",col:"#8e44ad",tag:"Lets each player trade the places of two of their own pieces.",
  rules:["Each player gets 2 swaps. Instead of a normal move, you may swap the places of two of your own pieces.","Swaps are allowed from move 4 on, and at least 4 of your own moves must pass between two of your swaps.","Kings can’t be swapped, two pieces of the same type can’t be swapped, and a pawn can’t be put on the first or last rank.","You can’t swap while in check, and the swap must not leave your king in check. A swap may give check, or even checkmate.","A swapped rook loses its castling right. Bots never swap: in bot games the swaps are yours alone."],
  fx(x){return{}}},
 watcher:{n:"The Watcher",ic:"👁",col:"#d35400",tag:"Freezes one of your pieces with its stare.",
  rules:["Every 5 half-moves the Watcher opens its eye on the player to move and stares at one of their pieces (never the king). That piece can’t move this turn.","Because 5 is odd, the stare alternates between the players.","One half-move earlier a closed eye warns whose turn is next.","If you’re in check, or the watched piece holds all your legal moves, the Watcher blinks and nothing is frozen.","Which piece it picks comes from the game’s seed. It’s the same for both players and can’t be changed."],
  fx(x){const o={},p=x.ply,tm=x.ch.turn();
   if(p>=5&&p%5==0){if(x.ch.in_check()){o.status="👁 The Watcher blinks: you’re in check";return o}
    const raw=x.raw(),cand=[...new Set(raw.filter(m=>m.piece!="k").map(m=>m.from))].sort((a,b)=>CR_SQ.indexOf(a)-CR_SQ.indexOf(b));
    if(cand.length){const fr=cand[crHash(x.seed,p,1)%cand.length];
     if(raw.some(m=>m.from!=fr)){o.frozen=fr;o.block=m=>m.from!=fr;const t=x.ch.get(fr);
      o.status="👁 "+crSide(tm)+"’s "+CR_PN[t.type]+" on "+fr+" is frozen this turn";o.say="👁 The Watcher stares at "+crSide(tm)+"’s "+CR_PN[t.type]+" on "+fr}
     else o.status="👁 The Watcher blinks: that piece holds every legal move"}}
   else{const n=p<5?5-p:5-p%5;o.status="Next stare in "+n+" half-move"+(n==1?"":"s")+" · on "+crSide(n%2?crOpp(tm):tm)+"’s pieces";if(n==1)o.warn=1}
   return o}},
 mimic:{n:"The Mimic",ic:"🎭",col:"#16a085",tag:"Disguises pieces as other pieces. Remember what is what.",
  rules:["Every 8 half-moves the Mimic disguises 2 pieces of each player for 4 half-moves: they look like a different piece.","Disguised pieces shimmer, so you always know which ones are fake, but not what they really are.","Only the look changes. Every piece still moves, captures and gives check as what it really is, and selecting your own piece shows its real moves.","Each player has 3 reveals per game: press Reveal to see the true pieces for a few seconds."],
  fx(x){const o={},p=x.ply;
   if(p>=4&&(p-4)%8<4){const e=p-(p-4)%8,st=crAt(x,e);let tr=[];
    ["w","b"].forEach((c,ci)=>{const ps=crPieces(st,c).filter(q=>q.type!="k");crPick(x.seed,e*2+ci,ps.map(q=>q.sq),2).forEach((sq,i)=>{const q=ps.find(z=>z.sq==sq);
     const opts=["n","b","r","q","p"].filter(t=>t!=q.type&&!(t=="p"&&/[18]/.test(sq)));tr.push({sq,fake:opts[crHash(x.seed,e,10+ci*2+i)%opts.length]})})});
    for(let i=e;i<p;i++){const r=x.H[i];if(!r)break;tr=crTrack(tr,r)}
    o.disguise={};tr.forEach(t=>{const pc=x.ch.get(t.sq);if(pc&&pc.type!="k"&&!(t.fake=="p"&&/[18]/.test(t.sq)))o.disguise[t.sq]=t.fake});
    const left=4-(p-4)%8;o.status="🎭 "+Object.keys(o.disguise).length+" pieces are disguised for "+left+" more half-move"+(left==1?"":"s");if(p==e)o.say="🎭 The Mimic has disguised some pieces"}
   else{const n=p<4?4-p:8-(p-4)%8;o.status="Next disguise in "+n+" half-move"+(n==1?"":"s")}
   return o}},
 shadow:{n:"The Shadow",ic:"🌑",col:"#34495e",tag:"Darkness that hides enemy pieces and protects everything inside it.",
  rules:["Every 8 half-moves a shadow covers two files from rank 3 to rank 6 for 4 half-moves. One half-move earlier its outline appears.","Inside the shadow you can’t see your opponent’s pieces. Your own stay visible.","Nothing standing in the shadow can be captured.","If you’re in check, the shadow can’t protect anything, so you can always get out of check.","Legal-move dots still show where your pieces can really go, so a careful player can probe the dark."],
  fx(x){const o={},p=x.ply,zone=e=>{const f=1+crHash(x.seed,e,3)%5,z=[];for(let r=3;r<=6;r++){z.push(FL[f]+r);z.push(FL[f+1]+r)}return z};
   if(p>=2&&(p-2)%8<4){const e=p-(p-2)%8,z=zone(e);o.shadow=z;o.hideEnemy=1;
    o.block=m=>!(m.captured&&(z.includes(m.to)||(m.flags.indexOf("e")>=0&&z.includes(m.to[0]+m.from[1]))));
    const left=4-(p-2)%8;o.status="🌑 Shadow over "+z[0][0]+"–"+z[1][0]+" files: hidden enemies, no captures inside ("+left+" more half-move"+(left==1?"":"s")+")";if(p==e)o.say="🌑 The Shadow falls over the "+z[0][0]+" and "+z[1][0]+" files"}
   else{const n=p<2?2-p:8-(p-2)%8;if(n==1){o.gather=zone(p+1)}o.status="Next shadow in "+n+" half-move"+(n==1?"":"s")}
   return o}},
 glitch:{n:"The Glitch",ic:"👾",col:"#27ae60",tag:"A digital entity that corrupts squares and the board’s display.",
  rules:["Every 6 half-moves the Glitch corrupts 2 empty squares between ranks 3 and 6 for 3 half-moves.","No piece may move onto a corrupted square or slide through it. Knights can still jump over it.","If you’re in check, the corruption is switched off so you can always defend.","The board flickers and animations stutter. That’s only on screen: the real position and moves are never touched."],
  fx(x){const o={},p=x.ply;
   if(p>=3&&(p-3)%6<3){const e=p-(p-3)%6,st=crAt(x,e),fw=crPick(x.seed,e,CR_SQ.filter(s=>+s[1]>=3&&+s[1]<=6&&!st.get(s)),2);o.firewall=fw;o.glitch=1;
    o.block=m=>!(fw.includes(m.to)||crBetween(m.from,m.to).some(s=>fw.includes(s)));
    const left=3-(p-3)%6;o.status="👾 Corrupted: "+fw.join(" and ")+" ("+left+" more half-move"+(left==1?"":"s")+")";if(p==e){o.say="👾 The Glitch corrupted "+fw.join(" and ");o.event="glitch"}}
   else{const n=p<3?3-p:6-(p-3)%6;o.status="Next corruption in "+n+" half-move"+(n==1?"":"s")}
   return o}}};
const CRE_IDS=Object.keys(CRE);

// follow pieces through a move (used to keep a disguise on the same piece)
function crTrack(tr,r){const mv=(a,b)=>{tr=tr.filter(t=>t.sq!=b||a==b).map(t=>t.sq==a?Object.assign({},t,{sq:b}):t)};
 if(r.swap){return tr.map(t=>t.sq==r.from?Object.assign({},t,{sq:r.to}):t.sq==r.to?Object.assign({},t,{sq:r.from}):t)}
 if(r.c9){const c=r.c9,a=sqn(c.rf,c.row),b=sqn(c.rt,c.row);return tr.map(t=>t.sq==a?Object.assign({},t,{sq:b}):t)}
 if(r.flags&&r.flags.indexOf("e")>=0)tr=tr.filter(t=>t.sq!=r.to[0]+r.from[1]);
 mv(r.from,r.to);
 if(r.flags&&/[kq]/.test(r.flags)){const k=r.to[1],q=r.flags.indexOf("q")>=0;mv((q?"a":"h")+k,(q?"d":"f")+k)}
 return tr}

function creFx(x){const d=CRE[x.id];if(!d)return{};const o=d.fx(x)||{};if(o.block&&x.ch.in_check()){o.block=null;o.frozen=null;o.blockOff=1}return o}
function creFilter(all,fx){if(!fx.block||!all.some(fx.block))return null;return fx.block}   // null = no restriction right now

/* ---------- The Swapper: rules shared with the server ---------- */
const CR_SWAPS=2,CR_SWAP_FROM=6,CR_SWAP_GAP=8;
function crSwapInfo(x,c){let used=0,last=-1;x.H.forEach((r,i)=>{if(r.swap&&r.color==c){used++;last=i}});
 const left=CR_SWAPS-used;let why="";
 if(left<=0)why="No swaps left";else if(x.ply<CR_SWAP_FROM)why="Swaps unlock on move 4";else if(last>=0&&x.ply-last<CR_SWAP_GAP)why="Ready in "+Math.ceil((CR_SWAP_GAP-(x.ply-last))/2)+" of your moves";
 else if(x.ch.turn()!=c)why="Wait for your turn";else if(x.ch.in_check())why="Not while in check";
 return{left,ready:!why,why}}
function crSwapFen(fen,a,b){const t=new Chess(fen),pa=t.get(a),pb=t.get(b),c=pa.color;t.remove(a);t.remove(b);t.put(pa,b);t.put(pb,a);
 const p=t.fen().split(" ");let cs=fen.split(" ")[2];
 [a,b].forEach(s=>{const pc=s==a?pa:pb;if(pc.type!="r")return;const m={a1:"Q",h1:"K",a8:"q",h8:"k"}[s];if(m&&((c=="w")==(m==m.toUpperCase())))cs=cs.replace(m,"")});
 p[1]=crOpp(c);p[2]=cs||"-";p[3]="-";p[4]=pa.type=="p"||pb.type=="p"?"0":String(+p[4]+1);if(c=="b")p[5]=String(+p[5]+1);return p.join(" ")}
// returns an error message, or null when the swap a<->b is legal right now
function crSwapErr(x,a,b){const c=x.ch.turn(),inf=crSwapInfo(x,c);if(!inf.ready)return inf.why;
 const pa=x.ch.get(a),pb=x.ch.get(b);if(!pa||!pb||pa.color!=c||pb.color!=c)return"Pick two of your own pieces";
 if(pa.type=="k"||pb.type=="k")return"Kings can’t be swapped";if(pa.type==pb.type)return"Two "+CR_PN[pa.type]+"s can’t be swapped";
 if((pa.type=="p"&&/[18]/.test(b))||(pb.type=="p"&&/[18]/.test(a)))return"A pawn can’t go to the first or last rank";
 const p=crSwapFen(x.ch.fen(),a,b).split(" ");p[1]=c;const t=new Chess();if(!t.load(p.join(" ")))return"That swap isn’t possible";
 if(t.in_check())return"That swap would leave your king in check";return null}

/* ---------- shared by the website and the server ---------- */
const crSwapSan=(ta,a,tb,b,ch)=>{const L=t=>t=="p"?"":t.toUpperCase();return L(ta)+a+"⇄"+L(tb)+b+(ch.in_checkmate()?"#":ch.in_check()?"+":"")};
// Play one stored move on a chess.js board. "b1c4s" is a Swapper swap; anything else is normal UCI.
function crPlayUci(ch,u){const a=u.slice(0,2),b=u.slice(2,4);
 if(u[4]=="s"){const pa=ch.get(a),pb=ch.get(b);if(!pa||!pb||pa.color!=pb.color)return null;if(!ch.load(crSwapFen(ch.fen(),a,b)))return null;
  return{color:pa.color,from:a,to:b,piece:pa.type,flags:"s",swap:{ta:pa.type,tb:pb.type},san:crSwapSan(pa.type,a,pb.type,b,ch)}}
 let r=null;try{r=ch.move({from:a,to:b,promotion:u[4]||undefined})}catch(e){r=null}return r||null}
// Replay a whole online game: final board, move list (H) and every position (F)
function crReplay(start,moves,upto){const ch=new Chess(start),H=[],F=[ch.fen()],n=upto==null?moves.length:Math.min(upto,moves.length);
 for(let i=0;i<n;i++){const r=crPlayUci(ch,moves[i]);if(!r)break;H.push(r);F.push(ch.fen())}return{ch,H,F}}
// creature context for a replayed game, at its last position
function crCtxOf(cre,rp){return crCtx(cre,rp.H.length,rp.ch,rp.H,()=>rp.F,()=>rp.ch.moves({verbose:true}))}
// ==== END CREATURE CORE ====
const CR_BLOCK: Record<string, string> = {
  watcher: "The Watcher has frozen that piece for this turn.",
  shadow: "Nothing standing in the Shadow can be captured.",
  glitch: "That move enters or crosses a square corrupted by the Glitch.",
};
const crChoice = (v: unknown) => (["none", "random", ...CRE_IDS].includes(String(v)) ? String(v) : "none");
// fix the actual creature and its seed when a game starts
const crRoll = (choice: string) => {
  if (!choice || choice === "none") return { creature: null, creature_seed: null };
  const r = crypto.getRandomValues(new Uint32Array(2));
  return { creature: choice === "random" ? CRE_IDS[r[0] % CRE_IDS.length] : choice, creature_seed: r[1] };
};
// threefold repetition from the list of positions (works across swaps, which reset chess.js's own history)
const rep3 = (F: string[]) => { const k = (f: string) => f.split(" ").slice(0, 4).join(" "), last = k(F[F.length - 1]); return F.filter((f) => k(f) === last).length >= 3; };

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
  const creOf = (g: Game) => (g.creature ? { id: g.creature, seed: Number(g.creature_seed) } : null);
  // Platform switches and sanctions (migration 0011). Staff skip maintenance and the online switch.
  // If the tables don't exist yet, nothing is blocked.
  const gate = async (creature?: string | null) => {
    try {
      const [st, sn, si] = await Promise.all([
        db.from("app_settings").select("key,value").in("key", ["maintenance", "features"]),
        db.from("user_sanctions").select("*").eq("user_id", uid).maybeSingle(),
        db.rpc("staff_info", { p_user: uid }),
      ]);
      if (st.error) return null;
      const S = Object.fromEntries((st.data ?? []).map((r: any) => [r.key, r.value])), staff = (si.data?.rank ?? 0) > 0, x = sn.data ?? {};
      const until = (v: unknown) => v && (/infinity/i.test(String(v)) || Date.parse(String(v)) > Date.now());
      if (until(x.banned_until)) return fail("Your account is suspended.", 403, { code: "banned" });
      if (until(x.play_blocked_until)) return fail("You can’t start online games right now" + (/infinity/i.test(String(x.play_blocked_until)) ? "" : " (until " + new Date(x.play_blocked_until).toUTCString().slice(5, 22) + " UTC)") + (x.play_reason ? ". Reason: " + x.play_reason : "."), 403, { code: "blocked" });
      if (!staff && S.maintenance?.on) return fail(S.maintenance.msg || "MateIQ is in maintenance. Please come back soon.", 503, { code: "maintenance" });
      if (!staff && S.features?.online === false) return fail("Online play is switched off right now.", 503, { code: "offline" });
      if (creature && creature !== "none" && S.features?.creatures === false) return fail("Horror creatures are switched off right now.", 403, { code: "creatures_off" });
    } catch { /* settings unavailable: don't block play */ }
    return null;
  };
  const stale = async (id: string, msg = "The game changed — syncing.") => fail(msg, 409, { code: "stale", game: await state(id) });

  const action = String(body.action ?? "");
  try {
    if (action === "create") {
      const blocked = await gate(crChoice(body.creature)); if (blocked) return blocked;
      const color = ["w", "b", "r"].includes(body.color) ? body.color : "r";
      const base = body.base == null || body.base === 0 ? null : Number(body.base);
      if (base !== null && !BASES.includes(base)) return fail("Unsupported time control");
      const inc = base === null ? 0 : Math.max(0, Math.min(60, Math.floor(Number(body.inc) || 0)));
      // one open invitation per player: cancel older ones
      await db.from("games").update({ status: "aborted", reason: "cancelled" }).eq("creator_id", uid).eq("status", "waiting");
      for (let i = 0; i < 6; i++) {
        const { data, error } = await db.from("games")
          .insert({ code: newCode(), creator_id: uid, creator_color: color, time_base: base, time_inc: inc, creature_choice: crChoice(body.creature) })
          .select().single();
        if (!error) return ok(data);
        if (error.code !== "23505") throw error;
      }
      return fail("Could not create a game code. Please try again.", 500);
    }

    // Preview a room before joining it: the joiner must see (and then accept) its creature.
    if (action === "peek") {
      const code = String(body.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!/^[A-Z2-9]{6}$/.test(code)) return fail("Game codes have 6 letters and numbers, like K7QF2M.");
      const { data: g, error } = await db.from("games").select("id,status,creator_id,creator_color,time_base,time_inc,creature_choice,created_at").eq("code", code).maybeSingle();
      if (error) throw error;
      if (!g) return fail("No game found with that code. Check it and try again.", 404, { code: "not_found" });
      const n = await names([g.creator_id]);
      return json({ ok: true, room: { status: g.status, mine: g.creator_id === uid, creator_name: n[g.creator_id] ?? "Your friend",
        creator_color: g.creator_color, time_base: g.time_base, time_inc: g.time_inc, creature_choice: g.creature_choice } });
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
      const blocked = await gate(g.creature_choice); if (blocked) return blocked;
      if ((g.creature_choice ?? "none") !== "none" && String(body.creature ?? "") !== g.creature_choice)
        return fail("This room plays with a horror creature — check its rules and accept it to join.", 409, { code: "creature_accept", creature_choice: g.creature_choice });
      const cc = g.creator_color === "r" ? (crypto.getRandomValues(new Uint8Array(1))[0] < 128 ? "w" : "b") : g.creator_color;
      const white = cc === "w" ? g.creator_id : uid, black = cc === "w" ? uid : g.creator_id;
      const n = await names([white, black]);
      const now = (await state(g.id))!.server_now;
      const ms = g.time_base ? g.time_base * 1000 : null;
      const r = await cas(g.id, { status: "waiting" }, {
        status: "active", white_id: white, black_id: black, white_name: n[white] ?? "White", black_name: n[black] ?? "Black",
        started_at: now, last_move_at: now, white_ms: ms, black_ms: ms, ...crRoll(g.creature_choice),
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
      if (!/^[a-h][1-8][a-h][1-8][qrbns]?$/.test(uci)) return fail("Invalid move.");
      if (g.status !== "active") return fail("This game is over.", 409, { code: "over", game: g });
      if (Number(body.ply) !== g.ply) return stale(g.id, "The position changed — syncing.");
      const rp = crReplay(g.start_fen, g.moves ?? []), ch = rp.ch, cre = creOf(g);
      if (rp.H.length !== (g.moves ?? []).length) return fail("This game's history couldn't be replayed.", 500);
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
      if (uci[4] === "s") {                     // a Swapper swap
        if (!cre || cre.id !== "swapper") return fail("Swaps only exist in games with the Swapper.", 400, { code: "illegal", game: g });
        const err = crSwapErr(crCtxOf(cre, rp), uci.slice(0, 2), uci.slice(2, 4));
        if (err) return fail(err + ".", 400, { code: "creature", game: g });
        mv = crPlayUci(ch, uci);
      } else {
        const all = ch.moves({ verbose: true });
        const cand = all.find((m: any) => m.from === uci.slice(0, 2) && m.to === uci.slice(2, 4) && (m.promotion ?? "") === (uci[4] ?? ""));
        if (!cand) return fail("That move isn't legal.", 400, { code: "illegal", game: g });
        if (cre) {                              // the creature may forbid this move right now
          const bl = creFilter(all, creFx(crCtxOf(cre, rp)));
          if (bl && !bl(cand)) return fail(CR_BLOCK[cre.id] ?? "The creature blocks that move.", 400, { code: "creature", game: g });
        }
        mv = ch.move({ from: cand.from, to: cand.to, promotion: cand.promotion });
      }
      if (!mv) return fail("That move isn't legal.", 400, { code: "illegal", game: g });
      if (g.time_base) { if (me === "w") wms += g.time_inc * 1000; else bms += g.time_inc * 1000; }

      // Creature restrictions never remove the last legal move and are off in check, so mate and stalemate are standard.
      const c1 = ch.c, fenNow = ch.fen();
      let status = "active", result: string | null = null, reason: string | null = null;
      if (c1.isCheckmate()) { status = "finished"; result = winFor(me!); reason = "checkmate"; }
      else if (c1.isStalemate()) { status = "finished"; result = "1/2-1/2"; reason = "stalemate"; }
      else if (c1.isInsufficientMaterial()) { status = "finished"; result = "1/2-1/2"; reason = "insufficient"; }
      else if (rep3([...rp.F, fenNow])) { status = "finished"; result = "1/2-1/2"; reason = "repetition"; }
      else if (Number(fenNow.split(" ")[4]) >= 100) { status = "finished"; result = "1/2-1/2"; reason = "fifty"; }

      const { data, error } = await db.rpc("mp_commit_move", {
        p_game: g.id, p_ply: g.ply, p_uci: uci[4] === "s" ? uci : mv.from + mv.to + (mv.promotion ?? ""), p_san: mv.san, p_fen: fenNow,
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
      { const blocked = await gate(g.creature_choice); if (blocked) return blocked; }
      if (g.rematch_offer === o) {
        const ms = g.time_base ? g.time_base * 1000 : null;
        let ng: Game | null = null;
        for (let i = 0; i < 6 && !ng; i++) {
          const { data, error } = await db.from("games").insert({
            code: newCode(), creator_id: uid, creator_color: me === "w" ? "b" : "w", status: "active",
            white_id: g.black_id, black_id: g.white_id, white_name: g.black_name, black_name: g.white_name,
            time_base: g.time_base, time_inc: g.time_inc, white_ms: ms, black_ms: ms,
            started_at: g.server_now, last_move_at: g.server_now, rematch_of: g.id,
            creature_choice: g.creature_choice ?? "none", ...crRoll(g.creature_choice),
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
