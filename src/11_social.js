/* ===================== SOCIAL: PLAYERS ONLINE, LIVE CHAT PAGE, IN-GAME CHAT, FEEDBACK ===================== */
/* Presence (who is online) uses a Realtime presence channel; names and ratings are always read
   from the database by user id, so nobody can appear under someone else's name.
   Chat messages are stored in public.chat_messages: the database stamps the sender and enforces
   who may read or post (lobby: everyone signed in; game chat: only the two players). */
const SO={pres:null,people:{},prof:{},chat:null,lob:[],lobLoaded:false,game:{},open:false,unread:0,live:null,
 muted:lsGet("chatmute",[]),mutedN:lsGet("chatmuten",{}),pT:0};
const soEl=id=>document.getElementById(id);
const soTime=t=>new Date(t).toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit"});

/* ---------- presence ---------- */
function soStart(){soStop();if(!ON.user||!ON.sb)return;
 const p=ON.sb.channel("mateiq-online",{config:{presence:{key:ON.user.id}}});
 p.on("presence",{event:"sync"},()=>{SO.people=p.presenceState();soProfiles()}).subscribe(s=>{if(s=="SUBSCRIBED")soTrack(true)});SO.pres=p;
 const c=ON.sb.channel("mateiq-chat").on("postgres_changes",{event:"INSERT",schema:"public",table:"chat_messages"},x=>soIncoming(x.new)).on("postgres_changes",{event:"DELETE",schema:"public",table:"chat_messages"},x=>soRemoved(x.old&&x.old.id)).subscribe();SO.chat=c;
 soBtn()}
function soStop(){[SO.pres,SO.chat].forEach(c=>{if(c)try{ON.sb.removeChannel(c)}catch(e){}});SO.pres=SO.chat=null;SO.people={};SO.lob=[];SO.lobLoaded=false;SO.game={};SO.unread=0;soNavBadge()}
function soTrack(force){const g=typeof mpLive=="function"&&mpLive()?1:0;if(!SO.pres||(!force&&g===SO.live))return;SO.live=g;SO.pres.track({g,at:Date.now()})}
setInterval(()=>soTrack(false),3000);
async function soProfiles(){const ids=Object.keys(SO.people).filter(id=>/^[0-9a-f-]{36}$/i.test(id)&&!SO.prof[id]);
 if(ids.length){clearTimeout(SO.pT);await new Promise(r=>SO.pT=setTimeout(r,250));
  const{data}=await profQ("id,username,avatar,country,kind,player_stats(rating)",q=>q.in("id",ids.slice(0,200)));
  (data||[]).forEach(p=>{const s=Array.isArray(p.player_stats)?p.player_stats[0]:p.player_stats;SO.prof[p.id]={n:p.username,av:p.avatar,im:profImg(p),fl:p.country,k:p.kind,ro:p.role,r:s?s.rating:null}})}
 soBtn();if(SO.open)soPeopleRender();if(vw=="chat")chatSide()}
function soOnline(){return Object.keys(SO.people).filter(id=>SO.prof[id]).map(id=>Object.assign({id,g:(SO.people[id][0]||{}).g},SO.prof[id]))
 .sort((a,b)=>(a.id==ON.user.id?-1:b.id==ON.user.id?1:0)||(a.k=="guest")-(b.k=="guest")||(b.r||0)-(a.r||0))}
function soBtn(){const b=soEl("onlc"),c=soEl("chatbtn");if(!b)return;if(!ON.user){b.hidden=true;if(c)c.hidden=true;return}b.hidden=false;const n=soOnline().length||1;
 b.innerHTML='<i class="sodot"></i><b>'+n+'</b><span class="sol">online</span>';b.title=n+" player"+(n==1?"":"s")+" online";
 if(c){c.hidden=false;c.classList.toggle("on",!!SO.chOpen);c.innerHTML='<span class="chi">💬</span><span class="sol">Chat</span>'+(SO.unread?'<em class="sounr">'+(SO.unread>9?"9+":SO.unread)+"</em>":"");
  c.title=SO.unread?SO.unread+" new message"+(SO.unread==1?"":"s")+" in the live chat":"Live chat"}}
function soPeopleListHTML(L){return'<div class="soppl">'+(L.length?L.map(p=>'<div class="sop">'+avHTML(p.id==ON.user.id?P.av:p.av,p.id==ON.user.id?P.img:p.im)+'<div class="sopn"><span><button class="lnk hop" data-pu="'+p.id+'">'+esc(p.n)+"</button>"+roleBadge(p.ro)+(p.id==ON.user.id?' <span class="mu">(you)</span>':"")+(p.fl?" "+flagHTML(p.fl):"")+'</span><small>'+(p.k=="guest"?"Guest":p.r!=null?"Rating "+p.r:"")+"</small></div>"+
  '<span class="sost'+(p.g?" ig":"")+'">'+(p.g?"♟ In a game":"● Online")+"</span>"+(SO.muted.includes(p.id)&&p.id!=ON.user.id?'<button class="sbtn" data-unmute="'+p.id+'" title="Show their chat messages again">Unmute</button>':"")+"</div>").join(""):'<p class="mu" style="padding:0 6px">Nobody else is online right now.</p>')+"</div>"}
function soPeopleRender(){const L=soOnline();
 soEl("sopeople").innerHTML='<div class="sohd">'+L.length+" player"+(L.length==1?"":"s")+" online now</div>"+soPeopleListHTML(L)+
  '<div class="sofoot"><button class="btn btn2" data-v="online">🌐 Play a friend online</button></div>'}

/* ---------- chat messages ---------- */
async function soLoadLobby(){if(SO.lobLoaded||!ON.user)return;SO.lobLoaded=true;
 const{data,error}=await ON.sb.from("chat_messages").select("id,game_id,sender_id,sender_name,sender_kind,sender_role,body,created_at").is("game_id",null).order("created_at",{ascending:false}).limit(80);
 if(error){SO.lobLoaded=false;return}soMerge(SO.lob,(data||[]).reverse());soPaint("lobby")}
async function soLoadGame(id){if(!ON.user||SO.game[id])return;SO.game[id]=[];
 const{data}=await ON.sb.from("chat_messages").select("id,game_id,sender_id,sender_name,sender_kind,sender_role,body,created_at").eq("game_id",id).order("created_at",{ascending:true}).limit(200);
 soMerge(SO.game[id],data||[]);soPaint(id)}
function soMerge(arr,rows){const have=new Set(arr.map(m=>m.id));rows.forEach(m=>{if(!have.has(m.id)){arr.push(m);have.add(m.id)}});arr.sort((a,b)=>a.id-b.id);if(arr.length>300)arr.splice(0,arr.length-300)}
function soIncoming(m){if(!m||!m.id)return;const mine=ON.user&&m.sender_id==ON.user.id;
 if(!m.game_id){soMerge(SO.lob,[m]);soPaint("lobby");
  if(!mine&&vw!="chat"&&!SO.chOpen&&!SO.muted.includes(m.sender_id)){SO.unread++;soNavBadge();soBtn()}return}
 if(!SO.game[m.game_id])SO.game[m.game_id]=[];soMerge(SO.game[m.game_id],[m]);soPaint(m.game_id);
 if(!mine&&!SO.muted.includes(m.sender_id)){if(vw!="online")toast("💬 "+m.sender_name+": "+(typeof gifUrl=="function"&&gifUrl(m.body)?"sent a GIF":m.body.slice(0,60)));else sfx("premove")}}
function soNavBadge(){const b=document.querySelector('#top nav [data-v="chat"]');if(!b)return;let e=b.querySelector(".navb");
 if(!SO.unread){if(e)e.remove();return}if(!e){e=document.createElement("em");e.className="navb";b.appendChild(e)}e.textContent=SO.unread>9?"9+":SO.unread}
function soMsgHTML(m){if(m.sender_kind=="system")return'<div class="cm cmsys"><div class="cmh"><b>📢 MateIQ</b><small>'+soTime(m.created_at)+'</small>'+(typeof stCan=="function"&&!m.game_id&&stCan("chat.delete")?'<button class="cmx" data-sdel="'+m.id+'" title="Delete">🗑</button>':"")+'</div><div class="cmb">'+esc(String(m.body).replace(/^📢\s*/,""))+"</div></div>";
 const me=ON.user&&m.sender_id==ON.user.id,mu=SO.muted.includes(m.sender_id)&&!me;
 if(mu)return'<div class="cm mu cmm"><small>Message from a player you muted</small> <button class="lnk" data-unmute="'+m.sender_id+'" style="margin:0">Unmute</button></div>';
 return'<div class="cm'+(me?" me":"")+'"><div class="cmh">'+(m.sender_id&&!me?'<button class="lnk hop" data-pu="'+m.sender_id+'">'+esc(m.sender_name)+"</button>":"<b>"+esc(me?"You":m.sender_name)+"</b>")+(m.sender_kind=="guest"?' <i class="cmg">guest</i>':"")+roleBadge(m.sender_role)+
  '<small>'+soTime(m.created_at)+"</small>"+staffMsgTools(m)+(!me&&m.sender_id?'<button class="cmx" data-mute="'+m.sender_id+'" data-mn="'+esc(m.sender_name)+'" title="Mute this player (only for you)">🔇</button>':"")+'</div><div class="cmb">'+(typeof gifUrl=="function"&&gifUrl(m.body)?gifImg(gifUrl(m.body)):esc(m.body))+"</div></div>"}
function soChatHTML(key,ph){const guestLobby=key=="lobby"&&onIsGuest();
 return'<div class="chat" data-chat="'+key+'"><div class="chl" aria-live="polite"></div>'+
  (guestLobby?'<div class="chno">Create an account to post in the live chat. <button class="lnk" style="margin:0" onclick="auLeaveGuest(\'register\')">Create account</button></div>':
  (typeof gifPickerHTML=="function"?gifPickerHTML():"")+'<form class="chf"><button type="button" class="gifb" data-gifopen title="Send a GIF" aria-label="Send a GIF">GIF</button><input class="inp" maxlength="300" autocomplete="off" placeholder="'+esc(ph||"Write a message…")+'" aria-label="Chat message"><button class="btn" type="submit" title="Send">➤</button></form>')+'<small class="cherr" role="alert"></small></div>'}
function soPaint(key){const arr=key=="lobby"?SO.lob:SO.game[key]||[];
 document.querySelectorAll('.chat[data-chat="'+key+'"] .chl').forEach(l=>{const atEnd=l.scrollHeight-l.scrollTop-l.clientHeight<60;
  l.innerHTML=arr.length?arr.map(soMsgHTML).join(""):'<p class="mu chempty">'+(key=="lobby"?"No messages yet — say hi to everyone online 👋":"Chat with your opponent here. Be nice! ♟")+"</p>";if(atEnd||!l.dataset.init){l.scrollTop=l.scrollHeight;l.dataset.init=1}})}
async function soSend(form,gif){const box=form.closest(".chat"),key=box.dataset.chat,inp=form.querySelector("input"),err=box.querySelector(".cherr"),body=gif||inp.value.trim();if(!body)return;
 const btn=form.querySelector("button");btn.disabled=true;err.textContent="";
 const{data,error}=await ON.sb.from("chat_messages").insert({game_id:key=="lobby"?null:key,body}).select("id,game_id,sender_id,sender_name,sender_kind,sender_role,body,created_at").single();btn.disabled=false;
 if(error){err.textContent=/too fast|Create an account|characters|empty|muted|banned|locked|turned off|Slow mode|suspended/i.test(error.message)?error.message:/row-level|permission/i.test(error.message)?"You can’t post here.":"Couldn’t send — check your connection.";return}
 if(!gif){inp.value="";inp.focus()}soIncoming(data)}
document.addEventListener("submit",e=>{const f=e.target.closest(".chf");if(!f)return;e.preventDefault();soSend(f)});
document.addEventListener("click",e=>{const t=e.target;
 const mu=t.closest("[data-mute]");if(mu){const id=mu.dataset.mute;if(ON.user&&id==ON.user.id)return;if(!SO.muted.includes(id))SO.muted.push(id);if(mu.dataset.mn)SO.mutedN[id]=mu.dataset.mn;soMuteSave();toast("🔇 Muted — only you stop seeing their messages");return}
 const um=t.closest("[data-unmute]");if(um){const id=um.dataset.unmute;SO.muted=SO.muted.filter(x=>x!=id);delete SO.mutedN[id];soMuteSave();toast("🔊 Unmuted");return}
 if(t.closest('[data-sot="close"]'))return soPanel(false);
 if(t.closest("[data-chx]"))return chPanel(false);
 if(t.closest("#onlc")){e.stopPropagation();return soPanel(!SO.open)}
 if(t.closest("#chatbtn")){e.stopPropagation();return chPanel(!SO.chOpen)}
 if(SO.open&&(!t.closest("#sopanel")||t.closest("[data-v],[data-pu]")))soPanel(false);
 if(SO.chOpen&&(!t.closest("#chpanel")||t.closest("[data-v],[data-pu]")))chPanel(false)});
addEventListener("keydown",e=>{if(e.key=="Escape"){if(SO.open)soPanel(false);if(SO.chOpen)chPanel(false);const f=soEl("fbpop");if(f)f.remove()}});
/* personal mutes: kept on this device only, nobody else is affected */
function soMuteSave(){lsSet("chatmute",SO.muted);lsSet("chatmuten",SO.mutedN);soRepaintAll();if(SO.open)soPeopleRender();if(vw=="chat")chatSide();if(vw=="profile"&&typeof HIST!="undefined"&&HIST.p&&typeof profRender=="function")try{profRender()}catch(e){}}
function soMutedHTML(){const L=SO.muted.filter(id=>!ON.user||id!=ON.user.id);if(!L.length)return"";
 return'<div class="somuted"><b>🔇 Muted by you · '+L.length+'</b><small class="mu">Only you stop seeing their messages.</small>'+L.map(id=>{const p=SO.prof[id];return'<span>'+esc(p?p.n:SO.mutedN[id]||"Player")+' <button class="sbtn" data-unmute="'+id+'">Unmute</button></span>'}).join("")+"</div>"}
function soRepaintAll(){soPaint("lobby");Object.keys(SO.game).forEach(soPaint)}

/* ---------- top-bar panel: players online ---------- */
function soPanel(o){SO.open=o;soEl("sopanel").hidden=!o;if(o){if(typeof acctMenu=="function")acctMenu(false);if(SO.chOpen)chPanel(false);soPeopleRender()}}

/* ---------- top-bar mini chat (separate from the players list) ---------- */
function chPanel(o){SO.chOpen=!!o;const p=soEl("chpanel");if(!p)return;p.hidden=!o;
 if(o){if(typeof acctMenu=="function")acctMenu(false);if(SO.open)soPanel(false);const b=soEl("chpbody");
  if(!b.querySelector(".chat")||b.dataset.g!=String(onIsGuest())){b.innerHTML=soChatHTML("lobby","Message everyone online…");b.dataset.g=String(onIsGuest())}
  soLoadLobby();soPaint("lobby");SO.unread=0;soNavBadge();const i=b.querySelector(".chf input");if(i&&matchMedia("(pointer:fine)").matches)setTimeout(()=>i.focus(),30)}
 soBtn()}

/* ---------- Live chat page ---------- */
function chatOpen(){const el=soEl("chatv");if(typeof viewIn=="function")viewIn(el);
 if(!ON.user){el.innerHTML='<div class="pfw"><section class="olc olcta"><div class="olbig">💬</div><h2>Live chat</h2><p class="mu">Log in to chat with everyone who’s online.</p><div class="olbtns"><button class="btn" onclick="auShow(\'login\')">Log in</button><button class="btn btn2" onclick="auShow(\'welcome\')">Create account or play as guest</button></div></section></div>';el.dataset.u="";return}
 if(el.dataset.u!=ON.user.id||el.dataset.g!=String(onIsGuest())){
  el.innerHTML='<div class="chw"><section class="olc chmain"><div class="chtop"><h2>💬 Live chat</h2><small class="mu">Everyone online can read this. Be friendly · no personal details · 🔇 mutes a player just for you.</small></div>'+soChatHTML("lobby","Message everyone online…")+'</section>'+
   '<aside class="olc chside"><h3 id="chcount">👥 Online now</h3><div id="chppl"></div><div class="chsfoot"><button class="btn btn2" data-v="online">🌐 Play a friend online</button><button class="lnk" style="margin:8px 0 0" onclick="fbOpen()">💡 Suggestions &amp; bugs</button></div></aside></div>';
  el.dataset.u=ON.user.id;el.dataset.g=String(onIsGuest())}
 soLoadLobby();soPaint("lobby");chatSide();SO.unread=0;soNavBadge();soBtn();
 const i=el.querySelector(".chf input");if(i&&matchMedia("(pointer:fine)").matches)setTimeout(()=>i.focus(),50)}
function chatSide(){const p=soEl("chppl"),c=soEl("chcount");if(!p)return;const L=soOnline();c.textContent="👥 Online now · "+L.length;p.innerHTML=soPeopleListHTML(L)+soMutedHTML()}

/* ---------- in-game chat (game panel) ---------- */
function soGameChat(){const el=soEl("mpchat"),g=typeof MP!="undefined"&&MP.g;if(!el)return;
 if(!g||!ON.user||g.status=="waiting"||!mpColor()){el.innerHTML="";el.dataset.k="";return}
 if(el.dataset.k!=g.id){el.innerHTML='<div class="sec mpch"><div class="mpchh">💬 Chat with '+esc(mpColor()=="w"?g.black_name||"your opponent":g.white_name||"your opponent")+"</div>"+soChatHTML(g.id,"Message your opponent…")+"</div>";el.dataset.k=g.id;soLoadGame(g.id)}
 soPaint(g.id)}

/* ---------- Suggestions & bug reports (Google Form) ---------- */
const FEEDBACK_URL="https://docs.google.com/forms/d/e/1FAIpQLScatzvnYuTNRLtXkA7OSLSExRcAU1ZKDjqI9Ytoa6-9D-nUPQ/viewform";
function fbOpen(){if(soEl("fbpop"))return;if(typeof acctMenu=="function")acctMenu(false);soPanel(false);chPanel(false);
 const o=document.createElement("div");o.className="zpop";o.id="fbpop";
 o.innerHTML='<div class="fbc" role="dialog" aria-label="Suggestions and bug reports"><div class="fbh"><b>💡 Suggestions &amp; bug reports</b><a class="sbtn" href="'+FEEDBACK_URL+'" target="_blank" rel="noopener noreferrer">Open in new tab ↗</a><button class="sbtn" data-fbx aria-label="Close">✕</button></div>'+
  '<p class="fbn">Tell us what to add or what went wrong — which page, what you did and what happened helps most. Please don’t put passwords or personal details in the form.</p>'+
  '<div class="fbf"><div class="mpspin"></div><iframe title="MateIQ feedback form" src="'+FEEDBACK_URL+'?embedded=true" loading="lazy" referrerpolicy="no-referrer" onload="this.previousElementSibling.remove()"></iframe></div></div>';
 o.onclick=e=>{if(e.target==o||e.target.closest("[data-fbx]"))o.remove()};document.body.appendChild(o)}

onWatch(()=>{const uid=ON.user?ON.user.id:null;
 if(uid!==SO.uid){SO.uid=uid;SO.prof={};if(uid)soStart();else{soStop();soPanel(false);chPanel(false)}
  ["chatv","mpchat","chpbody"].forEach(k=>{const e=soEl(k);if(e){e.innerHTML="";e.dataset.u="";e.dataset.g="";e.dataset.k=""}})}
 soBtn();if(vw=="chat")chatOpen()});
