/* ===================== ADMIN DASHBOARD (/admin) =====================
   Staff only. Each tab appears only with the matching permission, and every action is checked again
   by the admin-action Edge Function — this page never decides anything on its own. */
const ADM={tab:null,want:null,info:null,err:"",busy:false,d:{},user:null,q:"",res:null,rf:"open",sel:new Set(),specs:null,logF:"",ed:null,role:null};
const ADM_TABS=[["dash","📊","Dashboard",null],["users","👥","Users","users.view"],["matches","♟","Matches","match.view"],["chat","💬","Chat","chat.delete"],
 ["reports","⚑","Reports","reports.view"],["staff","🛡","Staff","staff.manage"],["log","📜","Audit log",null],["settings","⚙","Settings","settings.manage"]];
const admOk=p=>!p||stCan(p);
const admAgo=t=>t?histAgo(t):"—";
const admTime=t=>t?new Date(t).toLocaleString(undefined,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):"—";
const admForever=v=>v&&/infinity/i.test(String(v));
const admLive=v=>v&&(admForever(v)||Date.parse(v)>Date.now());
const admUntil=v=>admForever(v)?"permanently":"until "+admTime(v);
const admU=(id,name,role)=>id?'<button class="lnk adml" data-au="'+id+'">'+esc(name||"?")+"</button>"+roleBadge(role):esc(name||"—");
const admBtn=(k,label,perm,extra)=>admOk(perm)?'<button class="sbtn" data-ua="'+k+'"'+(extra||"")+">"+label+"</button>":"";
const admSupa=()=>{try{return"https://supabase.com/dashboard/project/"+new URL(SB_URL).hostname.split(".")[0]}catch(e){return"https://supabase.com/dashboard"}};

async function adminOpen(){const el=$("adminv");if(typeof viewIn=="function")viewIn(el);
 if(!ON.user){el.innerHTML='<div class="pfw"><section class="olc olcta"><div class="olbig">🛡</div><h2>MateIQ Administration</h2><p class="mu">Log in with a staff account.</p><div class="olbtns"><button class="btn" onclick="auShow(\'login\')">Log in</button></div></section></div>';return}
 if(!ADM.info){el.innerHTML='<div class="pfw"><section class="olc"><div class="mpspin"></div></section></div>';
  try{ADM.info=await admCall("me");ADM.err=""}catch(e){ADM.err=e.message}}
 if(!ADM.info){el.innerHTML='<div class="pfw"><section class="olc olcta"><div class="olbig">🔒</div><h2>Staff only</h2><p class="mu">'+esc(ADM.err||"This page is for MateIQ staff.")+'</p><button class="btn btn2" data-v="home">Back home</button></section></div>';return}
 STF.me=Object.assign(STF.me||{},ADM.info.me);
 const w=ADM.want;ADM.want=null;if(w&&w.tab)ADM.tab=w.tab;if(!ADM.tab||!admOk(ADM_TABS.find(t=>t[0]==ADM.tab)[3]))ADM.tab="dash";
 admRender();await admLoad(ADM.tab);if(w&&w.user)admOpenUser(w.user)}
async function admLoad(tab){ADM.busy=true;admRender();
 try{
  if(tab=="dash"&&stCan("analytics.view"))ADM.d.dash=await admCall("dashboard");
  if(tab=="dash"&&stCan("match.view"))ADM.d.games=(await admCall("matches.list")).games;
  if(tab=="matches")ADM.d.games=(await admCall("matches.list")).games;
  if(tab=="reports")ADM.d.reports=(await admCall("reports.list",{status:ADM.rf=="open"?null:ADM.rf})).reports;
  if(tab=="staff")ADM.d.staff=await admCall("staff.list");
  if(tab=="log")ADM.d.log=await admCall("log.list",{act:ADM.logF||undefined});
  if(tab=="chat"){const{data}=await ON.sb.from("chat_messages").select("id,sender_id,sender_name,sender_kind,sender_role,body,created_at").is("game_id",null).order("created_at",{ascending:false}).limit(100);ADM.d.msgs=data||[];
   if(stCan("chat.settings")){const f=await ON.sb.from("chat_filter").select("word").order("word");ADM.d.words=(f.data||[]).map(x=>x.word)}}
 }catch(e){toast("⚠ "+e.message)}
 ADM.busy=false;admRender()}

function admRender(){const el=$("adminv");if(!el||vw!="admin"||!ADM.info)return;const me=ADM.info.me,r=stRole(me.role)||{};
 const tabs=ADM_TABS.filter(t=>admOk(t[3])).map(([k,ic,l])=>'<button data-atab="'+k+'" class="'+(ADM.tab==k?"on":"")+'">'+ic+" "+l+"</button>").join("");
 const m=STF.set.maintenance||{},sys=m.on?'<span class="admst warn">🛠 Maintenance on</span>':'<span class="admst ok">● System online</span>';
 let body="";try{body=({dash:admDashHTML,users:admUsersHTML,matches:admMatchesHTML,chat:admChatHTML,reports:admReportsHTML,staff:admStaffHTML,log:admLogHTML,settings:admSettingsHTML})[ADM.tab]()}catch(e){body='<p class="zbad">'+esc(e.message)+"</p>";console.error(e)}
 const sc=scrollY;el.innerHTML='<div class="admw"><div class="admh"><div><h1>🛡 MateIQ Administration</h1><small class="mu">Signed in as <b>'+esc(me.name)+"</b>"+roleBadge(me.role)+(me.suspended?" · <b>suspended</b>":"")+"</small></div>"+sys+"</div>"+
  '<nav class="admtabs" role="tablist">'+tabs+"</nav>"+(ADM.busy?'<div class="admload"></div>':"")+'<div class="admbody">'+body+"</div></div>";scrollTo(0,sc)}

/* ---------- dashboard ---------- */
function admDashHTML(){const D=ADM.d.dash,s=D?D.stats:null,on=typeof soOnline=="function"?soOnline():[];
 const staffOn=on.filter(p=>p.ro&&rankOf(p.ro)>0).length;
 const card=(n,l,ic,tab)=>'<button class="admcard" '+(tab?'data-atab="'+tab+'"':"")+'><span>'+ic+"</span><b>"+(n==null?"—":n)+"</b><small>"+l+"</small></button>";
 let h='<div class="admcards">'+card(on.length,"Online players","🟢","users")+card(ADM.d.games?ADM.d.games.filter(g=>g.status=="active"&&!gameIdle(g)).length:s&&s.active_games,"Live matches","♟","matches")+card(s&&s.open_reports,"Pending reports"+(s&&s.escalated?" ("+s.escalated+" escalated)":""),"⚑","reports")+card(staffOn,"Staff online","🛡","staff")+"</div>";
 if(s)h+='<div class="admcards admsm">'+card(s.users,"Registered players","👥")+card(s.new_users_7d,"New this week","✨")+card(s.active_24h,"Active in 24 h","📈")+card(s.games_24h,"Games in 24 h","🏁")+card(s.messages_24h,"Chat messages in 24 h","💬")+card(s.banned,"Suspended now","⛔")+"</div>";
 else h+='<p class="mu">Platform numbers need the “analytics” permission.</p>';
 const sec=[["users","👥","User management","Search, manage and moderate players","users.view"],["matches","♟","Match control","Monitor and intervene in matches","match.view"],["chat","💬","Chat management","Messages, mutes, locks, filters and announcements","chat.delete"],
  ["staff","🛡","Staff management","Roles and permissions","staff.manage"],["reports","⚑","Reports","Investigate reported incidents","reports.view"],["log","📜","Audit logs","Every staff action, with reasons",null],["settings","⚙","Platform settings","Game modes, maintenance, ratings, defaults","settings.manage"]];
 h+='<h2 class="admh2">Administration</h2><div class="admsecs">'+sec.map(([k,ic,t,d,p])=>'<button class="admsec" data-atab="'+k+'"'+(admOk(p)?"":" disabled")+"><span>"+ic+"</span><b>"+t+"</b><small>"+d+"</small></button>").join("")+
  '<a class="admsec" href="'+admSupa()+'" target="_blank" rel="noopener"><span>🖥</span><b>Server &amp; backups ↗</b><small>Server logs, errors, database backups and restores are in the Supabase dashboard</small></a></div>';
 if(D&&D.recent.length)h+='<h2 class="admh2">Recent staff actions</h2>'+admLogTable(D.recent);
 return h}

/* ---------- users ---------- */
function admUsersHTML(){let h='<section class="olc"><form class="admsearch" data-af="search"><input class="inp" id="admq" placeholder="Username, player ID'+(stCan("users.view_private")?" or email":"")+'" value="'+esc(ADM.q)+'" autocomplete="off"><button class="btn">Search</button></form>';
 if(ADM.res)h+=ADM.res.length?'<div class="admrows">'+ADM.res.map(u=>{const s=u.sanctions||{},st=u.player_stats||{};
  return'<button class="admrow" data-au="'+u.id+'">'+avHTML(u.avatar,typeof profImg=="function"?profImg(u):"")+'<span class="admrn"><b>'+esc(u.username)+"</b>"+roleBadge(u.role)+(u.email?' <small class="mu">'+esc(u.email)+"</small>":"")+"<small>"+(u.kind=="guest"?"Guest":"Rating "+(st.rating||"—"))+" · seen "+admAgo(u.last_seen)+"</small></span>"+
   (admLive(s.banned_until)?'<i class="admtag bad">suspended</i>':"")+(admLive(s.chat_muted_until)?'<i class="admtag warn">muted</i>':"")+(admLive(s.play_blocked_until)?'<i class="admtag warn">no online play</i>':"")+"</button>"}).join("")+"</div>":'<p class="mu">No players found.</p>';
 h+="</section>";if(ADM.user)h+=admUserHTML();return h}
async function admOpenUser(id){ADM.tab="users";ADM.user={loading:true};admRender();try{ADM.user=await admCall("users.get",{id})}catch(e){ADM.user=null;toast("⚠ "+e.message)}admRender();
 const x=document.querySelector(".admuser");if(x)x.scrollIntoView({block:"start",behavior:"smooth"})}
function admUserHTML(){const U=ADM.user;if(U.loading)return'<section class="olc admuser"><div class="mpspin"></div></section>';
 const p=U.profile,s=U.sanctions||{},st=p.player_stats||{},a=U.auth,tr=rankOf(p.role),lower=tr<myRank()&&p.id!=ADM.info.me.id;
 let h='<section class="olc admuser"><div class="admuh">'+avHTML(p.avatar,typeof profImg=="function"?profImg(p):"","big")+'<div><h2>'+esc(p.username)+roleBadge(p.role)+(p.country?" "+flagHTML(p.country):"")+'</h2><small class="mu">'+(p.kind=="guest"?"Guest":p.kind=="username"?"Username account":"Email account")+
  " · joined "+admTime(p.created_at)+" · last seen "+admAgo(p.last_seen)+(a?"<br>"+(a.email&&!/@users\.mateiq\.invalid$/.test(a.email)?"✉ "+esc(a.email)+" · ":"")+"last login "+admTime(a.last_sign_in_at):"")+'</small><br><small class="mu admid" title="Player ID">ID '+esc(p.id)+'</small></div><button class="sbtn" data-ua="close" style="margin-left:auto">✕</button></div>';
 h+='<div class="admkv"><span>Rating <b>'+(st.rating??"—")+"</b></span><span>Games <b>"+(st.games??0)+"</b> ("+(st.wins??0)+"W "+(st.draws??0)+"D "+(st.losses??0)+"L)</span>"+(p.bio?'<span class="mu">“'+esc(p.bio)+"”</span>":"")+"</div>";
 const sx=[];if(admLive(s.banned_until))sx.push('<i class="admtag bad">⛔ Suspended '+admUntil(s.banned_until)+(s.ban_reason?" — "+esc(s.ban_reason):"")+"</i>");
 if(admLive(s.chat_muted_until))sx.push('<i class="admtag warn">🔇 '+(admForever(s.chat_muted_until)?"Banned from chat":"Muted "+admUntil(s.chat_muted_until))+(s.mute_reason?" — "+esc(s.mute_reason):"")+"</i>");
 if(admLive(s.play_blocked_until))sx.push('<i class="admtag warn">🚫 No online play '+admUntil(s.play_blocked_until)+(s.play_reason?" — "+esc(s.play_reason):"")+"</i>");
 if(U.staff&&U.staff.suspended)sx.push('<i class="admtag bad">Staff powers suspended</i>');
 h+=sx.length?'<div class="admsx">'+sx.join("")+"</div>":'<p class="mu" style="margin:6px 0">No active sanctions.</p>';
 if(lower){h+='<div class="admacts">'+admBtn("warn","⚠ Warn","warn.issue")+(admLive(s.chat_muted_until)?admBtn("unmute","🔊 Unmute","chat.mute"):admBtn("mute","🔇 Mute","chat.mute"))+
   admBtn("purge","🧹 Delete recent chat","chat.bulk_delete")+(admLive(s.banned_until)?admBtn("unban","✅ Lift suspension/ban",admForever(s.banned_until)?"ban.perm":"ban.lift"):admBtn("suspend","⏸ Suspend","ban.temp")+admBtn("ban","⛔ Ban permanently","ban.perm"))+
   (admLive(s.play_blocked_until)?admBtn("unrestrict","▶ Allow online play","restrict.play"):admBtn("restrict","🚫 Block online play","restrict.play"))+
   admBtn("logout","🔒 Log out everywhere","users.logout")+admBtn("reset","🔑 Reset login","users.reset_login")+admBtn("edit","✎ Edit profile","users.edit")+admBtn("rating","📈 Set rating","rating.adjust")+
   admBtn("role","🛡 Staff role","staff.manage")+admBtn("delete","🗑 Delete account","users.delete",' class="sbtn bdang"')+"</div>"}
 else if(STF.me.owner)h+='<div class="admacts">'+admBtn("edit","✎ Edit profile / username","users.edit")+"</div>";
 else if(p.id!=ADM.info.me.id)h+='<p class="mu">🛡 This player is staff of your rank or higher — you can view them but not act on them.</p>';
 // notes
 h+='<h3 class="admh3">Moderation notes <small class="mu">(staff only)</small></h3>'+(stCan("notes.write")?'<form class="admsearch" data-af="note"><input class="inp" id="admnote" maxlength="1000" placeholder="Add an internal note…"><button class="btn btn2">Add note</button></form>':"")+
  (U.notes.length?'<div class="admlist">'+U.notes.map(n=>'<div><small class="mu">'+admTime(n.created_at)+" · "+esc(n.author_name||"staff")+"</small><p>"+esc(n.body)+"</p></div>").join("")+"</div>":'<p class="mu">No notes.</p>');
 h+='<h3 class="admh3">Moderation history</h3>'+(U.history.length?admLogTable(U.history,true):'<p class="mu">Nothing yet.</p>');
 if(U.reports_about)h+='<h3 class="admh3">Reports about this player</h3>'+(U.reports_about.length?U.reports_about.map(admRepHTML).join(""):'<p class="mu">None.</p>');
 h+='<h3 class="admh3">Match history</h3>'+(U.games.length?'<div class="admtbl"><table><tr><th>When</th><th>White</th><th>Black</th><th>Result</th><th>Moves</th><th></th></tr>'+U.games.map(g=>"<tr><td>"+admTime(g.created_at)+"</td><td>"+admU(g.white_id,g.white_name)+"</td><td>"+admU(g.black_id,g.black_name)+"</td><td>"+
  (g.status=="finished"?esc(g.result)+' <small class="mu">'+esc(H_REASON[g.reason]||g.reason||"")+"</small>":"<i>"+esc(g.status)+"</i>")+(g.rated?" · rated":"")+(g.creature?" · "+((CRE[g.creature]||{}).ic||""):"")+"</td><td>"+Math.ceil((g.ply||0)/2)+"</td><td>"+(g.status=="active"&&stCan("match.view")?'<button class="sbtn" data-ma="watch" data-g="'+g.id+'">👀</button>':"")+"</td></tr>").join("")+"</table></div>":'<p class="mu">No online games.</p>');
 return h+"</section>"}
const ADM_SUSP=[[60,"1 hour"],[360,"6 hours"],[1440,"24 hours"],[4320,"3 days"],[10080,"7 days"],[20160,"14 days"],[43200,"30 days"]];
async function admUserAct(k){const U=ADM.user,p=U&&U.profile;if(!p)return;const id=p.id,n=p.username;let r=null;
 if(k=="close"){ADM.user=null;return admRender()}
 if(k=="warn")r=await stWarn(id,n);
 if(k=="mute")r=await stMute(id,n);
 if(k=="unmute"){const v=await admAsk({title:"🔊 Unmute "+n,reason:"Reason (optional)",reasonReq:false,ok:"Unmute"});if(v)r=await admDo("user.unmute",{id,reason:v.reason},"🔊 Unmuted")}
 if(k=="purge"){const v=await admAsk({title:"🧹 Delete "+n+"’s recent live-chat messages",fields:[{k:"m",l:"From the last",t:"select",o:[[60,"hour"],[1440,"24 hours"],[10080,"7 days"]],v:60}],reason:"Reason (optional)",reasonReq:false,ok:"Delete"});
  if(v){r=await admDo("chat.purge_user",{id,minutes:+v.m,reason:v.reason});if(r){toast("🧹 "+(r.deleted||[]).length+" messages deleted");(r.deleted||[]).forEach(soRemoved)}}}
 if(k=="suspend"){const v=await admAsk({title:"⏸ Suspend "+n,text:"They are logged out, can’t log in until it ends, and their live games are cancelled.",fields:[{k:"m",l:"How long",t:"select",o:ADM_SUSP,v:1440}],reason:true,ok:"Suspend",danger:1});
  if(v)r=await admDo("user.ban",{id,minutes:+v.m,reason:v.reason},"⏸ "+n+" is suspended")}
 if(k=="ban"){const v=await admAsk({title:"⛔ Ban "+n+" permanently",text:"They are logged out and can’t log in again until a ban is lifted. Type their username to confirm.",fields:[{k:"confirm",l:"Username"}],confirmWord:n,reason:true,ok:"Ban permanently",danger:1});
  if(v)r=await admDo("user.ban",{id,permanent:true,reason:v.reason},"⛔ "+n+" is banned")}
 if(k=="unban"){const v=await admAsk({title:"✅ Lift "+n+"’s suspension",reason:true,ok:"Lift"});if(v)r=await admDo("user.unban",{id,reason:v.reason},"✅ Lifted")}
 if(k=="restrict"){const v=await admAsk({title:"🚫 Block "+n+" from online play",text:"They can still finish games in progress, chat and play bots.",fields:[{k:"m",l:"How long",t:"select",o:ADM_SUSP.concat([[525600,"1 year"]]),v:1440}],reason:true,ok:"Block"});
  if(v)r=await admDo("user.restrict_play",{id,minutes:+v.m,reason:v.reason},"🚫 Blocked from online play")}
 if(k=="unrestrict"){const v=await admAsk({title:"▶ Allow "+n+" to play online again",reason:"Reason (optional)",reasonReq:false,ok:"Allow"});if(v)r=await admDo("user.restrict_play",{id,minutes:0,reason:v.reason||"lifted"},"▶ Allowed")}
 if(k=="logout"){const v=await admAsk({title:"🔒 Log "+n+" out on every device",reason:true,ok:"Log out"});if(v)r=await admDo("user.logout",{id,reason:v.reason},"🔒 Logged out")}
 if(k=="reset"){const v=await admAsk({title:"🔑 Reset "+n+"’s login",text:"Email accounts get a password-reset email. Username accounts get a one-time temporary password that you pass on to them privately.",reason:true,ok:"Reset"});
  if(v){r=await admDo("user.reset_login",{id,reason:v.reason,site:SITE_URL});if(r&&r.method=="email")toast("🔑 Reset email sent");if(r&&r.password)await admAsk({title:"Temporary password for "+n,text:"Give this to the player privately. It is not shown again.<br><code class=\"admpw\">"+esc(r.password)+"</code>",ok:"Done"})}}
 if(k=="edit"){const v=await admAsk({title:"✎ Edit "+n+"’s profile",fields:[{k:"username",l:"Username",v:n,max:20},{k:"bio",l:"Bio",t:"textarea",v:p.bio||"",max:200},{k:"pic",l:"Remove their profile picture",t:"check"}],reason:id==ON.user.id?"Reason (optional)":true,reasonReq:id!=ON.user.id,ok:"Save"});
  if(v)r=await admDo("user.edit",{id,username:v.username!=n?v.username:undefined,bio:v.bio!=(p.bio||"")?v.bio:undefined,clear_picture:v.pic,reason:v.reason},"✎ Profile updated");
  if(r&&id==ON.user.id){if(r.username)ON.profile.username=P.name=r.username;if(v.pic)P.img="";psave();auRefreshUI()}}
 if(k=="rating"){const v=await admAsk({title:"📈 Set "+n+"’s rating",text:"Use this to reverse fraudulent rating changes or reset a rating.",fields:[{k:"r",l:"New rating (100–3500)",t:"number",v:(p.player_stats||{}).rating||1200}],reason:true,ok:"Set rating"});
  if(v)r=await admDo("user.rating",{id,rating:+v.r,reason:v.reason},"📈 Rating updated")}
 if(k=="delete"){const v=await admAsk({title:"🗑 Delete "+n+"’s account",text:"This permanently deletes the account, profile and statistics. It cannot be undone. Type their username to confirm.",fields:[{k:"confirm",l:"Username"}],confirmWord:n,reason:true,ok:"Delete forever",danger:1});
  if(v){r=await admDo("user.delete",{id,reason:v.reason,confirm:v.confirm},"🗑 Account deleted");if(r){ADM.user=null;ADM.res=(ADM.res||[]).filter(x=>x.id!=id);return admRender()}}}
 if(k=="role"){ADM.tab="staff";await admLoad("staff");return admStaffEdit(id)}
 if(r)admOpenUser(id)}

/* ---------- matches ---------- */
function admMatchesHTML(){const G=ADM.d.games;if(!G)return'<div class="mpspin"></div>';
 const live=G.filter(g=>g.status=="active"&&!gameIdle(g)),idle=G.filter(g=>g.status=="active"&&gameIdle(g)),wait=G.filter(g=>g.status=="waiting");
 const dur=g=>g.started_at?Math.max(0,Math.round((Date.now()-Date.parse(g.started_at))/60000))+" min":"—";
 const row=g=>"<tr><td>"+admU(g.white_id,g.white_name)+"</td><td>"+admU(g.black_id,g.black_name)+'</td><td>'+mpTcText(g)+(g.creature?" · "+(CRE[g.creature]||{}).ic:"")+(g.rated?" · rated":"")+"</td><td>"+Math.ceil((g.ply||0)/2)+"</td><td>"+dur(g)+'</td><td class="admgo">'+
  (g.status=="active"?'<button class="sbtn" data-ma="watch" data-g="'+g.id+'" title="Spectate">👀</button>'+(stCan("match.spectators")?'<button class="sbtn" data-ma="specs" data-g="'+g.id+'" title="Spectators">👥</button>':""):"")+
  (stCan("match.cancel")?'<button class="sbtn" data-ma="cancel" data-g="'+g.id+'">Cancel</button>':"")+(stCan("match.remove_player")&&g.status=="active"?'<button class="sbtn" data-ma="remove" data-g="'+g.id+'">Remove player</button>':"")+
  (stCan("match.force_result")&&g.status=="active"?'<button class="sbtn" data-ma="result" data-g="'+g.id+'">Decide…</button>':"")+(stCan("match.restart")&&g.status=="active"?'<button class="sbtn" data-ma="restart" data-g="'+g.id+'">Restart</button>':"")+
  '<small class="mu admid">'+g.id.slice(0,8)+"</small></td></tr>";
 const tbl=L=>'<div class="admtbl"><table><tr><th>White</th><th>Black</th><th>Clock</th><th>Move</th><th>Running</th><th>Actions</th></tr>'+L.map(row).join("")+"</table></div>";
 let h='<section class="olc"><div class="sphd"><h2>♟ Live matches · '+live.length+'</h2><button class="sbtn" data-ma="refresh">↻ Refresh</button></div>'+(live.length?tbl(live):'<p class="mu">No live matches right now.</p>');
 if(ADM.specs)h+='<div class="admspec"><b>👥 Watching this match:</b> '+(ADM.specs.list.length?ADM.specs.list.map(s=>esc(s.n)+' <button class="sbtn" data-ma="kick" data-g="'+ADM.specs.gid+'" data-u="'+s.id+'">Remove</button>').join(" · "):'<span class="mu">nobody'+(ADM.specs.loading?" (checking…)":"")+"</span>")+"</div>";
 h+="</section>";
 if(idle.length)h+='<section class="olc"><h2>💤 Idle matches · '+idle.length+'</h2><p class="mu">Still open but nobody is playing (no move for '+GAME_IDLE_MIN+'+ minutes, or a clock ran out and nobody claimed it). Hidden from “Live now”; the daily cleanup ends them after 3 days, or cancel them here.</p>'+
  tbl(idle)+'<div class="admkv">'+idle.map(g=>"<span>"+esc((g.white_name||"?")+" vs "+(g.black_name||"?"))+': <b>'+esc(gameIdle(g))+"</b></span>").join("")+"</div></section>";
 if(wait.length)h+='<section class="olc"><h2>⌛ Open invitations · '+wait.length+"</h2>"+tbl(wait)+"</section>";
 return h+'<p class="mu admnote">Staff can’t change positions or moves. Match decisions are limited to cancelling (no winner), removing a player (cancels the game), forced resignations/draws and declared winners (owner-level permission), and restarts — each needs a reason and is logged.</p>'}
async function admMatchAct(k,gid,u){const g=(ADM.d.games||[]).find(x=>x.id==gid)||{id:gid};let r=null;const vs=(g.white_name||"?")+" vs "+(g.black_name||"?");
 if(k=="refresh")return admLoad("matches");
 if(k=="watch"){if(typeof spWatch=="function"){show("watch");return spWatch(gid)}}
 if(k=="specs")return admSpecs(gid);
 if(k=="kick"){const v=await admAsk({title:"Remove this spectator?",reason:"Reason (optional)",reasonReq:false,ok:"Remove"});if(v){r=await admDo("match.kick_spectator",{game_id:gid,user_id:u,reason:v.reason},"Spectator removed");if(r)admSpecs(gid)}return}
 if(k=="cancel"){const v=await admAsk({title:"Cancel "+vs+"?",text:"The game ends with no winner and is not rated. Both players are told why.",reason:true,ok:"Cancel match",danger:1});if(v)r=await admDo("match.cancel",{game_id:gid,reason:v.reason},"Match cancelled")}
 if(k=="remove"){const v=await admAsk({title:"Remove a player from "+vs,text:"The game is cancelled (no winner) and the player is told why.",fields:[{k:"u",l:"Player",t:"select",o:[[g.white_id,g.white_name+" (White)"],[g.black_id,g.black_name+" (Black)"]]}],reason:true,ok:"Remove",danger:1});
  if(v)r=await admDo("match.remove_player",{game_id:gid,user_id:v.u,reason:v.reason},"Player removed")}
 if(k=="result"){const v=await admAsk({title:"Decide "+vs,text:"Only for verified technical problems or rule breaks. The result counts for ratings.",fields:[{k:"how",l:"Outcome",t:"select",o:[["resign_w","White resigns (Black wins)"],["resign_b","Black resigns (White wins)"],["draw","Draw"],["white","Declare White the winner"],["black","Declare Black the winner"]]}],reason:true,ok:"Apply",danger:1});
  if(v)r=await admDo("match.result",{game_id:gid,how:v.how,reason:v.reason},"Result applied")}
 if(k=="restart"){const v=await admAsk({title:"Restart "+vs+"?",text:"The current game is cancelled and a new one starts with the same players, colours and clock.",reason:true,ok:"Restart"});if(v)r=await admDo("match.restart",{game_id:gid,reason:v.reason},"Match restarted")}
 if(r)admLoad("matches")}
// who is watching: the watch page joins a presence channel per game
async function admSpecs(gid){ADM.specs={gid,list:[],loading:true};admRender();
 const ch=ON.sb.channel("watch-"+gid,{config:{presence:{key:"staff-"+ON.user.id}}});
 const done=async()=>{const ids=Object.keys(ch.presenceState()).filter(k=>/^[0-9a-f-]{36}$/i.test(k)&&k!=ON.user.id);let names={};
  if(ids.length){const{data}=await ON.sb.from("profiles").select("id,username").in("id",ids);(data||[]).forEach(p=>names[p.id]=p.username)}
  ADM.specs={gid,list:ids.map(id=>({id,n:names[id]||id.slice(0,8)})),loading:false};try{ON.sb.removeChannel(ch)}catch(e){}admRender()};
 ch.on("presence",{event:"sync"},()=>{}).subscribe(s=>{if(s=="SUBSCRIBED")setTimeout(done,1200)})}

/* ---------- chat ---------- */
function admChatHTML(){const c=STF.set.chat||{},locked=c.locked_until&&Date.parse(c.locked_until)>Date.now();
 let h='<section class="olc"><h2>💬 Live chat</h2><div class="admkv"><span>Chat: <b>'+(c.enabled===false?"OFF":"on")+"</b></span><span>Lock: <b>"+(locked?"locked until "+admTime(c.locked_until)+(c.lock_reason?" ("+esc(c.lock_reason)+")":""):"open")+"</b></span><span>Slow mode: <b>"+(c.cooldown_s?c.cooldown_s+" s":"off")+"</b></span><span>Max <b>"+(c.per10s||5)+"</b> msgs / 10 s · <b>"+(c.max_len||300)+"</b> chars</span></div>"+
  '<div class="admacts">'+(stCan("chat.lock")?(locked?'<button class="sbtn" data-ca="unlock">🔓 Unlock</button>':'<button class="sbtn" data-ca="lock">🔒 Lock chat</button>'):"")+
  (stCan("chat.settings")?'<button class="sbtn" data-ca="settings">⚙ Chat settings</button>':"")+(stCan("chat.clear")?'<button class="sbtn bdang" data-ca="clear">🧹 Clear the whole chat</button>':"")+"</div></section>";
 if(stCan("chat.announce")){const a=STF.set.announcement||{};
  h+='<section class="olc"><h2>📢 Announcements</h2>'+(a.text?'<p>Current banner: <b>'+esc(a.text)+'</b> <button class="sbtn" data-ca="unannounce">Remove banner</button></p>':'<p class="mu">No banner right now.</p>')+'<button class="btn" data-ca="announce">Send an announcement…</button></section>'}
 if(stCan("chat.settings"))h+='<section class="olc"><h2>🚫 Banned words</h2><p class="mu">Whole words, any capitals. They’re replaced with ***** in every chat.</p><form class="admsearch" data-af="word"><input class="inp" id="admword" maxlength="40" placeholder="Add a word or phrase"><button class="btn btn2">Add</button></form><div class="admwords">'+
  (ADM.d.words||[]).map(w=>'<span>'+esc(w)+' <button class="lnk" data-cw="'+esc(w)+'" title="Remove">✕</button></span>').join("")+"</div></section>";
 const M=ADM.d.msgs||[];
 h+='<section class="olc"><div class="sphd"><h2>Recent messages</h2><span>'+(stCan("chat.bulk_delete")?'<button class="sbtn" data-ca="delsel"'+(ADM.sel.size?"":" disabled")+">🗑 Delete selected ("+ADM.sel.size+")</button>":"")+'<button class="sbtn" data-ca="refresh">↻</button></span></div>'+
  (M.length?'<div class="admmsgs">'+M.map(m=>{const can=m.sender_kind=="system"||!m.sender_id||m.sender_id==ON.user.id||rankOf(m.sender_role)<myRank();
   return'<div class="admmsg">'+(stCan("chat.bulk_delete")&&can?'<input type="checkbox" data-cs="'+m.id+'"'+(ADM.sel.has(m.id)?" checked":"")+">":"<span></span>")+'<small class="mu">'+admTime(m.created_at)+"</small> "+'<span>'+(m.sender_kind=="system"?"<b>📢 MateIQ</b>":admU(m.sender_id,m.sender_name,m.sender_role))+"</span>"+
    '<span class="admmb">'+(typeof gifUrl=="function"&&gifUrl(m.body)?"[GIF]":esc(m.body))+"</span>"+(can?'<button class="cmx" data-sdel="'+m.id+'">🗑</button>':"")+(can&&m.sender_id&&m.sender_id!=ON.user.id&&stCan("chat.mute")?'<button class="cmx" data-smute="'+m.sender_id+'" data-sname="'+esc(m.sender_name)+'">⛔</button>':"")+"</div>"}).join("")+"</div>":'<p class="mu">No messages.</p>')+"</section>";
 return h}
async function admChatAct(k,w){let r=null;
 if(k=="refresh")return admLoad("chat");
 if(k=="lock"){const v=await admAsk({title:"🔒 Lock the live chat",text:"Only staff can post while it’s locked.",fields:[{k:"m",l:"For",t:"select",o:[[10,"10 minutes"],[30,"30 minutes"],[60,"1 hour"],[360,"6 hours"],[1440,"24 hours"]].concat(stCan("chat.settings")?[[10080,"7 days"]]:[]),v:30}],reason:true,ok:"Lock"});
  if(v)r=await admDo("chat.lock",{minutes:+v.m,reason:v.reason},"🔒 Chat locked")}
 if(k=="unlock")r=await admDo("chat.lock",{minutes:0},"🔓 Chat unlocked");
 if(k=="settings"){const c=STF.set.chat||{};const v=await admAsk({title:"⚙ Chat settings",fields:[{k:"en",l:"Chat is on",t:"check",v:c.enabled!==false},{k:"cd",l:"Slow mode: seconds between messages (0 = off)",t:"number",v:c.cooldown_s||0},{k:"p",l:"Max messages per 10 seconds",t:"number",v:c.per10s||5},{k:"ml",l:"Max message length (20–300)",t:"number",v:c.max_len||300}],reason:"Reason (optional)",reasonReq:false,ok:"Save"});
  if(v)r=await admDo("chat.settings",{enabled:v.en,cooldown_s:+v.cd,per10s:+v.p,max_len:+v.ml,reason:v.reason},"⚙ Saved")}
 if(k=="clear"){const v=await admAsk({title:"🧹 Clear the whole live chat?",text:"Every live-chat message is deleted for everyone. Private game chats are not touched. Type CLEAR to confirm.",fields:[{k:"confirm",l:"Type CLEAR"}],confirmWord:"CLEAR",reason:true,ok:"Clear chat",danger:1});
  if(v){r=await admDo("chat.clear",{reason:v.reason});if(r){toast("🧹 "+r.deleted+" messages deleted");SO.lob=[];soPaint("lobby")}}}
 if(k=="announce"){const v=await admAsk({title:"📢 Send an announcement",fields:[{k:"text",l:"Message",t:"textarea",max:280,req:1},{k:"level",l:"Style",t:"select",o:[["info","Information"],["warning","Warning"],["danger","Emergency / maintenance"]]},{k:"banner",l:"Show as a banner at the top of every page",t:"check",v:1},{k:"chat",l:"Also post it in the live chat",t:"check",v:1}],ok:"Send to everyone"});
  if(v)r=await admDo("announce",{text:v.text,level:v.level,banner:v.banner,chat:v.chat},"📢 Sent")}
 if(k=="unannounce")r=await admDo("announce",{clear:true},"Banner removed");
 if(k=="delsel"){const ids=[...ADM.sel];if(!ids.length)return;if(!confirm("Delete "+ids.length+" messages?"))return;r=await admDo("chat.delete",{ids},"🗑 Deleted");if(r){(r.deleted||[]).forEach(soRemoved);ADM.sel.clear()}}
 if(k=="unword"){r=await admDo("chat.filter",{remove:[w]});if(r){ADM.d.words=r.words;return admRender()}}
 if(r)admLoad("chat")}

/* ---------- reports ---------- */
const ADM_RK={chat:"💬 Chat message",cheating:"♟ Cheating",behaviour:"😠 Behaviour",username:"🪪 Username / picture",bug:"🐞 Bug",other:"❓ Other"};
function admRepHTML(r){return'<div class="admrep st-'+r.status+'"><div class="admreph"><b>'+(ADM_RK[r.kind]||r.kind)+'</b><i class="admtag'+(r.status=="escalated"?" bad":r.status=="closed"?"":" warn")+'">'+r.status+'</i><small class="mu">#'+r.id+" · "+admTime(r.created_at)+"</small></div>"+
  "<p>"+(r.target_id?"About "+admU(r.target_id,r.target_name):"")+(r.reporter_id?" · reported by "+admU(r.reporter_id,r.reporter_name):"")+"</p>"+(r.message_body?'<blockquote>“'+esc(r.message_body)+"”</blockquote>":"")+(r.details?"<p>"+esc(r.details)+"</p>":"")+
  (r.game_id?'<p><button class="lnk" data-ma="watch" data-g="'+r.game_id+'">♟ Match '+r.game_id.slice(0,8)+"</button></p>":"")+(r.resolution?'<p class="mu">Resolution: '+esc(r.resolution)+"</p>":"")+
  (r.status!="closed"?'<div class="admacts">'+(r.status=="open"?'<button class="sbtn" data-ra="escalate" data-r="'+r.id+'">⬆ Escalate to the owner</button>':"")+(stCan("reports.handle")?'<button class="sbtn" data-ra="close" data-r="'+r.id+'">✔ Close</button>':"")+(r.target_id&&stCan("warn.issue")?'<button class="sbtn" data-ra="warn" data-r="'+r.id+'">⚠ Warn player</button>':"")+"</div>":"")+"</div>"}
function admReportsHTML(){const R=ADM.d.reports;const f=[["open","Open & escalated"],["escalated","Escalated"],["closed","Closed"]].map(([k,l])=>'<button data-rf="'+k+'" class="'+(ADM.rf==k?"on":"")+'">'+l+"</button>").join("");
 return'<section class="olc"><div class="sphd"><h2>⚑ Reports</h2><div class="chips">'+f+"</div></div>"+(R?(R.length?R.map(admRepHTML).join(""):'<p class="mu">Nothing here — all clear. 🎉</p>'):'<div class="mpspin"></div>')+"</section>"}
async function admRepAct(k,id){const r0=(ADM.d.reports||[]).concat(ADM.user&&ADM.user.reports_about||[]).find(x=>x.id==id);let r=null;
 if(k=="escalate")r=await admDo("report.update",{id,status:"escalated"},"⬆ Escalated");
 if(k=="close"){const v=await admAsk({title:"✔ Close report #"+id,fields:[{k:"res",l:"What was done?",t:"textarea",req:1}],ok:"Close"});if(v)r=await admDo("report.update",{id,status:"closed",resolution:v.res},"✔ Closed")}
 if(k=="warn"&&r0)return stWarn(r0.target_id,r0.target_name);
 if(r){if(ADM.tab=="reports")admLoad("reports");else if(ADM.user)admOpenUser(ADM.user.profile.id)}}

/* ---------- staff ---------- */
function admStaffHTML(){const S=ADM.d.staff;if(!S)return'<div class="mpspin"></div>';const P=S.perms;
 let h='<section class="olc"><div class="sphd"><h2>🛡 Staff members</h2><button class="sbtn" data-sa="add">✚ Add staff member</button></div><div class="admtbl"><table><tr><th>Member</th><th>Rank</th><th>Permissions</th><th>Actions (7 days)</th><th>Last seen</th><th></th></tr>'+
  S.staff.map(m=>"<tr><td>"+admU(m.id,m.username,m.role)+(m.staff.suspended?' <i class="admtag bad">suspended</i>':"")+"</td><td>"+m.staff.rank+"</td><td>"+(m.staff.owner?"all":(m.staff.perms||[]).length)+((m.staff.perm_add||[]).length||(m.staff.perm_remove||[]).length?' <small class="mu">(custom)</small>':"")+"</td><td>"+m.actions_7d+"</td><td>"+admAgo(m.last_seen)+"</td><td>"+
   (m.staff.rank<myRank()?'<button class="sbtn" data-sa="edit" data-u="'+m.id+'">Edit</button>':"")+"</td></tr>").join("")+"</table></div></section>";
 if(ADM.ed)h+=admStaffEditHTML();
 h+='<section class="olc"><div class="sphd"><h2>Roles</h2><button class="sbtn" data-sa="newrole">✚ New role</button></div><div class="admroles">'+S.roles.map(r=>'<div class="admrole"><b>'+roleBadge(r.name)+" "+esc(r.label)+'</b><small class="mu">rank '+r.rank+(r.builtin?" · built-in":" · custom")+"</small><small>"+(r.perms.includes("*")?"Every permission":r.perms.length+" permissions")+"</small>"+
  (r.rank<myRank()&&r.name!="owner"?'<span><button class="sbtn" data-sa="editrole" data-r="'+r.name+'">Edit</button>'+(!r.builtin?'<button class="sbtn" data-sa="delrole" data-r="'+r.name+'">Delete</button>':"")+"</span>":"")+"</div>").join("")+"</div></section>";
 if(ADM.role)h+=admRoleEditHTML();
 h+='<details class="olc"><summary><b>All permissions</b></summary><ul class="admperms">'+Object.entries(P).map(([k,d])=>"<li><code>"+k+"</code> — "+esc(d)+"</li>").join("")+"</ul></details>";
 return h}
function admStaffEdit(id){ADM.ed={id};ADM.role=null;admRender();const x=document.querySelector(".admed");if(x)x.scrollIntoView({block:"start",behavior:"smooth"})}
function admStaffEditHTML(){const S=ADM.d.staff,m=S.staff.find(x=>x.id==ADM.ed.id);
 const roles=S.roles.filter(r=>r.rank<myRank()&&(STF.me.owner||!r.perms.includes("*")));
 if(!m)return'<section class="olc admed"><h2>Give a role</h2><p>Pick a role for this player:</p><div class="admacts">'+roles.map(r=>'<button class="sbtn" data-sa="setrole" data-r="'+r.name+'" data-u="'+ADM.ed.id+'">'+roleBadge(r.name)+" "+esc(r.label)+"</button>").join("")+'</div><button class="sbtn" data-sa="closeed">Cancel</button></section>';
 const role=S.roles.find(r=>r.name==m.role)||{perms:[]},eff=new Set(m.staff.perms||[]);
 return'<section class="olc admed"><div class="sphd"><h2>Edit '+esc(m.username)+roleBadge(m.role)+'</h2><button class="sbtn" data-sa="closeed">✕</button></div>'+
  '<div class="admacts">'+roles.map(r=>'<button class="sbtn'+(r.name==m.role?" on":"")+'" data-sa="setrole" data-r="'+r.name+'" data-u="'+m.id+'">'+esc(r.label)+"</button>").join("")+'<button class="sbtn bdang" data-sa="setrole" data-r="" data-u="'+m.id+'">Remove from staff</button>'+
  (m.staff.suspended?'<button class="sbtn" data-sa="unsuspend" data-u="'+m.id+'">Restore powers</button>':'<button class="sbtn bdang" data-sa="suspend" data-u="'+m.id+'">⛔ Revoke all powers now</button>')+"</div>"+
  '<p class="mu">Ticked = they have it. Changing a tick adds or removes that permission for this person only, on top of their role. You can only change permissions you have yourself.</p><div class="admpgrid">'+
  Object.entries(S.perms).map(([k,d])=>{const has=eff.has(k)||role.perms.includes("*"),mine=stCan(k);return'<label class="admchk'+(role.perms.includes(k)?" fromrole":"")+'" title="'+esc(d)+'"><input type="checkbox" data-pp="'+k+'"'+(has?" checked":"")+(mine?"":" disabled")+"> <code>"+k+"</code></label>"}).join("")+
  '</div><button class="btn" data-sa="saveperms" data-u="'+m.id+'">Save permissions</button></section>'}
function admRoleEditHTML(){const R=ADM.role,P=ADM.d.staff.perms;
 return'<section class="olc admed"><div class="sphd"><h2>'+(R.isNew?"New role":"Edit role “"+esc(R.label)+"”")+'</h2><button class="sbtn" data-sa="closerole">✕</button></div><div class="admform">'+
  '<label>Role id (lowercase)<input class="inp" id="arn" value="'+esc(R.name||"")+'"'+(R.isNew?"":" disabled")+' maxlength="24"></label><label>Badge label<input class="inp" id="arl" value="'+esc(R.label||"")+'" maxlength="24"></label>'+
  '<label>Rank (1–'+(myRank()-1)+')<input class="inp" id="arr" type="number" value="'+(R.rank||10)+'"></label><label>Badge colour<input class="inp" id="arc" type="color" value="'+esc(R.color||"#2f7fd6")+'"></label></div><div class="admpgrid">'+
  Object.keys(P).map(k=>'<label class="admchk" title="'+esc(P[k])+'"><input type="checkbox" data-rp="'+k+'"'+((R.perms||[]).includes(k)?" checked":"")+(stCan(k)?"":" disabled")+"> <code>"+k+"</code></label>").join("")+
  '</div><button class="btn" data-sa="saverole">Save role</button></section>'}
async function admStaffAct(k,b){const u=b.dataset.u,rn=b.dataset.r;let r=null;
 if(k=="add"){const v=await admAsk({title:"✚ Add a staff member",fields:[{k:"n",l:"Their username",req:1}],ok:"Find"});if(!v)return;
  const res=await admDo("users.search",{q:v.n});const hit=res&&(res.users||[]).find(x=>x.username.toLowerCase()==v.n.toLowerCase());if(!hit)return toast("No player called "+v.n);return admStaffEdit(hit.id)}
 if(k=="edit")return admStaffEdit(u);
 if(k=="closeed"){ADM.ed=null;return admRender()}
 if(k=="setrole"){const v=await admAsk({title:rn?"Make them "+((stRole(rn)||{}).label||rn)+"?":"Remove them from staff?",reason:true,ok:"Confirm",danger:!rn});if(v)r=await admDo("staff.set_role",{id:u,role:rn||null,reason:v.reason},"🛡 Role updated")}
 if(k=="suspend"||k=="unsuspend"){const v=await admAsk({title:k=="suspend"?"⛔ Revoke all of their staff powers now?":"Restore their staff powers?",reason:true,ok:"Confirm",danger:k=="suspend"});if(v)r=await admDo("staff.suspend",{id:u,suspended:k=="suspend",reason:v.reason},"Done")}
 if(k=="saveperms"){const S=ADM.d.staff,m=S.staff.find(x=>x.id==u),role=S.roles.find(x=>x.name==m.role)||{perms:[]},add=[],rem=[];
  document.querySelectorAll("[data-pp]").forEach(c=>{const p=c.dataset.pp,inRole=role.perms.includes(p);if(c.checked&&!inRole)add.push(p);if(!c.checked&&inRole)rem.push(p)});
  r=await admDo("staff.set_perms",{id:u,add,remove:rem},"🛡 Permissions saved")}
 if(k=="newrole"){ADM.role={isNew:1,rank:10,perms:[],color:"#2f7fd6"};ADM.ed=null;return admRender()}
 if(k=="editrole"){const x=ADM.d.staff.roles.find(q=>q.name==rn);ADM.role=Object.assign({},x);ADM.ed=null;return admRender()}
 if(k=="closerole"){ADM.role=null;return admRender()}
 if(k=="saverole"){const perms=[...document.querySelectorAll("[data-rp]")].filter(c=>c.checked).map(c=>c.dataset.rp);
  r=await admDo("roles.save",{name:$("arn").value.trim(),label:$("arl").value.trim(),rank:+$("arr").value,color:$("arc").value,perms},"🛡 Role saved");if(r)ADM.role=null}
 if(k=="delrole"){if(!confirm("Delete the role “"+rn+"”? Its members lose their staff role."))return;r=await admDo("roles.delete",{name:rn},"Role deleted")}
 if(r){await admLoad("staff");stLoadMe()}}

/* ---------- audit log ---------- */
function admLogTable(L,noTarget){return'<div class="admtbl"><table><tr><th>When</th><th>Staff</th><th>Action</th>'+(noTarget?"":"<th>Player</th>")+"<th>Reason / details</th></tr>"+L.map(x=>{const d=x.detail?Object.entries(x.detail).filter(([k,v])=>v!=null&&k!="sample").map(([k,v])=>k+": "+(typeof v=="object"?JSON.stringify(v):v)).join(" · "):"";
  return'<tr class="'+(x.outcome&&x.outcome!="ok"?"admbad":"")+'"><td>'+admTime(x.created_at)+"</td><td>"+admU(x.actor_id,x.actor_name)+"</td><td><code>"+esc(x.action)+"</code>"+(x.outcome&&x.outcome!="ok"?'<br><small>'+esc(x.outcome)+"</small>":"")+"</td>"+(noTarget?"":"<td>"+admU(x.target_id,x.target_name)+(x.game_id?' <small class="mu">♟ '+x.game_id.slice(0,8)+"</small>":"")+"</td>")+
   "<td>"+esc(x.reason||"")+(d?'<br><small class="mu">'+esc(d.slice(0,300))+"</small>":"")+"</td></tr>"}).join("")+"</table></div>"}
function admLogHTML(){const L=ADM.d.log;
 return'<section class="olc"><div class="sphd"><h2>📜 Audit log'+(L&&!L.all?' <small class="mu">(your own actions)</small>':"")+'</h2><form class="admsearch" data-af="logf"><input class="inp" id="admlogf" placeholder="Filter: user., match., chat.…" value="'+esc(ADM.logF)+'"><button class="btn btn2">Filter</button></form></div>'+
  (L?(L.log.length?admLogTable(L.log)+(L.log.length>=100?'<button class="btn btn2" data-la="more">Load older</button>':""):'<p class="mu">No actions logged.</p>'):'<div class="mpspin"></div>')+"</section>"}

/* ---------- platform settings ---------- */
function admSettingsHTML(){const S=STF.set,m=S.maintenance||{},f=S.features||{},fe=S.featured||{},d=S.defaults||{},r=S.rating||{};
 const tog=(k,l,v)=>'<label class="admchk"><input type="checkbox" data-fk="'+k+'"'+(v?" checked":"")+"> "+l+"</label>";
 return'<section class="olc"><h2>🛠 Maintenance mode</h2><p class="mu">Players see a maintenance screen and can’t start online games. Staff can still use the site.</p>'+tog("m_on","Maintenance mode is ON",m.on)+
  '<label>Message<textarea class="inp" id="asmsg" rows="2" maxlength="300">'+esc(m.msg||"")+'</textarea></label><button class="btn" data-sk="maintenance">Save maintenance</button></section>'+
  '<section class="olc"><h2>🎮 Game modes &amp; features</h2>'+tog("online","Online multiplayer",f.online!==false)+tog("creatures","Horror creatures (bot and online)",f.creatures!==false)+tog("chess960","Chess960",f.chess960!==false)+tog("four_player","Four-player chess (not built yet — saved for later)",!!f.four_player)+
  '<button class="btn" data-sk="features">Save features</button></section>'+
  '<section class="olc"><h2>⭐ Featured mode</h2><label>Text on the Play page (empty = none)<input class="inp" id="asfeat" maxlength="160" value="'+esc(fe.text||"")+'"></label><button class="btn" data-sk="featured">Save</button></section>'+
  '<section class="olc"><h2>⏱ Default time control</h2><select class="inp" id="astc">'+MP_TC.map(([v,l])=>'<option value="'+v+'"'+(d.tc==v?" selected":"")+">"+l+"</option>").join("")+'</select><small class="hlp">Used for players who have never picked one.</small><button class="btn" data-sk="defaults">Save</button></section>'+
  '<section class="olc"><h2>📈 Rating system</h2><div class="admform"><label>K-factor for new players<input class="inp" id="askn" type="number" value="'+(r.k_new??40)+'"></label><label>K-factor after that<input class="inp" id="ask" type="number" value="'+(r.k??20)+'"></label><label>Games counted as “new”<input class="inp" id="asng" type="number" value="'+(r.new_games??10)+'"></label></div><small class="hlp">Higher K = ratings move faster. Applies to games finished from now on.</small><button class="btn" data-sk="rating">Save</button></section>'+
  '<p class="mu admnote">Tournaments and public matchmaking don’t exist yet, so they have no settings here. Server logs, errors and database backups: <a href="'+admSupa()+'" target="_blank" rel="noopener">Supabase dashboard ↗</a></p>'}
async function admSaveSetting(k){const v={};const q=s=>document.querySelector('[data-fk="'+s+'"]');
 if(k=="maintenance"){v.on=q("m_on").checked;v.msg=$("asmsg").value;if(v.on&&!confirm("Turn maintenance mode ON for every player?"))return}
 if(k=="features"){["online","creatures","chess960","four_player"].forEach(x=>v[x]=q(x).checked)}
 if(k=="featured"){v.text=$("asfeat").value}
 if(k=="defaults"){v.tc=$("astc").value}
 if(k=="rating"){v.k_new=+$("askn").value;v.k=+$("ask").value;v.new_games=+$("asng").value}
 const r=await admDo("settings.set",{key:k,value:v},"⚙ Saved");if(r){STF.set[k]=r.value;stApply(k);admRender()}}

/* ---------- events ---------- */
$("adminv").addEventListener("click",e=>{const t=e.target;
 const tb=t.closest("[data-atab]");if(tb&&!tb.disabled){ADM.tab=tb.dataset.atab;ADM.specs=null;admRender();return admLoad(ADM.tab)}
 const au=t.closest("[data-au]");if(au){e.preventDefault();return admOpenUser(au.dataset.au)}
 const ua=t.closest("[data-ua]");if(ua)return admUserAct(ua.dataset.ua);
 const ma=t.closest("[data-ma]");if(ma)return admMatchAct(ma.dataset.ma,ma.dataset.g,ma.dataset.u);
 const ca=t.closest("[data-ca]");if(ca)return admChatAct(ca.dataset.ca);
 const cw=t.closest("[data-cw]");if(cw)return admChatAct("unword",cw.dataset.cw);
 const cs=t.closest("[data-cs]");if(cs){const id=+cs.dataset.cs;if(cs.checked)ADM.sel.add(id);else ADM.sel.delete(id);const b=document.querySelector('[data-ca="delsel"]');if(b){b.disabled=!ADM.sel.size;b.textContent="🗑 Delete selected ("+ADM.sel.size+")"}return}
 const rf=t.closest("[data-rf]");if(rf){ADM.rf=rf.dataset.rf;return admLoad("reports")}
 const ra=t.closest("[data-ra]");if(ra)return admRepAct(ra.dataset.ra,+ra.dataset.r);
 const sa=t.closest("[data-sa]");if(sa)return admStaffAct(sa.dataset.sa,sa);
 const sk=t.closest("[data-sk]");if(sk)return admSaveSetting(sk.dataset.sk);
 const la=t.closest("[data-la]");if(la){const L=ADM.d.log.log;admCall("log.list",{before:L[L.length-1].id,act:ADM.logF||undefined}).then(r=>{ADM.d.log.log=L.concat(r.log);admRender()})}});
$("adminv").addEventListener("submit",async e=>{const f=e.target.closest("[data-af]");if(!f)return;e.preventDefault();const k=f.dataset.af;
 if(k=="search"){ADM.q=$("admq").value.trim();ADM.busy=true;admRender();try{ADM.res=(await admCall("users.search",{q:ADM.q})).users}catch(x){toast("⚠ "+x.message)}ADM.busy=false;admRender()}
 if(k=="note"){const v=$("admnote").value.trim();if(v&&ADM.user){const r=await admDo("user.note",{id:ADM.user.profile.id,text:v},"📝 Note added");if(r)admOpenUser(ADM.user.profile.id)}}
 if(k=="word"){const v=$("admword").value.trim();if(v){const r=await admDo("chat.filter",{add:[v]});if(r){ADM.d.words=r.words;admRender()}}}
 if(k=="logf"){ADM.logF=$("admlogf").value.trim();admLoad("log")}});
// /admin in the address bar opens the dashboard; leaving it restores the normal address
{const _admShow=show;show=function(v){_admShow(v);try{const base=location.pathname.replace(/[^/]*$/,"");
  if(v=="admin"&&!/admin\/?$/.test(location.pathname))history.replaceState(null,"",base+"admin"+location.search+location.hash);
  else if(v!="admin"&&/admin\/?$/.test(location.pathname))history.replaceState(null,"",base+location.search+location.hash)}catch(e){}}}
if(/\/admin\/?$/.test(location.pathname))onWatch(ev=>{if(ADM.routed)return;if(ev=="READY"||ev=="INITIAL_SESSION"||ev=="SIGNED_IN"||ev=="OFFLINE"){ADM.routed=1;show("admin")}});
onWatch(()=>{ADM.info=null;ADM.d={};ADM.user=null;ADM.res=null;if(vw=="admin")adminOpen()});
