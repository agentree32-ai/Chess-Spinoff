/* ===================== ONLINE MULTIPLAYER ===================== */
/* The server (Edge Function "game-action") is the only authority: this file shows
   the game, sends move requests and listens for the confirmed state over Realtime.
   No engine is ever used while an online game is running. */
const MP_TC=[["0,0","No clock"],["60,0","1 min"],["180,2","3 | 2"],["300,0","5 min"],["600,0","10 min"],["900,10","15 | 10"],["1800,0","30 min"]];
const MP=Object.assign({tc:"600,0",col:"r"},lsGet("mpset",{}),{g:null,ch:null,skew:0,flip:false,sel:null,leg:[],dr:{a:[],c:{}},anim:null,pend:null,optFen:null,opOn:null,vp:null,
 busy:false,ppl:{},list:[],join:"",claimAt:0,tick:null,syncT:null,saved:{},popped:{},inited:false});
const mpSave=()=>lsSet("mpset",{tc:MP.tc,col:MP.col});
// Invitation link: https://…/?join=CODE (read once, then removed from the address bar)
(function(){const q=new URLSearchParams(location.search),j=q.get("join");if(!j)return;MP.join=j.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6);q.delete("join");
 history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:"")+location.hash)})();

const mpEl=id=>document.getElementById(id);
const mpColor=()=>{const g=MP.g;return!g||!ON.user?null:g.white_id==ON.user.id?"w":g.black_id==ON.user.id?"b":null};
const mpLive=()=>!!(MP.g&&MP.g.status=="active"&&mpColor());
const mpTurn=()=>MP.g?MP.g.fen.split(" ")[1]:"w";
const mpInvite=c=>SITE_URL+"?join="+c;
function mpTcText(g){if(!g.time_base)return"No clock";const m=g.time_base/60;return(m>=1?m+" min":g.time_base+" s")+(g.time_inc?" | "+g.time_inc+" s":"")}
const MP_REASON={checkmate:"by checkmate",resign:"by resignation",timeout:"on time",stalemate:"by stalemate",agreement:"by agreement",repetition:"by threefold repetition",insufficient:"— insufficient material",fifty:"by the 50-move rule",abandoned:"— opponent left the game",aborted:"",cancelled:""};
function mpRes(g){const c=mpColor();if(!g.result)return null;return g.result=="1/2-1/2"?"d":(g.result=="1-0")==(c=="w")?"w":"l"}
function mpResultText(g){if(g.status=="aborted")return g.reason=="cancelled"?"Invitation cancelled":"Game aborted";const r=mpRes(g),why=MP_REASON[g.reason]||"";
 if(!mpColor())return(g.result=="1-0"?"White won":g.result=="0-1"?"Black won":"Draw")+" "+why;return(r=="w"?"You won":r=="l"?"You lost":"Draw")+" "+why}

/* ---------- server calls ---------- */
async function mpCall(action,args){const r=await ON.sb.functions.invoke("game-action",{body:Object.assign({action},args||{})});
 if(r.error){let j={};try{j=await r.error.context.json()}catch(e){}
  if(j.game)mpSet(j.game,j.game.server_now);
  const e=new Error(j.error||(r.error.name=="FunctionsFetchError"?(navigator.onLine?"Online play isn’t available right now. Please try again shortly.":"You’re offline. Check your connection."):"Something went wrong. Please try again."));e.code=j.code;throw e}
 if(r.data&&r.data.game)mpSet(r.data.game,r.data.server_now);return r.data}
async function mpSync(){if(!MP.g||!ON.user)return;
 // a dropped or closed live channel is rebuilt; it syncs again as soon as it's connected
 if(!MP.ch||["closed","errored"].includes(MP.ch.state)){mpSub(MP.g.id);return}
 try{await mpCall("sync",{game_id:MP.g.id})}catch(e){if(e.code=="not_found"){mpLeave()}}}

/* ---------- state from the server ---------- */
function mpSet(g,sn){if(!g)return;if(sn)MP.skew=Date.parse(sn)-Date.now();const o=MP.g,same=o&&o.id==g.id;
 if(same&&(g.ply<o.ply||(g.ply==o.ply&&Date.parse(g.updated_at)<Date.parse(o.updated_at))))return; // older than what we have
 if(!same){MP.g=g;MP.pmq=[];MP.psel=null;MP.sel=null;MP.leg=[];MP.vp=null;MP.pend=null;MP.dr.a=[];MP.dr.c={};MP.flip=mpColor()=="b";MP.opOn=null;mpSub(g.id);mpPeople(g);mpRender();return}
 MP.g=g;
 if(g.ply==o.ply+1){const u=g.moves[g.moves.length-1],t=new Chess(o.fen),r=t.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});
  if(r&&MP.pend!==u){MP.anim=mvAnim(r);sfxMove(r,t)}MP.vp=null}
 if(MP.pend&&g.ply!=o.ply)MP.pend=null;
 if(o.status=="waiting"&&g.status=="active"){mpPeople(g);sfx("start");toast("♟ "+(mpColor()=="w"?g.black_name:g.white_name)+" joined — you play "+(mpColor()=="w"?"White":"Black"))}
 const oc=mpColor()=="w"?"b":"w";
 if(g.status=="active"&&g.draw_offer==oc&&o.draw_offer!=oc){toast("½ Your opponent offers a draw");sfx("premove")}
 if(o.draw_offer==mpColor()&&!g.draw_offer&&g.status=="active"&&g.ply==o.ply)toast("Draw offer declined");
 if(g.rematch_offer==oc&&o.rematch_offer!=oc)toast("↻ Your opponent wants a rematch");
 if(o.rematch_offer==mpColor()&&!g.rematch_offer&&!g.rematch_id)toast("Rematch declined");
 if(o.status=="active"&&g.status!="active"){mpClearPre();mpEnded(g)}
 if(g.rematch_id&&!o.rematch_id){toast("↻ Rematch starting…");mpOpenGame(g.rematch_id);return}
 mpRender();if(MP.pmq.length&&mpCanMove())setTimeout(mpRunPre,40)}
async function mpPeople(g){const ids=[g.white_id,g.black_id,g.creator_id].filter(Boolean);if(!ids.length)return;
 const{data}=await ON.sb.from("profiles").select("id,username,avatar,country,kind,player_stats(rating)").in("id",ids);
 (data||[]).forEach(p=>{const s=Array.isArray(p.player_stats)?p.player_stats[0]:p.player_stats;MP.ppl[p.id]={n:p.username,av:p.avatar,fl:p.country,k:p.kind,r:s?s.rating:null}});mpRender()}
async function mpOpenGame(id){try{const d=await mpCall("sync",{game_id:id});if(d&&d.game&&(!MP.g||MP.g.id!=d.game.id))mpSet(d.game,d.server_now)}catch(e){toast(e.message)}}
function mpLeave(){mpUnsub();MP.g=null;MP.pmq=[];MP.psel=null;MP.pend=null;MP.vp=null;if(vw=="online")mpRender();mpLoadList()}

/* ---------- Realtime: confirmed game rows + who is connected ---------- */
function mpUnsub(){if(MP.ch){try{ON.sb.removeChannel(MP.ch)}catch(e){}MP.ch=null}}
function mpSub(id){mpUnsub();if(!ON.sb||!ON.user)return;
 const ch=ON.sb.channel("game-"+id,{config:{presence:{key:ON.user.id}}});
 ch.on("postgres_changes",{event:"UPDATE",schema:"public",table:"games",filter:"id=eq."+id},p=>{if(p.new&&p.new.id)mpSet(p.new)})
  .on("presence",{event:"sync"},()=>{const g=MP.g;if(!g)return;const o=mpColor()=="w"?g.black_id:g.white_id,st=ch.presenceState(),on=!!(o&&st[o]);if(on!==MP.opOn){const was=MP.opOn;MP.opOn=on;if(was===true&&!on&&mpLive())toast("Your opponent disconnected");if(was===false&&on&&mpLive())toast("Your opponent is back");mpRender()}})
  .subscribe(s=>{if(s=="SUBSCRIBED"){ch.track({at:Date.now()});mpSync()}});
 MP.ch=ch}
addEventListener("online",()=>{mpSync()});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)mpSync()});
setInterval(()=>{if(mpLive()||(MP.g&&MP.g.status=="waiting"))mpSync()},20000);   // safety net for missed events

/* ---------- clocks ---------- */
function mpClockMs(c){const g=MP.g;if(!g||!g.time_base)return null;let ms=+(c=="w"?g.white_ms:g.black_ms);
 if(g.status=="active"&&g.ply>=2&&mpTurn()==c)ms-=Date.now()+MP.skew-Date.parse(g.last_move_at);return Math.max(0,ms)}
function mpFmt(ms){if(ms==null)return"";const s=ms/1000;if(s<20)return s.toFixed(1);const m=Math.floor(s/60),r=Math.floor(s%60);return m+":"+String(r).padStart(2,"0")}
function mpTick(){const g=MP.g;if(!g||vw!="online"&&!mpLive())return;
 ["w","b"].forEach(c=>{const el=mpEl("mpclk"+c);if(!el)return;const ms=mpClockMs(c);el.textContent=mpFmt(ms);el.classList.toggle("on",g.status=="active"&&g.ply>=2&&mpTurn()==c);el.classList.toggle("low",ms!=null&&ms<20000)});
 if(g.status=="active"&&g.time_base&&g.ply>=2&&mpClockMs(mpTurn())<=0&&Date.now()-MP.claimAt>3000){MP.claimAt=Date.now();mpCall("claim_timeout",{game_id:g.id}).catch(()=>{})}
 const cl=mpEl("mpclaim");if(cl)cl.innerHTML=mpClaimHTML()}
MP.tick=setInterval(mpTick,200);
function mpClaimHTML(){const g=MP.g;if(!mpLive()||g.time_base||MP.opOn!==false||mpTurn()==mpColor())return"";
 const left=300000-(Date.now()+MP.skew-Date.parse(g.last_move_at));
 return left>0?'<small class="mu">Your opponent left. If they don’t come back, you can claim the win in '+mpFmt(left).replace(/\.\d$/,"")+".</small>":'<button class="btn btn2" data-m="abandon">🏆 Claim the win (opponent left)</button>'}

/* ---------- moving ---------- */
function mpDispFen(){const g=MP.g;if(MP.vp!=null)return mpFenAt(MP.vp);return MP.pend?MP.optFen:g.fen}
function mpFenAt(p){const g=MP.g,t=new Chess(g.start_fen);for(let i=0;i<p&&i<g.moves.length;i++){const u=g.moves[i];t.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})}return t.fen()}
const mpCanMove=()=>mpLive()&&MP.vp==null&&!MP.pend&&mpTurn()==mpColor();
/* ---------- premoves: queue up to 5 moves while waiting; each is played the moment it
   becomes your turn, if it is legal then (otherwise the whole queue is cancelled). ---------- */
MP.pmq=[];MP.psel=null;
const mpCanPre=()=>mpLive()&&MP.vp==null&&!!mpColor()&&(!!MP.pend||mpTurn()!=mpColor());
function mpOwnSq(s){const p=new Chess(mpDispFen()).get(s);return(p&&p.color==mpColor())||MP.pmq.some(x=>x.to==s)}
function mpAddPre(f,t){if(f==t||MP.pmq.length>=5)return;MP.pmq.push({from:f,to:t});sfx("premove")}
function mpClearPre(){if(!MP.pmq.length&&!MP.psel)return false;MP.pmq=[];MP.psel=null;return true}
function mpPreClick(s){if(MP.psel&&s!=MP.psel){mpAddPre(MP.psel,s);MP.psel=null}else if(MP.psel==s)MP.psel=null;else if(mpOwnSq(s))MP.psel=s;else mpClearPre();mpRender()}
function mpRunPre(){const p=MP.pmq.shift();MP.psel=null;if(!p||!mpCanMove()){MP.pmq=[];return mpRender()}
 const m=new Chess(MP.g.fen).moves({verbose:true}).filter(x=>x.from==p.from&&x.to==p.to);
 if(!m.length){MP.pmq=[];sfx("illegal");return mpRender()}mpPlay(m.find(x=>!x.promotion||x.promotion=="q"))}
function mpClick(s){if(!mpCanMove()){if(mpCanPre())return mpPreClick(s);if(MP.vp!=null){MP.vp=null;mpRender()}return}const t=new Chess(MP.g.fen),m=MP.leg.filter(x=>x.to==s);
 MP.psel=null;if(MP.sel&&m.length)return mpTry(m);const p=t.get(s);if(p&&p.color==mpColor()&&MP.sel!=s){MP.sel=s;MP.leg=t.moves({square:s,verbose:true})}else{MP.sel=null;MP.leg=[]}mpRender()}
function mpTry(m,nan){if(m[0].promotion)return promoPick(mpEl("onb"),m[0].to,m[0].color,MP.flip,t=>{if(!t){MP.sel=null;MP.leg=[];return mpRender()}mpPlay(m.find(x=>x.promotion==t),nan)});mpPlay(m[0],nan)}
async function mpPlay(mv,nan){const g=MP.g,t=new Chess(g.fen),r=t.move({from:mv.from,to:mv.to,promotion:mv.promotion});if(!r)return;
 const u=r.from+r.to+(r.promotion||"");MP.pend=u;MP.optFen=t.fen();MP.optLm={from:r.from,to:r.to};MP.sel=null;MP.leg=[];MP.anim=nan?null:mvAnim(r);sfxMove(r,t);mpRender();
 try{await mpCall("move",{game_id:g.id,ply:g.ply,uci:u})}catch(e){MP.pmq=[];if(MP.pend==u){MP.pend=null;mpRender()}if(e.code!="stale")toast("⚠ "+e.message)}}

/* ---------- game end ---------- */
function mpEnded(g){const res=mpRes(g);if(g.status=="finished"){sfxEnd(g.reason=="checkmate"?"mate":g.reason=="stalemate"?"stalemate":"over",res);mpArchive(g);histAfterGame()}
 if(MP.popped[g.id])return;MP.popped[g.id]=1;setTimeout(()=>mpPopup(g),g.reason=="checkmate"?700:250)}
function mpDeltaHTML(g){const c=mpColor();if(!g.rated||!c)return"";const d=c=="w"?g.white_delta:g.black_delta,r0=c=="w"?g.white_rating:g.black_rating;if(d==null)return"";
 return'<p class="rd">Rating <b>'+(r0+d)+'</b> <span class="'+(d>=0?"zok":"zbad")+'">'+(d>=0?"+":"")+d+"</span></p>"}
function mpPopup(g){if(!MP.g||MP.g.id!=g.id||vw!="online")return;const o=document.createElement("div");o.className="zpop";o.id="mpgo";const res=mpRes(g);
 o.innerHTML='<div class="zpc"><div style="font-size:42px">'+(g.status=="aborted"?"✋":res=="w"?"🏆":res=="l"?"🏳":"🤝")+"</div><h2>"+esc(mpResultText(g))+"</h2>"+mpDeltaHTML(g)+
  (g.status=="finished"?'<button class="btn" data-m="rematch">↻ Rematch</button><button class="btn btn2" data-m="review">📈 Game Review</button>':"")+'<button class="btn btn2" data-m="close">Close</button></div>';
 o.onclick=e=>{const b=e.target.closest("[data-m]");if(e.target==o||b){o.remove();if(b&&b.dataset.m!="close")mpAct(b.dataset.m)}};document.body.appendChild(o)}
// Finished games go into the local Game Archive too, so the existing Game Review works on them.
function mpArchive(g){if(MP.saved[g.id]||g.status!="finished")return;if(arcFromOnline(g,mpColor()))MP.saved[g.id]=1}

/* ---------- actions ---------- */
async function mpAct(k,el){if(MP.busy&&k!="close")return;const g=MP.g;MP.busy=true;
 try{
  if(k=="create"){const[b,i]=MP.tc.split(",").map(Number);await mpCall("create",{color:MP.col,base:b||null,inc:i||0})}
  else if(k=="join"){const c=(mpEl("mpcode").value||"").trim();if(!c){mpMsg("Enter the 6-character code your friend sent you.");return}await mpJoin(c)}
  else if(k=="abort"){if(g.status=="active"||confirm("Cancel this invitation?"))await mpCall("abort",{game_id:g.id})}
  else if(k=="resign"){if(confirm("Resign this game?"))await mpCall("resign",{game_id:g.id})}
  else if(k=="draw")await mpCall("offer_draw",{game_id:g.id}).then(()=>toast("Draw offered"));
  else if(k=="dyes")await mpCall("accept_draw",{game_id:g.id});
  else if(k=="dno")await mpCall("decline_draw",{game_id:g.id});
  else if(k=="abandon")await mpCall("claim_abandon",{game_id:g.id});
  else if(k=="rematch")await mpCall("rematch",{game_id:g.id});
  else if(k=="rno")await mpCall("decline_rematch",{game_id:g.id});
  else if(k=="lobby"){mpLeave()}
  else if(k=="open")await mpOpenGame(el.dataset.id);
  else if(k=="review"){const id=arcFromOnline(g,mpColor());if(!id)return toast("This game has no moves to review");AR.sel=id;arcReview()}
  else if(k=="analyse")anaFromGame(g.start_fen,g.sans,null,[],false);
  else if(k=="flip"){MP.flip=!MP.flip;mpRender()}
  else if(k=="copy"||k=="copyl"){const t=k=="copy"?g.code:mpInvite(g.code);try{await navigator.clipboard.writeText(t);toast(k=="copy"?"Code copied":"Invitation link copied")}catch(e){prompt("Copy this:",t)}}
  else if(k=="share"){try{await navigator.share({title:"MateIQ",text:"Play chess with me on MateIQ! Code: "+g.code,url:mpInvite(g.code)})}catch(e){}}
  else if(k=="login")auShow("login");else if(k=="guest")auShow("welcome");
 }catch(e){if(k=="join")mpMsg(e.message);else toast("⚠ "+e.message)}finally{MP.busy=false}}
async function mpJoin(code){mpMsg("Joining…");const d=await mpCall("join",{code});mpMsg("");if(d&&d.game&&vw!="online")show("online");return d}
function mpMsg(t){const m=mpEl("mpmsg");if(m)m.textContent=t||""}
async function mpLoadList(){if(!ON.user||!ON.sb)return;const u=ON.user.id;
 const{data}=await ON.sb.from("games").select("id,code,status,white_id,black_id,white_name,black_name,creator_id,time_base,time_inc,updated_at").in("status",["active","waiting"]).or("white_id.eq."+u+",black_id.eq."+u+",creator_id.eq."+u).order("updated_at",{ascending:false}).limit(10);
 MP.list=data||[];if(vw=="online"&&!MP.g)mpRender();mpNavDot();
 // resume automatically: keep listening to a running game so clocks and claims stay correct
 if(!MP.g){const a=MP.list.find(x=>x.status=="active")||MP.list.find(x=>x.status=="waiting"&&x.creator_id==u);if(a)mpOpenGame(a.id)}}
function mpNavDot(){const b=document.querySelector('#top nav [data-v="play"]');if(b)b.classList.toggle("live",mpLive()||(MP.g&&MP.g.status=="waiting"))}

/* ---------- rendering ---------- */
function mpOpen(){if(!MP.inited){MP.inited=true;attachBoard(mpEl("onb"),{click:mpClick,draw:MP.dr,redraw:()=>mpRender(),
  canDrag:s=>{if(!mpCanMove())return mpCanPre()&&new Chess(mpDispFen()).get(s)!=null&&mpOwnSq(s);const p=new Chess(MP.g.fen).get(s);return!!p&&p.color==mpColor()},
  drop:(f,s)=>{if(!mpCanMove()){if(mpCanPre()){mpAddPre(f,s);MP.psel=null;mpRender()}return}const m=new Chess(MP.g.fen).moves({square:f,verbose:true}).filter(x=>x.to==s);if(!m.length){MP.sel=null;MP.leg=[];return mpRender()}mpTry(m,true)}})}
 if(typeof viewIn=="function")viewIn(mpEl("onlob"));mpRender();if(ON.user){mpLoadList();histRecent()}}
function mpBar(c,X){const g=MP.g,id=g&&(c=="w"?g.white_id:g.black_id),p=id&&MP.ppl[id],nm=g?(c=="w"?g.white_name:g.black_name):null,me=c==mpColor();
 const name=nm||(g&&g.status=="waiting"?"Waiting for opponent…":c=="w"?"White":"Black");
 const tag=p?(p.k=="guest"?'<span class="rt">Guest</span>':p.r!=null?'<span class="rt">('+p.r+")</span>":""):"";
 const dot=g&&g.status=="active"&&!me&&MP.opOn!=null?'<i class="mpdot'+(MP.opOn?" on":"")+'" title="'+(MP.opOn?"Connected":"Disconnected")+'"></i>':"";
 return avHTML(p?p.av:(nm?"🙂":"⌛"))+'<div class="pi"><div class="pn"><b>'+esc(name)+"</b>"+(me?' <span class="mu">(you)</span>':"")+tag+(p&&p.fl?flagHTML(p.fl):"")+dot+"</div>"+(g&&X&&g.status!="waiting"?'<div class="cp">'+capHTML(X,c,g.start_fen||SFEN)+"</div>":"")+"</div>"+(g&&g.time_base?'<span class="clk" id="mpclk'+c+'"></span>':"")}
/* Only touch the DOM when the markup really changed: rebuilding the side panel on every
   update reset the move list's scroll position and made it jump after each move. */
function mpPut(el,h){if(!el||el._mpH===h&&el.innerHTML!=="")return false;el._mpH=h;el.innerHTML=h;return true}
function mpRender(){if(vw!="online"){mpNavDot();return}const g=MP.g,el=mpEl("onb");if(!el)return;
 const lob=!g||!ON.user;mpEl("onl").classList.toggle("lob",lob);
 if(lob){const f=document.activeElement&&document.activeElement.id=="mpcode",cv=f?document.activeElement.value:null;mpEl("onlob").innerHTML=mpLobbyHTML();
  if(f){const i=mpEl("mpcode");i.value=cv;i.focus()}mpNavDot();return}
 const F=g?mpDispFen():SFEN,t=new Chess(F),A=MP.anim;MP.anim=null;
 let lm=null;if(g){if(MP.pend&&MP.vp==null)lm=MP.optLm;else{const n=MP.vp==null?g.moves.length:MP.vp,u=n?g.moves[n-1]:null;if(u)lm={from:u.slice(0,2),to:u.slice(2,4)}}}
 el.innerHTML=boardHTML({B:t.board(),flip:MP.flip,lm,sel:MP.sel||MP.psel,dots:MP.sel?MP.leg:[],pm:MP.pmq.flatMap(p=>[p.from,p.to]),hl:MP.dr.c,ck:ckSq(t)})+arrowSVG(MP.dr.a,MP.flip);doAnim(A,"onb",MP.flip);
 const top=MP.flip?"w":"b";mpPut(mpEl("mpt"),mpBar(top,t));mpPut(mpEl("mpb"),mpBar(top=="w"?"b":"w",t));
 const ov=mpEl("mpmv"),osc=ov?ov.scrollTop:0;if(mpPut(mpEl("onls"),mpPanel())){const mv=mpEl("mpmv");if(mv){mv.scrollTop=osc;scrollCur(mv)}}mpTick();mpNavDot();if(typeof soGameChat=="function")soGameChat()}
function mpPanel(){const g=MP.g,h='<div class="hd"><span>🌐</span>Online'+(g?' <small class="mu" style="margin-left:auto;font-size:13px">'+mpTcText(g)+"</small>":"")+"</div>";
 if(g.status=="waiting")return h+mpWaitHTML();
 return h+mpGameHTML()}
/* Lobby: a full-width page — create a game, join one, resume, recent results. */
const MP_TCN={"0,0":["∞","Casual","No clock"],"60,0":["1 min","Bullet",""],"180,2":["3 | 2","Blitz",""],"300,0":["5 min","Blitz",""],"600,0":["10 min","Rapid",""],"900,10":["15 | 10","Rapid",""],"1800,0":["30 min","Classical",""]};
function mpLobbyHTML(){
 const hero='<div class="olh"><div class="olic">🌐</div><div><h1>Play online</h1><p>Challenge a friend in real time. Share a code or a link — every move is checked by the server.</p></div>'+
  (ON.user&&ON.profile?'<div class="olme">'+avHTML(P.av,P.img)+'<div><b>'+esc(ON.profile.username)+"</b><small>"+(myRating()!=null?"Rating "+myRating():onIsGuest()?"Guest · unrated":"Unrated")+"</small></div></div>":"")+"</div>";
 if(!ON.user)return hero+'<div class="olc olcta"><div class="olbig">♞</div><h2>Log in to play online</h2><p class="mu">Create an account to get a rating and keep your game history — or jump straight in as a guest.</p><div class="olbtns"><button class="btn" data-m="login">Log in</button><button class="btn btn2" data-m="guest">Create account or play as guest</button></div></div>';
 const col=[["w",pcs("w","k","pc"),"White"],["r",'<span class="olrnd">'+pcs("w","k","pc")+pcs("b","k","pc")+"</span>","Random"],["b",pcs("b","k","pc"),"Black"]]
  .map(([v,i,l])=>'<button data-mcol="'+v+'" class="'+(MP.col==v?"on":"")+'" aria-pressed="'+(MP.col==v)+'">'+i+"<span>"+l+"</span></button>").join("");
 const tc=MP_TC.map(([v])=>{const n=MP_TCN[v];return'<button data-mtc="'+v+'" class="'+(MP.tc==v?"on":"")+'" aria-pressed="'+(MP.tc==v)+'"><b>'+n[0]+"</b><small>"+n[1]+"</small></button>"}).join("");
 const L=MP.list.filter(x=>x.status=="active"),R=(typeof HIST!="undefined"?HIST.recent:[])||[];
 return hero+'<div class="olg">'+
  '<section class="olc"><h2>✚ Create a game</h2><p class="mu olsub">Pick your side and the clock, then send the invite.</p>'+
   '<div class="ollab">Play as</div><div class="olcol">'+col+'</div><div class="ollab">Time control</div><div class="oltc">'+tc+"</div>"+
   '<button class="btn olgo" data-m="create">Create game &amp; get invite link</button></section>'+
  '<section class="olc"><h2>🔑 Join a game</h2><p class="mu olsub">Type the 6-character code your friend sent you — or just open their invitation link.</p>'+
   '<div class="oljoin"><input class="inp" id="mpcode" maxlength="6" placeholder="K7QF2M" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Game code" value="'+esc(MP.join)+'"><button class="btn" data-m="join">Join game</button></div><div class="olmsg" id="mpmsg" role="status"></div>'+
   '<div class="olnote">'+(onIsGuest()?"🕒 Guest games are unrated and aren’t kept on a profile. <button class=\"lnk\" style=\"margin:0\" data-m=\"guest\">Create an account</button> to get a rating.":"🛡 Games between two registered players are rated. The engine is switched off while you play.")+"</div></section></div>"+
  (L.length?'<section class="olc olsec"><h2>▶ Games in progress</h2><div class="olrows">'+L.map(x=>{const op=x.white_id==ON.user.id?x.black_name:x.white_name,me=x.white_id==ON.user.id?"w":"b";return'<div class="olrow"><span class="olpc">'+pcs(me,"k","pc")+'</span><span class="olw">vs <b>'+esc(op||"?")+'</b><small>'+mpTcText(x)+'</small></span><button class="btn" data-m="open" data-id="'+x.id+'">Resume</button></div>'}).join("")+"</div></section>":"")+
  (R.length?'<section class="olc olsec"><h2>🕘 Recent games <button class="lnk olall" data-v="profile">See all</button></h2><div class="olrows">'+R.map(histRowHTML).join("")+"</div></section>":"")}
function mpWaitHTML(){const g=MP.g,c=g.creator_color=="w"?"White":g.creator_color=="b"?"Black":"a random colour";
 return'<div class="sec mpwait"><div class="mpspin"></div><p><b>Waiting for your friend to join…</b></p><p class="mu" style="font-size:13px">Send them this code or link. You’ll play '+c+" · "+mpTcText(g)+'.</p>'+
 '<div class="mpcode" title="Game code">'+esc(g.code)+'</div><div class="ctl wrap" style="padding:0"><button data-m="copy">📋 Copy code</button><button data-m="copyl">🔗 Copy link</button>'+(navigator.share?'<button data-m="share">📤 Share</button>':"")+'</div>'+
 '<input class="inp mplink" readonly value="'+esc(mpInvite(g.code))+'" onclick="this.select()"><small class="mu">Invitations expire after 24 hours.</small><button class="btn btn2" data-m="abort">Cancel invitation</button></div>'}
function mpGameHTML(){const g=MP.g,c=mpColor(),oc=c=="w"?"b":"w",act=g.status=="active",my=mpTurn()==c;
 let st;if(act)st=MP.pend?"Sending your move…":my?"Your turn"+(new Chess(g.fen).in_check()?" — you’re in check!":""):"Waiting for your opponent’s move";else st=mpResultText(g);
 let s='<div class="sec mpst'+(act&&my&&!MP.pend?" my":"")+'"><b>'+esc(st)+"</b>"+(!act?mpDeltaHTML(g):"")+(act&&MP.opOn===false?'<small class="mu" style="display:block">● Opponent disconnected — waiting for them to reconnect</small>':"")+'<div id="mpclaim">'+mpClaimHTML()+"</div></div>";
 if(act&&g.draw_offer==oc)s+='<div class="sec mpoff"><b>½ Your opponent offers a draw</b><div class="ctl wrap" style="padding:8px 0 0"><button data-m="dyes">✔ Accept</button><button data-m="dno">✕ Decline</button></div></div>';
 if(act&&g.draw_offer==c)s+='<div class="sec mpoff"><small>Draw offered — waiting for your opponent’s answer.</small></div>';
 s+='<div class="sec">'+pieceCountHTML(new Chess(mpDispFen()),MP.flip?"w":"b")+"</div>";
 s+='<div id="mpmv" class="mv mpmv">'+(g.sans.length?mlist(g.sans.map(x=>({san:x})),g.start_fen,MP.vp==null?g.sans.length:MP.vp,"data-mp"):'<small class="mu" style="padding:12px;display:block">'+(c=="w"?"You have White — make the first move.":"Your opponent has White and moves first.")+"</small>")+"</div>";
 s+='<div class="ctl"><button data-mn="s" title="First move">⏮</button><button data-mn="-" title="Previous move">◀</button><button data-mn="+" title="Next move">▶</button><button data-mn="e" title="Live position">⏭</button><button data-m="flip" title="Flip board">⇅</button></div>';
 if(act&&c)s+='<div class="ctl wrap">'+(g.ply<2?'<button data-m="abort">✕ Abort</button>':'<button data-m="draw"'+(g.draw_offer?" disabled":"")+'>½ Offer draw</button>')+'<button data-m="resign">⚑ Resign</button></div>';
 if(!act){s+='<div class="sec">';
  if(g.status=="finished"&&c){if(g.rematch_offer==oc)s+='<p style="margin:0 0 4px"><b>↻ Your opponent wants a rematch</b></p><button class="btn" data-m="rematch">Accept rematch</button><button class="btn btn2" data-m="rno">Decline</button>';
   else if(g.rematch_offer==c)s+='<p class="mu" style="margin:0">Rematch offered — waiting for your opponent…</p>';else s+='<button class="btn" data-m="rematch">↻ Rematch</button>'}
  if(g.status=="finished"&&g.sans.length)s+='<button class="btn btn2" data-m="review">📈 Game Review</button><button class="btn btn2" data-m="analyse">🔍 Analyse on the board</button>';
  s+='<button class="btn btn2" data-m="lobby">✚ New online game</button></div>'}
 return s}
mpEl("onlob").addEventListener("click",e=>mpPanelClick(e));mpEl("onlob").addEventListener("keydown",e=>{if(e.key=="Enter"&&e.target.id=="mpcode"){e.preventDefault();mpAct("join")}});
mpEl("onlob").addEventListener("input",e=>{if(e.target.id=="mpcode"){const i=e.target,p=i.selectionStart;i.value=i.value.toUpperCase().replace(/[^A-Z0-9]/g,"");try{i.setSelectionRange(p,p)}catch(x){}}});
mpEl("onls").addEventListener("click",e=>mpPanelClick(e));
function mpPanelClick(e){const t=e.target,b=t.closest("[data-m]");if(t.closest("[data-hg]"))return;
 const tc=t.closest("[data-mtc]");if(tc){MP.tc=tc.dataset.mtc;mpSave();return mpRender()}const cl=t.closest("[data-mcol]");if(cl){MP.col=cl.dataset.mcol;mpSave();return mpRender()}
 const mv=t.closest("[data-mp]");if(mv&&MP.g){const p=+mv.dataset.mp;MP.vp=p>=MP.g.sans.length?null:p;MP.sel=null;MP.leg=[];return mpRender()}
 const nv=t.closest("[data-mn]");if(nv&&MP.g)return mpNav(nv.dataset.mn);
 if(b&&!b.disabled)mpAct(b.dataset.m,b)}
mpEl("onls").addEventListener("keydown",e=>{if(e.key=="Enter"&&e.target.id=="mpcode"){e.preventDefault();mpAct("join")}});
function mpNav(k){const n=MP.g.sans.length;let p=MP.vp==null?n:MP.vp;p=k=="s"?0:k=="e"?n:k=="-"?Math.max(0,p-1):Math.min(n,p+1);MP.vp=p>=n?null:p;MP.sel=null;MP.leg=[];mpRender()}
addEventListener("keydown",e=>{if(vw!="online"||!MP.g||/INPUT|SELECT|TEXTAREA/.test((document.activeElement||{}).tagName||"")||e.ctrlKey||e.metaKey)return;
 if(e.key=="Escape"){mpClearPre();MP.sel=null;MP.leg=[];MP.dr.a=[];MP.dr.c={};return mpRender()}
 const k={ArrowLeft:"-",ArrowRight:"+",ArrowUp:"s",Home:"s",ArrowDown:"e",End:"e"}[e.key];if(k){e.preventDefault();mpNav(k)}else if(e.key=="f"||e.key=="F")mpAct("flip")});

/* ---------- fairness: no engine while you play online ---------- */
const MP_ENGINE_VIEWS=["analysis","bots","openings","endgames"];
const _mpShow=show;
show=function(v){if(mpLive()&&MP_ENGINE_VIEWS.includes(v)){toast("🔒 "+({analysis:"The analysis board",bots:"Bot games",openings:"The opening explorer",endgames:"The endgame trainer"}[v])+" "+(v=="bots"?"are":"is")+" locked while your online game is running");if(vw!="online")_mpShow("online");return}_mpShow(v)};

/* ---------- accounts ---------- */
onWatch(ev=>{
 if(!ON.user){mpUnsub();MP.g=null;MP.list=[];if(vw=="online")mpRender();mpNavDot();
  if(MP.join)setTimeout(()=>{if(!ON.user)auMsg("You’ve been invited to an online game (code "+MP.join+"). Log in, create an account or continue as a guest to join.",true)},50);return}
 if(ev=="SIGNED_IN"||ev=="INITIAL_SESSION"||ev=="READY"){
  if(MP.join){const c=MP.join;MP.join="";show("online");mpJoin(c).catch(e=>{toast("⚠ "+e.message);MP.join=c;mpRender();mpMsg(e.message)})}
  else mpLoadList()}
 if(vw=="online")mpRender()});
