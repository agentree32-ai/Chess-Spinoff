/* ===================== PROFILES, STATISTICS & ONLINE GAME HISTORY ===================== */
/* Reads only what RLS allows: any signed-in player can see profiles and statistics;
   a game (and so the history list) is visible only to the two people who played it. */
const HIST={uid:null,want:null,p:null,flt:"all",rows:[],byId:{},more:false,busy:false,recent:[],trend:[],err:"",bioEdit:false};
const HIST_PAGE=20,HIST_COLS="id,status,result,reason,rated,white_id,black_id,white_name,black_name,white_rating,black_rating,white_delta,black_delta,time_base,time_inc,start_fen,sans,ended_at";
const hEl=id=>document.getElementById(id);
const histColor=(g,u)=>g.white_id==u?"w":g.black_id==u?"b":null;
function histRes(g,u){if(g.result=="1/2-1/2")return"d";return(g.result=="1-0")==(histColor(g,u)=="w")?"w":"l"}
function histAgo(t){const s=(Date.now()-Date.parse(t))/1000;if(s<90)return"just now";const m=s/60;if(m<60)return Math.round(m)+" min ago";const h=m/60;if(h<24)return Math.round(h)+" h ago";const d=h/24;if(d<30)return Math.round(d)+" day"+(Math.round(d)==1?"":"s")+" ago";
 return new Date(t).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"})}
const H_REASON={checkmate:"Checkmate",resign:"Resignation",timeout:"On time",stalemate:"Stalemate",agreement:"Draw agreed",repetition:"Repetition",insufficient:"Insufficient material",fifty:"50-move rule",abandoned:"Opponent left"};

/* ---------- online game → local Game Archive (so replay, Game Review, PGN and analysis all work) ---------- */
function arcFromOnline(g,me){if(!g||!g.sans||!g.sans.length||typeof arcGet!="function"||!me)return null;const id="on_"+g.id,a=arcGet(),old=a.find(x=>x.id==id);
 const res=g.result=="1/2-1/2"?"d":(g.result=="1-0")==(me=="w")?"w":"l";
 const e={id,d:Date.parse(g.ended_at||g.updated_at)||Date.now(),bot:-1,me,res,msg:"Online · "+(g.white_name||"White")+" vs "+(g.black_name||"Black")+" · "+g.result+(g.reason&&H_REASON[g.reason]?" · "+H_REASON[g.reason]:""),
  mv:g.sans.slice(),fen:g.start_fen&&g.start_fen!=SFEN?g.start_fen:undefined,tc:mpTcText(g),col:old?old.col:undefined,acc:old?old.acc:undefined,
  imp:{w:g.white_name||"White",b:g.black_name||"Black",wr:g.white_rating||"",br:g.black_rating||"",r:g.result,ev:"MateIQ online game",site:"MateIQ"}};
 arcPut([e].concat(a.filter(x=>x.id!=id)));return id}

/* ---------- data ---------- */
function histQuery(uid,flt){let q=ON.sb.from("games").select(HIST_COLS).eq("status","finished");
 if(flt=="w")q=q.or("and(white_id.eq."+uid+",result.eq.1-0),and(black_id.eq."+uid+",result.eq.0-1)");
 else if(flt=="l")q=q.or("and(white_id.eq."+uid+",result.eq.0-1),and(black_id.eq."+uid+",result.eq.1-0)");
 else{q=q.or("white_id.eq."+uid+",black_id.eq."+uid);if(flt=="d")q=q.eq("result","1/2-1/2")}
 return q.order("ended_at",{ascending:false})}
async function histLoad(reset){if(!ON.user||HIST.busy)return;const uid=ON.user.id;HIST.busy=true;if(reset){HIST.rows=[];HIST.more=false}
 const from=HIST.rows.length,{data,error}=await histQuery(uid,HIST.flt).range(from,from+HIST_PAGE);HIST.busy=false;
 if(error){HIST.err=error.message;return profRender()}HIST.err="";const d=data||[];HIST.more=d.length>HIST_PAGE;HIST.rows=HIST.rows.concat(d.slice(0,HIST_PAGE));
 HIST.rows.forEach(g=>HIST.byId[g.id]=g);profRender()}
async function histRecent(){if(!ON.user||!ON.sb)return;const{data}=await histQuery(ON.user.id,"all").limit(5);HIST.recent=data||[];HIST.recent.forEach(g=>HIST.byId[g.id]=g);if(vw=="online"&&typeof mpRender=="function")mpRender()}
async function histTrend(){if(!ON.user)return;const u=ON.user.id;
 const{data}=await ON.sb.from("games").select("ended_at,white_id,white_rating,white_delta,black_rating,black_delta").eq("status","finished").eq("rated",true).or("white_id.eq."+u+",black_id.eq."+u).order("ended_at",{ascending:false}).limit(40);
 const d=(data||[]).reverse();HIST.trend=d.length?[d[0].white_id==u?d[0].white_rating:d[0].black_rating].concat(d.map(g=>g.white_id==u?g.white_rating+g.white_delta:g.black_rating+g.black_delta)):[];profRender()}
async function profLoad(uid){HIST.p=null;HIST.err="";profRender();
 const{data,error}=await ON.sb.from("profiles").select("id,username,kind,avatar,country,bio,role,chat_muted_until,created_at,last_seen,player_stats(games,wins,losses,draws,rating,win_rate)").eq("id",uid).maybeSingle();
 if(error||!data){HIST.err=error?error.message:"This player doesn’t exist anymore. Guest accounts are removed after a week without play.";return profRender()}
 const s=Array.isArray(data.player_stats)?data.player_stats[0]:data.player_stats;HIST.p=Object.assign({},data,{s:s||{games:0,wins:0,losses:0,draws:0,rating:1200,win_rate:0}});profRender()}

/* ---------- view ---------- */
function profOpen(uid){HIST.want=uid||null;if(vw=="profile")profOpenView();else show("profile")}
function viewIn(el){if(!el)return;el.classList.remove("olin");void el.offsetWidth;el.classList.add("olin");setTimeout(()=>el.classList.remove("olin"),400)}
function profOpenView(){viewIn(hEl("prof"));if(!ON.user){HIST.uid=null;return profRender()}HIST.uid=HIST.want||ON.user.id;HIST.want=null;HIST.bioEdit=false;profLoad(HIST.uid);
 if(HIST.uid==ON.user.id){histLoad(true);histTrend()}}
function histRowHTML(g){const u=ON.user.id,c=histColor(g,u);if(!c)return"";const K={w:"white",b:"black"},r=histRes(g,u),oc=c=="w"?"b":"w",op=g[K[oc]+"_name"]||"?",opId=g[K[oc]+"_id"],opR=g[K[oc]+"_rating"],d=g[K[c]+"_delta"];
 return'<div class="hrow" data-hg="'+g.id+'"><span class="hres '+r+'">'+(r=="w"?"Won":r=="l"?"Lost":"Draw")+'</span><span class="olpc" title="You played '+(c=="w"?"White":"Black")+'">'+pcs(c,"k","pc")+'</span>'+
  '<span class="hw"><span>vs '+(opId?'<button class="lnk hop" data-pu="'+opId+'">'+esc(op)+"</button>":"<b>"+esc(op)+"</b>")+(opR?' <small class="mu">('+opR+")</small>":"")+"</span>"+
  "<small>"+esc(H_REASON[g.reason]||"")+" · "+Math.ceil((g.sans||[]).length/2)+" moves · "+mpTcText(g)+" · "+histAgo(g.ended_at)+"</small></span>"+
  (d!=null?'<span class="hdl '+(d>=0?"up":"dn")+'" title="Rating change">'+(d>=0?"+":"")+d+"</span>":'<span class="hdl mu" title="Unrated">–</span>')+
  '<span class="hacts"><button class="sbtn" data-ha="review" title="Game Review with Stockfish">📈 Review</button><button class="sbtn" data-ha="replay" title="Replay in the archive">▶ Replay</button></span></div>'}
function trendSVG(T){if(T.length<2)return'<small class="mu">Play rated games to see your rating trend.</small>';const W=260,H=64,mn=Math.min(...T),mx=Math.max(...T),sp=Math.max(20,mx-mn);
 const pts=T.map((v,i)=>[(i/(T.length-1))*W,H-6-((v-mn)/sp)*(H-12)]),line=pts.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join(" "),up=T[T.length-1]>=T[0];
 return'<svg class="trend" viewBox="0 0 '+W+" "+H+'" preserveAspectRatio="none" role="img" aria-label="Rating trend from '+T[0]+" to "+T[T.length-1]+'"><polygon points="0,'+H+" "+line+" "+W+","+H+'" fill="'+(up?"rgba(129,182,76,.18)":"rgba(202,52,49,.16)")+'"/><polyline points="'+line+'" fill="none" stroke="'+(up?"#81b64c":"#e0605c")+'" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg><small class="mu">Last '+(T.length-1)+" rated game"+(T.length==2?"":"s")+": "+T[0]+" → <b>"+T[T.length-1]+"</b></small>"}
function profRender(){if(vw!="profile")return;const el=hEl("prof");
 if(!ON.user){el.innerHTML='<div class="pfw"><section class="olc olcta"><div class="olbig">👤</div><h2>Your profile lives in your account</h2><p class="mu">Log in to see your rating, statistics and online game history.</p><div class="olbtns"><button class="btn" onclick="auShow(\'login\')">Log in</button><button class="btn btn2" onclick="auShow(\'register\')">Create account</button></div></section></div>';return}
 const p=HIST.p,own=HIST.uid==ON.user.id;
 if(!p){el.innerHTML='<div class="pfw"><section class="olc">'+(HIST.err?'<p>'+esc(HIST.err)+'</p><button class="btn btn2" data-v="home">Back home</button>':'<div class="mpspin"></div>')+"</section></div>";return}
 const s=p.s,on=Date.now()-Date.parse(p.last_seen)<180000,guest=p.kind=="guest",n=s.games||0,pct=v=>n?Math.round(100*v/n):0;
 const head='<section class="olc pfh"><div class="pfav">'+avHTML(own?P.av:p.avatar,own?P.img:"")+'</div><div class="pfid"><h1>'+esc(p.username)+(p.country?" "+flagHTML(p.country):"")+roleBadge(p.role)+'</h1><div class="pfmeta">'+
  (guest?'<span class="agb">Guest</span>':'<span class="pfk">'+(p.kind=="username"?"Username account":"Member")+"</span>")+'<span class="pfon'+(on?" on":"")+'">'+(on?"● Online now":"Last seen "+histAgo(p.last_seen))+'</span><span class="mu">Joined '+new Date(p.created_at).toLocaleDateString(undefined,{month:"long",year:"numeric"})+"</span></div>"+
  (own&&HIST.bioEdit?'<div class="pfbio"><textarea id="pfbio" maxlength="200" rows="3" placeholder="A few words about you and your chess (max 200 characters)">'+esc(p.bio||"")+'</textarea><div class="olbtns"><button class="sbtn" data-pa="biosave">Save</button><button class="sbtn" data-pa="biocancel">Cancel</button></div></div>':
   (p.bio?'<p class="pfbt">'+esc(p.bio)+"</p>":own?'<p class="pfbt mu">No bio yet.</p>':""))+
  (own?'<div class="olbtns pfbtn">'+(!HIST.bioEdit?'<button class="sbtn" data-pa="bio">✎ '+(p.bio?"Edit bio":"Add a bio")+"</button>":"")+'<button class="sbtn" data-pa="look">🎨 Avatar &amp; country</button><button class="sbtn" data-pa="play">🌐 Play online</button></div>':"")+"</div></section>"+staffProfHTML(p,own);
 const stats=guest?'<section class="olc"><p class="adisc" style="margin:0">'+GUEST_NOTE+" Guest games are unrated and don’t count towards statistics.</p></section>":
  '<section class="pfst"><div class="olc pft pfr"><small>Online rating</small><b>'+s.rating+'</b><div class="pftr">'+(own?trendSVG(HIST.trend):"")+'</div></div>'+
  '<div class="olc pft"><small>Games</small><b>'+n+'</b><div class="wdl" title="Wins / draws / losses"><i class="w" style="width:'+pct(s.wins)+'%"></i><i class="d" style="width:'+pct(s.draws)+'%"></i><i class="l" style="width:'+pct(s.losses)+'%"></i></div><small class="mu">'+s.wins+" W · "+s.draws+" D · "+s.losses+" L</small></div>"+
  '<div class="olc pft"><small>Win rate</small><b>'+(+s.win_rate||0)+'%</b><small class="mu">'+(n?"of "+n+" online game"+(n==1?"":"s"):"No online games yet")+"</small></div></section>";
 let hist="";
 if(own){const F=[["all","All"],["w","Wins"],["l","Losses"],["d","Draws"]].map(([k,l])=>'<button data-hf="'+k+'" class="'+(HIST.flt==k?"on":"")+'">'+l+"</button>").join("");
  hist='<section class="olc"><div class="hhd"><h2>Online game history</h2><div class="chips hflt">'+F+"</div></div>"+
   (HIST.err?'<p class="zbad">'+esc(HIST.err)+"</p>":"")+
   (HIST.rows.length?'<div class="olrows">'+HIST.rows.map(histRowHTML).join("")+"</div>":HIST.busy?'<div class="mpspin"></div>':'<p class="mu">'+(HIST.flt=="all"?"No finished online games yet. Your games appear here as soon as they end.":"No games in this filter.")+' <button class="lnk" style="margin:0" data-pa="play">Play online →</button></p>')+
   (HIST.more?'<button class="btn btn2" data-pa="more"'+(HIST.busy?" disabled":"")+">Load more</button>":"")+
   (guest?'<p class="mu" style="font-size:12px;margin:10px 0 0">Guest history disappears when you leave guest mode.</p>':"")+"</section>"}
 else hist='<section class="olc"><p class="mu" style="margin:0">🔒 Game histories are private — only the two players of a game can see it.</p></section>';
 el.innerHTML='<div class="pfw">'+head+stats+hist+"</div>"}

/* ---------- events ---------- */
document.addEventListener("click",e=>{const t=e.target;
 const pu=t.closest("[data-pu]");if(pu){e.preventDefault();return profOpen(pu.dataset.pu)}
 const ha=t.closest("[data-ha]");if(ha){const row=ha.closest("[data-hg]"),g=row&&HIST.byId[row.dataset.hg];if(!g)return;const id=arcFromOnline(g,histColor(g,ON.user.id));if(!id)return;
  if(ha.dataset.ha=="review"){AR.sel=id;arcReview()}else{AR.sel=id;show("archive");if(typeof arcSel=="function")arcSel(id)}return}
 if(!t.closest("#prof"))return;
 const hf=t.closest("[data-hf]");if(hf){HIST.flt=hf.dataset.hf;return histLoad(true)}
 const pa=t.closest("[data-pa]");if(!pa)return;const k=pa.dataset.pa;
 if(k=="more")return histLoad(false);if(k=="look")return openSet(true);if(k=="play")return show("online");
 if(k=="bio"){HIST.bioEdit=true;profRender();const b=hEl("pfbio");if(b)b.focus();return}if(k=="biocancel"){HIST.bioEdit=false;return profRender()}
 if(k=="biosave"){const v=(hEl("pfbio").value||"").trim().slice(0,200);ON.sb.from("profiles").update({bio:v}).eq("id",ON.user.id).then(({error})=>{if(error)return toast("⚠ Couldn’t save: "+error.message);HIST.p.bio=v;if(ON.profile)ON.profile.bio=v;HIST.bioEdit=false;profRender();toast("✅ Bio saved")})}});
onWatch(ev=>{if(ON.user){if(ev=="SIGNED_IN"||ev=="INITIAL_SESSION")ON.sb.rpc("touch_presence").then(()=>{},()=>{});histRecent()}else{HIST.recent=[];HIST.rows=[];HIST.p=null}if(vw=="profile")profOpenView()});
// keep the profile's numbers fresh after an online game ends
function histAfterGame(){setTimeout(()=>{onLoadProfile().then(()=>{auRefreshUI();histRecent();if(vw=="profile")profOpenView()})},1200)}
