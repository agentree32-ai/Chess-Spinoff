/* ===================== WATCH LIVE GAMES =====================
   Spectate other players' online games (never your own). Read-only: the database lets any
   signed-in player read active games (migration 0007); moves arrive over Realtime.
   Spectators can't see the players' private game chat and don't count as "connected". */
const SP={g:null,ch:null,vp:null,flip:false,ppl:{},list:[],loading:false,dr:{a:[],c:{}},anim:null,at:0};
const spMe=()=>ON.user?ON.user.id:null;
const spTurn=()=>SP.g?SP.g.fen.split(" ")[1]:"w";
function watchOpen(){if(!SP.inited){SP.inited=true;attachBoard($("wbd"),{click:()=>{},draw:SP.dr,redraw:()=>spRender()})}
 if(SP.g)spRender();else spLoadList()}
/* A game counts as live only while someone is actually playing it: hidden from "Live now" when
   nothing has happened for GAME_IDLE_MIN minutes, or when the player to move ran out of time
   over a minute ago (nobody claimed the win). Returns why it's idle, or "" if it's live. */
const GAME_IDLE_MIN=20;
function gameIdle(g){if(!g||g.status!="active")return"";const now=Date.now(),last=Date.parse(g.updated_at||g.last_move_at||g.started_at||g.created_at);
 if(last&&now-last>GAME_IDLE_MIN*60000)return"no move for "+Math.round((now-last)/60000)+" min";
 if(g.time_base&&g.ply>=2&&g.last_move_at){const wt=g.fen?String(g.fen).split(" ")[1]!="b":g.ply%2==0,ms=+(wt?g.white_ms:g.black_ms)-(now-Date.parse(g.last_move_at));if(ms<-60000)return(wt?"White":"Black")+"’s clock ran out"}
 return""}
async function spLoadList(){if(!ON.user||!ON.sb){spRender();return}SP.loading=true;spRender();const u=spMe();
 const{data,error}=await ON.sb.from("games").select("*")
  .eq("status","active").neq("white_id",u).neq("black_id",u).gte("updated_at",new Date(Date.now()-GAME_IDLE_MIN*60000).toISOString()).order("updated_at",{ascending:false}).limit(40);
 SP.loading=false;SP.list=error?[]:(data||[]).filter(g=>!gameIdle(g)).slice(0,30);SP.err=error?error.message:"";spPeople(SP.list.flatMap(x=>[x.white_id,x.black_id]));if(vw=="watch")spRender()}
async function spPeople(ids){ids=[...new Set(ids.filter(x=>x&&!SP.ppl[x]))];if(!ids.length||!ON.sb)return;
 const{data}=await profQ("id,username,avatar,country,kind,player_stats(rating)",q=>q.in("id",ids));
 (data||[]).forEach(p=>{const s=Array.isArray(p.player_stats)?p.player_stats[0]:p.player_stats;SP.ppl[p.id]={n:p.username,av:p.avatar,im:profImg(p),fl:p.country,k:p.kind,ro:p.role,r:s?s.rating:null}});if(vw=="watch")spRender()}
async function spWatch(id){const{data,error}=await ON.sb.from("games").select("*").eq("id",id).maybeSingle();
 if(error||!data)return toast("That game isn’t available any more");
 if(spMe()&&(data.white_id==spMe()||data.black_id==spMe())){toast("That’s your own game — opening it in Online");return show("online")}
 spUnsub();SP.g=data;SP.vp=null;SP.flip=false;SP.dr.a=[];SP.dr.c={};SP.at=Date.now();spPeople([data.white_id,data.black_id]);
 const ch=ON.sb.channel("watch-"+id,{config:{presence:{key:spMe()||"anon"}}});   // presence: staff can see who is watching
 ch.on("postgres_changes",{event:"UPDATE",schema:"public",table:"games",filter:"id=eq."+id},p=>spApply(p.new)).subscribe(s=>{if(s=="SUBSCRIBED"){spResync();try{ch.track({at:Date.now()})}catch(e){}}});
 SP.ch=ch;spRender()}
async function spResync(){if(!SP.g)return;const{data}=await ON.sb.from("games").select("*").eq("id",SP.g.id).maybeSingle();if(data)spApply(data)}
function spApply(n){const o=SP.g;if(!o||!n||n.id!=o.id||n.ply<o.ply)return;SP.g=n;SP.at=Date.now();
 if(n.ply==o.ply+1&&SP.vp==null){const u=n.moves[n.moves.length-1],t=new Chess(o.fen),r=crPlayUci(t,u);if(r){SP.anim=mvAnim(r);sfxMove(r,t)}}
 if(o.status=="active"&&n.status!="active")sfx("start");if(vw=="watch")spRender()}
function spUnsub(){if(SP.ch){try{ON.sb.removeChannel(SP.ch)}catch(e){}SP.ch=null}}
function spLeave(){spUnsub();SP.g=null;spLoadList()}
function spFenAt(p){const g=SP.g;return crReplay(g.start_fen,g.moves,p).ch.fen()}
// spectators see the creature's effects too (but not hidden information like a player's reveals)
function spCre(n){const g=SP.g;if(!g.creature||!CRE[g.creature])return null;const x=crCtxOf({id:g.creature,seed:+g.creature_seed},crReplay(g.start_fen,g.moves,n));return{x,fx:creFx(x),d:CRE[g.creature]}}
function spClockMs(c){const g=SP.g;if(!g||!g.time_base)return null;let ms=+(c=="w"?g.white_ms:g.black_ms);
 if(g.status=="active"&&g.ply>=2&&spTurn()==c&&g.last_move_at)ms-=Date.now()-Date.parse(g.last_move_at);return Math.max(0,ms)}
function spTick(){if(vw!="watch"||!SP.g)return;["w","b"].forEach(c=>{const el=$("spclk"+c);if(!el)return;const ms=spClockMs(c);el.textContent=mpFmt(ms);
 el.classList.toggle("on",SP.g.status=="active"&&SP.g.ply>=2&&spTurn()==c);el.classList.toggle("low",ms!=null&&ms<20000)})}
setInterval(spTick,200);
setInterval(()=>{if(vw=="watch"&&!SP.g&&ON.user&&!document.hidden)spLoadList()},15000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&SP.g&&vw=="watch")spResync()});
function spName(c){const g=SP.g,id=c=="w"?g.white_id:g.black_id,p=SP.ppl[id];return{nm:(c=="w"?g.white_name:g.black_name)||(p&&p.n)||(c=="w"?"White":"Black"),p}}
function spBar(c,X){const g=SP.g,{nm,p}=spName(c),r=g.rated?(c=="w"?g.white_rating:g.black_rating):p&&p.r;
 return avHTML(p?p.av:"🙂",p&&p.im)+'<div class="pi"><div class="pn"><b>'+esc(nm)+"</b>"+roleBadge(p&&p.ro)+(p&&p.k=="guest"?'<span class="rt">Guest</span>':r!=null?'<span class="rt">('+r+")</span>":"")+(p&&p.fl?flagHTML(p.fl):"")+'</div><div class="cp">'+capHTML(X,c,g.start_fen)+"</div></div>"+(g.time_base?'<span class="clk" id="spclk'+c+'"></span>':"")}
function spResult(g){if(g.status=="active")return(spTurn()=="w"?"White":"Black")+" to move"+(new Chess(g.fen).in_check()?" · check!":"");
 if(g.status=="aborted")return"Game aborted";return(g.result=="1-0"?"White won":g.result=="0-1"?"Black won":"Draw")+" "+(MP_REASON[g.reason]||"")}
function spListHTML(){const hero='<div class="olh"><div class="olic">👀</div><div><h1>Watch live games</h1><p>Follow other players’ online games move by move. You can’t see their private chat, and your own games aren’t listed here.</p></div></div>';
 if(!ON.user)return hero+'<div class="olc olcta"><h2>Log in to watch games</h2><p class="mu">Watching needs an account or a guest session.</p><div class="olbtns"><button class="btn" data-sp="login">Log in or play as guest</button></div></div>';
 const rows=SP.list.map(x=>{const n=c=>{const id=c=="w"?x.white_id:x.black_id,p=SP.ppl[id],r=x.rated?(c=="w"?x.white_rating:x.black_rating):p&&p.r;return esc((c=="w"?x.white_name:x.black_name)||(p&&p.n)||"?")+(r!=null?' <span class="rt">('+r+")</span>":"")};
  return'<div class="sprow"><div class="spvs"><span>'+pcs("w","k","pcg")+n("w")+'</span><span>'+pcs("b","k","pcg")+n("b")+'</span></div><small class="mu">'+(x.creature&&CRE[x.creature]?CRE[x.creature].ic+" "+CRE[x.creature].n+" · ":"")+mpTcText(x)+" · move "+(Math.floor(x.ply/2)+1)+(x.rated?" · rated":"")+'</small><button class="btn" data-spw="'+x.id+'">👀 Watch</button></div>'}).join("");
 return hero+'<div class="olc"><div class="sphd"><h2>Live now</h2><button class="sbtn" data-sp="refresh">↻ Refresh</button></div>'+(SP.loading&&!SP.list.length?'<p class="mu">Looking for games…</p>':SP.err?'<p class="mu">Couldn’t load games: '+esc(SP.err)+"</p>":rows||'<p class="mu">Nobody else is playing right now. Check back in a minute — this list refreshes by itself.</p>')+"</div>"}
function spRender(){const L=$("watchv");if(!L)return;const g=SP.g;L.classList.toggle("lob",!g);
 if(!g){$("wlist").innerHTML=spListHTML();return}
 const F=SP.vp==null?g.fen:spFenAt(SP.vp),t=new Chess(F),A=SP.anim;SP.anim=null;
 let lm=null;const n=SP.vp==null?g.moves.length:SP.vp,u=n?g.moves[n-1]:null;if(u)lm={from:u.slice(0,2),to:u.slice(2,4)};
 $("wbd").innerHTML=boardHTML({B:t.board(),flip:SP.flip,lm,hl:SP.dr.c,ck:ckSq(t)})+arrowSVG(SP.dr.a,SP.flip);const cr=spCre(n),wb=$("wbd");wb.dataset.cre=cr?cr.x.id:"";wb.classList.toggle("cre-gl",!!(cr&&cr.fx.glitch));if(cr)creDecorate(wb,cr.fx,null,{});doAnim(A,"wbd",SP.flip);
 const top=SP.flip?"w":"b";mpPut($("wpt"),spBar(top,t));mpPut($("wpb"),spBar(top=="w"?"b":"w",t));
 const ov=$("spmv"),osc=ov?ov.scrollTop:0;
 const side='<div class="hd"><span>👀</span>Watching <small class="mu" style="margin-left:auto;font-size:13px">'+mpTcText(g)+"</small></div>"+
  '<div class="sec mpst"><b>'+esc(spResult(g))+"</b>"+(SP.vp!=null?'<small class="mu" style="display:block">Viewing move '+SP.vp+" of "+g.moves.length+" — press ⏭ to return to the live position</small>":"")+"</div>"+
  (cr?'<div class="sec"><div class="crh" style="--cc:'+cr.d.col+'"><span class="crbig sm">'+cr.d.ic+"</span><div><b>"+cr.d.n+"</b><small>"+(g.status=="active"?cr.fx.status||"":"")+'</small></div></div><details class="crmore"><summary>Rules</summary><ul class="crr">'+cr.d.rules.map(x=>"<li>"+x+"</li>").join("")+"</ul></details></div>":"")+
  '<div class="sec">'+pieceCountHTML(t,top)+"</div>"+
  '<div id="spmv" class="mv mpmv">'+(g.sans.length?mlist(g.sans.map(x=>({san:x})),g.start_fen,n,"data-spm"):'<small class="mu" style="padding:12px;display:block">No moves yet.</small>')+"</div>"+
  '<div class="ctl"><button data-spn="s" title="First move">⏮</button><button data-spn="-" title="Previous move">◀</button><button data-spn="+" title="Next move">▶</button><button data-spn="e" title="Live position">⏭</button><button data-sp="flip" title="Flip board">⇅</button></div>'+
  '<div class="sec"><button class="btn btn2" data-sp="back">← All live games</button>'+(g.status!="active"&&g.sans.length?'<button class="btn btn2" data-sp="analyse">🔍 Analyse on the board</button>':"")+"</div>";
 if(mpPut($("wside"),side)){const mv=$("spmv");if(mv){mv.scrollTop=osc;scrollCur(mv)}}spTick()}
function spNav(k){const n=SP.g.moves.length;let p=SP.vp==null?n:SP.vp;p=k=="s"?0:k=="e"?n:k=="-"?Math.max(0,p-1):Math.min(n,p+1);SP.vp=p>=n?null:p;spRender()}
$("watchv").addEventListener("click",e=>{const t=e.target,w=t.closest("[data-spw]");if(w)return spWatch(w.dataset.spw);
 const nb=t.closest("[data-spn]");if(nb)return spNav(nb.dataset.spn);const mv=t.closest("[data-spm]");if(mv){const p=+mv.dataset.spm;SP.vp=p>=SP.g.moves.length?null:p;return spRender()}
 const b=t.closest("[data-sp]");if(!b)return;const k=b.dataset.sp;
 if(k=="refresh")spLoadList();else if(k=="back")spLeave();else if(k=="flip"){SP.flip=!SP.flip;spRender()}
 else if(k=="login")auShow("welcome");else if(k=="analyse")anaFromGame(SP.g.start_fen,SP.g.sans,null,[],false)});
addEventListener("keydown",e=>{if(vw!="watch"||!SP.g||/INPUT|SELECT|TEXTAREA/.test((document.activeElement||{}).tagName||"")||e.ctrlKey||e.metaKey)return;
 const k={ArrowLeft:"-",ArrowRight:"+",ArrowUp:"s",Home:"s",ArrowDown:"e",End:"e"}[e.key];if(k){e.preventDefault();spNav(k)}else if(e.key=="f"||e.key=="F"){SP.flip=!SP.flip;spRender()}});
if(typeof onWatch=="function")onWatch(()=>{if(!ON.user){spUnsub();SP.g=null;SP.list=[]}if(vw=="watch")watchOpen()});
