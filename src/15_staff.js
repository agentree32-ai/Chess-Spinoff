/* ===================== STAFF, MODERATION & PLATFORM SETTINGS (shared parts) =====================
   Roles and permissions live in the database (migration 0011). Every staff action goes through the
   Edge Function "admin-action", which checks the permission again on the server — the buttons here
   only decide what to show. This file also applies the platform settings (maintenance, feature
   switches, announcements) for everyone, shows staff notices to players and lets anyone report. */
const STF={me:null,roles:{},set:{},sanc:null,ch:null,shown:{}};
const ST_LEGACY={dev:{label:"Owner",color:"#c2368f",rank:100},helper:{label:"Helper",color:"#2f7fd6",rank:50}};
const stRole=r=>STF.roles[r]||ST_LEGACY[r]||null;
const rankOf=r=>{const d=stRole(r);return d?d.rank:0};
const myRank=()=>STF.me?STF.me.rank||0:0;
const stCan=p=>!!(STF.me&&(STF.me.owner||(STF.me.perms||[]).includes(p)));
const stIsStaff=()=>myRank()>0;
function roleBadge(r){const d=stRole(r);if(!d)return"";return' <i class="rbadge" style="background:'+esc(d.color||"#2f7fd6")+'" title="MateIQ '+esc(d.label)+'">'+esc(String(d.label).toUpperCase())+"</i>"}
// feature switches (default: on)
function stFeat(k){const f=STF.set.features||{};return f[k]!==false&&(k!="four_player"||!!f[k])}

/* ---------- calling the server ---------- */
async function admCall(action,args){if(!ON.sb||!ON.user)throw new Error("Please log in.");
 const r=await ON.sb.functions.invoke("admin-action",{body:Object.assign({action},args||{})});
 if(r.error){let j={};try{j=await r.error.context.json()}catch(e){}const st=r.error.context&&r.error.context.status;
  throw new Error(j.error||(r.error.name=="FunctionsFetchError"||st==404?"The staff server isn’t reachable — deploy the admin-action Edge Function in Supabase.":st==401?"The admin-action Edge Function refused the login — turn “Verify JWT” off for it in Supabase.":"The staff server had an error"+(st?" ("+st+")":"")+" — check the admin-action logs in Supabase."))}
 return r.data}

/* ---------- a small form dialog: resolves to the values, or null if cancelled ---------- */
function admAsk(o){return new Promise(res=>{const d=document.createElement("div");d.className="zpop admask";
 const F=(o.fields||[]).concat(o.reason?[{k:"reason",l:o.reason===true?"Reason (saved in the audit log)":o.reason,t:"textarea",req:o.reasonReq!==false}]:[]);
 const fld=f=>{const id="aq_"+f.k,v=f.v==null?"":f.v;
  if(f.t=="select")return'<label for="'+id+'">'+esc(f.l)+'</label><select class="inp" id="'+id+'">'+f.o.map(([a,b])=>'<option value="'+esc(a)+'"'+(String(a)==String(v)?" selected":"")+">"+esc(b)+"</option>").join("")+"</select>";
  if(f.t=="check")return'<label class="admchk"><input type="checkbox" id="'+id+'"'+(v?" checked":"")+"> "+esc(f.l)+"</label>";
  if(f.t=="textarea")return'<label for="'+id+'">'+esc(f.l)+'</label><textarea class="inp" id="'+id+'" rows="2" maxlength="'+(f.max||300)+'">'+esc(v)+"</textarea>";
  return'<label for="'+id+'">'+esc(f.l)+'</label><input class="inp" id="'+id+'" type="'+(f.t||"text")+'" value="'+esc(v)+'"'+(f.max?' maxlength="'+f.max+'"':"")+">"};
 d.innerHTML='<div class="zpc admdlg" role="dialog"><h2>'+esc(o.title)+"</h2>"+(o.text?'<p class="mu">'+o.text+"</p>":"")+F.map(fld).join("")+'<small class="cherr" role="alert"></small>'+
  '<div class="crbtns"><button class="btn'+(o.danger?" bdang":"")+'" data-ok>'+esc(o.ok||"Confirm")+'</button><button class="btn btn2" data-no>Cancel</button></div></div>';
 const done=v=>{d.remove();res(v)};
 d.onclick=e=>{if(e.target==d||e.target.closest("[data-no]"))return done(null);if(!e.target.closest("[data-ok]"))return;
  const out={};for(const f of F){const el=d.querySelector("#aq_"+f.k);out[f.k]=f.t=="check"?el.checked:el.value.trim();
   if(f.req&&!out[f.k]){d.querySelector(".cherr").textContent="Please fill in: "+f.l;return}}
  if(o.confirmWord&&String(out.confirm||"").toLowerCase()!=o.confirmWord.toLowerCase()){d.querySelector(".cherr").textContent="Type "+o.confirmWord+" to confirm.";return}
  done(out)};
 d.addEventListener("keydown",e=>{if(e.key=="Escape")done(null)});document.body.appendChild(d);const f=d.querySelector("input,select,textarea");if(f)f.focus()})}
async function admDo(action,args,okMsg){try{const r=await admCall(action,args);if(okMsg)toast(okMsg);return r||{}}catch(e){toast("⚠ "+e.message);return null}}
const MUTE_OPTS=[[10,"10 minutes"],[60,"1 hour"],[360,"6 hours"],[1440,"24 hours"],[4320,"3 days"],[10080,"7 days"]];
async function stMute(uid,name){const perm=stCan("chat.ban");
 const v=await admAsk({title:"⛔ Mute or unmute "+(name||"player")+" in chat",text:"A staff mute applies to everyone: they can’t post in any chat until it ends.",fields:[{k:"min",l:"What to do",t:"select",o:MUTE_OPTS.map(([a,b])=>[a,"Mute for "+b]).concat(perm?[["perm","Ban from chat permanently"]]:[]).concat([["un","🔊 Unmute (lift their mute)"]]),v:60}],reason:true,ok:"Apply"});
 if(!v)return;if(v.min=="un")return admDo("user.unmute",{id:uid,reason:v.reason},"🔊 "+(name||"Player")+" is unmuted");return admDo("user.mute",{id:uid,minutes:v.min=="perm"?0:+v.min,permanent:v.min=="perm",reason:v.reason},"⛔ "+(name||"Player")+" is muted")}
async function stWarn(uid,name){const v=await admAsk({title:"⚠ Warn "+(name||"player"),text:"They see this message as a warning from MateIQ staff.",reason:"Warning message",ok:"Send warning"});
 if(v)return admDo("user.warn",{id:uid,reason:v.reason},"⚠ Warning sent")}

/* ---------- loading: settings for everyone, staff info + notices for signed-in players ---------- */
async function stLoadSettings(){if(!ON.sb)return;const{data,error}=await ON.sb.from("app_settings").select("key,value");if(error)return;
 (data||[]).forEach(r=>STF.set[r.key]=r.value);stApply()}
async function stLoadMe(){STF.me=null;STF.sanc=null;if(!ON.sb)return;
 const rr=await ON.sb.from("staff_roles").select("name,label,color,rank");if(!rr.error){STF.roles={};(rr.data||[]).forEach(r=>STF.roles[r.name]=r)}
 if(!ON.user)return stApply();
 const{data,error}=await ON.sb.rpc("my_staff");if(!error&&data)STF.me=data;
 const s=await ON.sb.from("user_sanctions").select("*").eq("user_id",ON.user.id).maybeSingle();if(!s.error)STF.sanc=s.data;
 const n=await ON.sb.from("user_notices").select("*").eq("user_id",ON.user.id).is("read_at",null).order("created_at",{ascending:true}).limit(10);
 if(!n.error)(n.data||[]).forEach(stNotice);
 stApply();if(typeof acctRender=="function")acctRender()}
function stSub(){if(!ON.sb||STF.ch)return;
 const c=ON.sb.channel("mateiq-settings").on("postgres_changes",{event:"*",schema:"public",table:"app_settings"},p=>{if(p.new&&p.new.key){STF.set[p.new.key]=p.new.value;stApply(p.new.key)}});
 if(ON.user)c.on("postgres_changes",{event:"INSERT",schema:"public",table:"user_notices",filter:"user_id=eq."+ON.user.id},p=>stNotice(p.new));
 c.subscribe();STF.ch=c}
function stUnsub(){if(STF.ch){try{ON.sb.removeChannel(STF.ch)}catch(e){}STF.ch=null}}

/* ---------- notices from staff ---------- */
const ST_NIC={warning:"⚠",notice:"🛡",sanction:"⛔",logout:"🔒",kick:"🚪"};
function stNotice(n){if(!n||STF.shown[n.id])return;STF.shown[n.id]=1;
 if(n.kind=="kick"){toast(ST_NIC.kick+" "+n.body);
  if(typeof MP!="undefined"&&MP.g&&n.game_id&&(MP.g.id==n.game_id||n.body.includes("restarted"))){if(n.body.includes("restarted"))mpOpenGame(n.game_id);else mpSync()}
  if(typeof SP!="undefined"&&SP.g&&SP.g.id==n.game_id){spLeave()}
  stRead(n);return}
 const o=document.createElement("div");o.className="zpop stn";
 o.innerHTML='<div class="zpc"><div class="crbig">'+(ST_NIC[n.kind]||"🛡")+"</div><h2>"+({warning:"A warning from MateIQ staff",sanction:"Moderation notice",logout:"You’re being logged out",notice:"A message from MateIQ staff"}[n.kind]||"Notice")+
  '</h2><p>'+esc(n.body)+'</p><small class="mu">'+new Date(n.created_at).toLocaleString()+'</small><div class="crbtns"><button class="btn">OK</button></div></div>';
 o.onclick=e=>{if(e.target.closest(".btn")){o.remove();stRead(n);if(n.kind=="logout")ON.sb.auth.signOut()}};document.body.appendChild(o);
 if(n.kind=="logout"){stRead(n);setTimeout(()=>{if(ON.user)ON.sb.auth.signOut()},8000)}
 if(n.kind=="sanction")ON.sb.from("user_sanctions").select("*").eq("user_id",ON.user.id).maybeSingle().then(r=>{if(!r.error)STF.sanc=r.data})}
function stRead(n){if(ON.sb&&n.id)ON.sb.from("user_notices").update({read_at:new Date().toISOString()}).eq("id",n.id).then(()=>{},()=>{})}

/* ---------- applying the platform settings ---------- */
function stApply(k){const m=STF.set.maintenance||{},a=STF.set.announcement||{};
 // maintenance: a full-screen notice for players, a thin bar for staff
 let mo=document.getElementById("maint");
 if(m.on&&!stIsStaff()){if(!mo){mo=document.createElement("div");mo.id="maint";document.body.appendChild(mo)}
  mo.className="maint";mo.innerHTML='<div><div class="crbig">🛠</div><h1>Maintenance</h1><p>'+esc(m.msg||"MateIQ is being updated. Please come back in a few minutes.")+'</p><small class="mu">This page updates by itself when we’re back.</small><br><button class="lnk" onclick="this.closest(\'.maint\').remove();auShow(\'login\')">Staff log in</button></div>'}
 else if(m.on){if(!mo){mo=document.createElement("div");mo.id="maint";document.body.appendChild(mo)}mo.className="maintbar";mo.innerHTML="🛠 Maintenance mode is ON — players see the maintenance screen. <button class=\"lnk\" data-v=\"admin\">Admin</button>"}
 else if(mo)mo.remove();
 // announcement banner (each announcement can be dismissed once)
 let ab=document.getElementById("annb");const gone=lsGet("annx",0);
 if(a.text&&a.id!=gone){if(!ab){ab=document.createElement("div");ab.id="annb";const top=document.getElementById("top");top.parentNode.insertBefore(ab,top.nextSibling)}
  ab.className="annb an-"+(a.level||"info");ab.innerHTML="<span>📢 "+esc(a.text)+'</span><button class="sbtn" data-annx="'+a.id+'" aria-label="Dismiss">✕</button>'}
 else if(ab)ab.remove();
 // default time control for players who never picked one
 const d=STF.set.defaults||{};if(d.tc&&typeof MP!="undefined"&&!(lsGet("mpset",{}).tc))MP.tc=d.tc;
 if(k||true){if(vw=="play"&&typeof playRender=="function")playRender();if(vw=="online"&&typeof mpRender=="function"&&!(MP.g))mpRender();if(vw=="admin"&&typeof admRender=="function"&&k)admRender()}}
document.addEventListener("click",e=>{const x=e.target.closest("[data-annx]");if(x){lsSet("annx",+x.dataset.annx);stApply()}});

/* ---------- reporting (everyone) ---------- */
const REP_KINDS=[["behaviour","Rude or abusive behaviour"],["chat","Offensive chat message"],["cheating","Cheating / engine use"],["username","Inappropriate username or picture"],["bug","A bug or technical problem"],["other","Something else"]];
async function stReport(o){if(!ON.user)return auShow("login");
 const v=await admAsk({title:"⚑ Report"+(o.name?" "+o.name:""),text:o.msg?"Message: “"+esc(o.msg.slice(0,140))+"”":"MateIQ staff will look at it. False reports can lead to a warning.",
  fields:[{k:"kind",l:"What’s wrong?",t:"select",o:REP_KINDS,v:o.kind||(o.msg?"chat":"behaviour")},{k:"details",l:"Details (optional)",t:"textarea",max:500}],ok:"Send report"});
 if(!v)return;const row={kind:v.kind,details:v.details||""};if(o.target)row.target_id=o.target;if(o.game)row.game_id=o.game;if(o.message)row.message_id=+o.message;
 const{error}=await ON.sb.from("reports").insert(row);
 if(error)return toast("⚠ "+(/report|yourself|message/i.test(error.message)?error.message:"Couldn’t send the report — has the 0011 migration been run?"));toast("✅ Thanks — your report was sent to MateIQ staff")}

/* ---------- chat: tools on each message ---------- */
function staffMsgTools(m){if(!ON.user||!m.sender_id)return"";const me=m.sender_id==ON.user.id;let h="";
 if(!me)h+='<button class="cmx" data-rep="'+m.id+'" data-repu="'+m.sender_id+'" data-sname="'+esc(m.sender_name)+'" title="Report this message">⚑</button>';
 if(m.game_id||!stIsStaff())return h;const lower=me||rankOf(m.sender_role)<myRank();if(!lower)return h;
 if(stCan("chat.delete"))h+='<button class="cmx" data-sdel="'+m.id+'" title="Delete this message for everyone (staff)">🗑</button>';
 if(!me&&stCan("chat.mute"))h+='<button class="cmx" data-smute="'+m.sender_id+'" data-sname="'+esc(m.sender_name)+'" title="Mute or unmute this player in chat for everyone (staff)">⛔</button>';
 return h}
function soRemoved(id){if(!id)return;const f=a=>{const i=a.findIndex(m=>m.id==id);if(i<0)return false;a.splice(i,1);return true};
 if(f(SO.lob))soPaint("lobby");Object.keys(SO.game).forEach(k=>{if(f(SO.game[k]))soPaint(k)})}
async function stDelMsg(id){const r=await admDo("chat.delete",{id:+id},"🗑 Message deleted");if(r&&r.deleted)r.deleted.forEach(soRemoved)}

/* ---------- profile: report button + staff box ---------- */
function staffProfHTML(p,own){if(!ON.user)return"";
 const ren=STF.me&&STF.me.owner&&!STF.me.suspended?'<button class="sbtn" data-sren="'+p.id+'" data-sname="'+esc(p.username)+'">✎ Change username</button>':"";
 if(own){let h=ren?'<section class="olc stf"><div class="stfb" style="margin:0">'+ren+"</div></section>":"";if(stIsStaff())h+='<section class="olc stf"><h2>🛡 You are MateIQ '+esc((stRole(STF.me.role)||{}).label||"staff")+'</h2><p class="mu">'+(STF.me.suspended?"Your staff powers are suspended.":(STF.me.owner?"You have every permission.":(STF.me.perms||[]).length+" permissions."))+'</p><button class="btn" data-v="admin">Open the admin dashboard</button></section>';
  const s=STF.sanc,lv=x=>x&&(/infinity/i.test(String(x))||Date.parse(x)>Date.now());
  if(s&&lv(s.chat_muted_until))h+='<section class="olc stf"><p style="margin:0">⛔ '+(/infinity/i.test(String(s.chat_muted_until))?"You’re banned from chat.":"You’re muted in chat until "+new Date(s.chat_muted_until).toLocaleString()+".")+(s.mute_reason?" Reason: "+esc(s.mute_reason):"")+"</p></section>";
  if(s&&lv(s.play_blocked_until))h+='<section class="olc stf"><p style="margin:0">🚫 You can’t start online games until '+(/infinity/i.test(String(s.play_blocked_until))?"further notice":new Date(s.play_blocked_until).toLocaleString())+"."+(s.play_reason?" Reason: "+esc(s.play_reason):"")+"</p></section>";
  return h}
 const pm=typeof SO!="undefined"&&SO.muted.includes(p.id);
 let h='<section class="olc stf"><div class="stfb" style="margin:0"><button class="sbtn" data-prep="'+p.id+'">⚑ Report '+esc(p.username)+"</button>"+
  (pm?'<button class="sbtn" data-unmute="'+p.id+'" title="Show their chat messages again">🔊 Unmute (just for you)</button>':'<button class="sbtn" data-mute="'+p.id+'" data-mn="'+esc(p.username)+'" title="Hide their chat messages — only for you">🔇 Mute (just for you)</button>')+ren;
 if(stCan("users.view")&&rankOf(p.role)<myRank()){h+='<button class="sbtn" data-admu="'+p.id+'">🛡 Open in admin</button>';
  if(stCan("warn.issue"))h+='<button class="sbtn" data-stw="'+p.id+'">⚠ Warn</button>';if(stCan("chat.mute"))h+='<button class="sbtn" data-stm="'+p.id+'">⛔ Mute / unmute</button>';
  if(stCan("staff.manage")&&p.kind!="guest")h+='<button class="sbtn" data-srole="'+p.id+'">🛡 Give a role</button>'}
 return h+"</div></section>"}

document.addEventListener("click",e=>{const t=e.target;
 const d=t.closest("[data-sdel]");if(d){e.stopPropagation();return stDelMsg(d.dataset.sdel)}
 const m=t.closest("[data-smute]");if(m){e.stopPropagation();return stMute(m.dataset.smute,m.dataset.sname)}
 const r=t.closest("[data-rep]");if(r){e.stopPropagation();const box=r.closest(".cm"),body=box&&box.querySelector(".cmb");return stReport({target:r.dataset.repu,message:r.dataset.rep,name:r.dataset.sname,msg:body?body.textContent:""})}
 const pr=t.closest("[data-prep]");if(pr&&HIST.p)return stReport({target:pr.dataset.prep,name:HIST.p.username});
 const au=t.closest("[data-admu]");if(au){ADM.want={tab:"users",user:au.dataset.admu};return show("admin")}
 const sw=t.closest("[data-stw]");if(sw&&HIST.p)return stWarn(sw.dataset.stw,HIST.p.username);
 const sm=t.closest("[data-stm]");if(sm&&HIST.p)return stMute(sm.dataset.stm,HIST.p.username);
 const sg=t.closest("[data-srole]");if(sg&&HIST.p){e.stopPropagation();return stGiveRole(HIST.p)}
 const sr=t.closest("[data-sren]");if(sr){e.stopPropagation();return stRename(sr.dataset.sren,sr.dataset.sname)}},true);
// give or remove a staff role (only roles below your own rank; the server checks again)
async function stGiveRole(p){const roles=Object.values(STF.roles).filter(r=>r.rank<myRank()).sort((a,b)=>b.rank-a.rank);
 if(!roles.length)return toast("No roles below your rank — create one in Admin → Staff.");
 const v=await admAsk({title:"🛡 Staff role for "+p.username,text:"They get the new tools after reloading the page. Fine-tune single permissions in Admin → Staff.",fields:[{k:"role",l:"Role",t:"select",o:[["","No role (regular player)"]].concat(roles.map(r=>[r.name,r.label+" (rank "+r.rank+")"])),v:p.role||""}],reason:true,ok:"Save role"});
 if(!v||(v.role||null)==(p.role||null))return;const r=await admDo("staff.set_role",{id:p.id,role:v.role||null,reason:v.reason},v.role?"🛡 "+p.username+" is now "+((stRole(v.role)||{}).label||v.role):"🛡 Role removed");
 if(r){if(HIST.p&&HIST.p.id==p.id){HIST.p.role=v.role||null;try{profRender()}catch(e){}}if(typeof SO!="undefined"&&SO.prof[p.id])SO.prof[p.id].ro=v.role||null}}
// owner only: rename anyone, themselves included (the server checks this again)
async function stRename(id,name){const self=ON.user&&id==ON.user.id;
 const v=await admAsk({title:"✎ Change "+(self?"your":esc(name)+"’s")+" username",text:"3–20 letters, numbers or underscores."+(self?"":" Username-only accounts log in with the new name from now on — the player is told."),fields:[{k:"u",l:"New username",v:name,max:20,req:1}],reason:self?"Reason (optional)":true,reasonReq:!self,ok:"Change username"});
 if(!v||v.u==name)return;const r=await admDo("user.edit",{id,username:v.u,reason:v.reason},"✎ Username changed to "+v.u);if(!r)return;
 if(self){ON.profile.username=r.username||v.u;P.name=ON.profile.username;psave();if(typeof auRefreshUI=="function")auRefreshUI()}
 if(typeof HIST!="undefined"&&HIST.p&&HIST.p.id==id){HIST.p.username=r.username||v.u;try{profRender()}catch(e){}}
 if(typeof SO!="undefined"&&SO.prof[id])SO.prof[id].n=r.username||v.u;if(typeof ADM!="undefined"&&vw=="admin"&&ADM.user)admOpenUser(id)}

if(typeof onWatch=="function")onWatch(ev=>{stUnsub();stLoadSettings();stLoadMe().then(()=>{if(typeof soRepaintAll=="function")soRepaintAll()});if(ON.sb)stSub()});
