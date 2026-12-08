/* ===================== STAFF ROLES (Dev / Helper) =====================
   profiles.role is 'dev', 'helper' or empty. Players can't change it: only a dev can (through the
   database function staff_set_role) or the owner in Supabase. Every staff action below is checked
   again by the database (migration 0009) and logged in private.staff_log — these buttons only call it. */
const ROLES={dev:{t:"DEV",n:"Developer",r:2},helper:{t:"HELPER",n:"Helper",r:1}};
const rankOf=r=>ROLES[r]?ROLES[r].r:0;
const myRank=()=>rankOf(ON.profile&&ON.profile.role);
function roleBadge(r){const d=ROLES[r];return d?' <i class="rbadge rb-'+r+'" title="MateIQ '+d.n+'">'+d.t+"</i>":""}
// tools on a live-chat message (staff only; never in private game chats)
function staffMsgTools(m){if(m.game_id||myRank()<1||!m.sender_id||!ON.user)return"";const me=m.sender_id==ON.user.id;
 if(!me&&rankOf(m.sender_role)>=myRank())return"";
 return'<button class="cmx" data-sdel="'+m.id+'" title="Delete this message for everyone (staff)">🗑</button>'+(me?"":'<button class="cmx" data-smute="'+m.sender_id+'" data-sname="'+esc(m.sender_name)+'" title="Chat-mute this player (staff)">⛔</button>')}
// a message was deleted (by staff, or the nightly cleanup): drop it everywhere
function soRemoved(id){if(!id)return;const f=a=>{const i=a.findIndex(m=>m.id==id);if(i<0)return false;a.splice(i,1);return true};
 if(f(SO.lob))soPaint("lobby");Object.keys(SO.game).forEach(k=>{if(f(SO.game[k]))soPaint(k)})}
const STAFF_MUTE=[[10,"10 min"],[60,"1 hour"],[1440,"24 hours"],[10080,"7 days"]];
function staffMutePop(uid,name){const o=document.createElement("div");o.className="zpop";
 o.innerHTML='<div class="zpc"><h2>⛔ Chat-mute '+esc(name||"this player")+'</h2><p class="mu">They can’t post in any chat until the mute ends. Staff actions are logged.</p><div class="stfb">'+
  STAFF_MUTE.map(([m,l])=>'<button class="btn btn2" data-mm="'+m+'">'+l+"</button>").join("")+'</div><button class="btn" data-mm="x">Cancel</button></div>';
 o.onclick=e=>{const b=e.target.closest("[data-mm]");if(e.target==o||(b&&b.dataset.mm=="x"))return o.remove();if(b){o.remove();staffMute(uid,+b.dataset.mm,name)}};document.body.appendChild(o)}
async function staffMute(uid,min,name){const{error}=await ON.sb.rpc("staff_mute",{p_user:uid,p_minutes:min});if(error)return toast("⚠ "+error.message);
 toast(min?"⛔ "+(name||"Player")+" is muted for "+STAFF_MUTE.find(x=>x[0]==min)[1]:"✅ "+(name||"Player")+" can chat again");if(vw=="profile"&&HIST.p&&HIST.p.id==uid)profLoad(uid)}
async function staffDel(id){if(!confirm("Delete this message for everyone?"))return;const{error}=await ON.sb.rpc("staff_delete_message",{p_id:+id});
 if(error)return toast("⚠ "+error.message);soRemoved(+id);toast("🗑 Message deleted")}
async function staffRole(uid,role,name){if(!confirm(role?"Make "+name+" a "+ROLES[role].n+"?":"Remove "+name+"’s staff role?"))return;
 const{error}=await ON.sb.rpc("staff_set_role",{p_user:uid,p_role:role});if(error)return toast("⚠ "+error.message);toast("✅ Role updated");profLoad(uid)}
// staff box on a profile page
function staffProfHTML(p,own){const mr=myRank(),pr=rankOf(p.role),mu=p.chat_muted_until&&Date.parse(p.chat_muted_until)>Date.now();
 const until=mu?new Date(p.chat_muted_until).toLocaleString(undefined,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):"";
 if(own)return mr?'<section class="olc stf"><h2>🛡 Staff tools</h2><p class="mu" style="margin:0">'+(mr==2?"As a dev you can delete live-chat messages, chat-mute players and helpers, and give or remove roles from a player’s profile.":"As a helper you can delete live-chat messages and chat-mute players — from the chat (🗑 / ⛔) or from their profile.")+" Every action is logged.</p></section>":
  mu?'<section class="olc stf"><p style="margin:0">⛔ You’re muted in chat until '+until+".</p></section>":"";
 if(!mr)return"";
 if(pr>=mr)return'<section class="olc stf"><p class="mu" style="margin:0">🛡 '+esc(p.username)+" is staff of your rank or higher.</p></section>";
 const nm=esc(p.username);let h='<section class="olc stf"><h2>🛡 Staff tools</h2><p class="mu">'+(mu?"⛔ Muted in chat until <b>"+until+"</b>.":"Not muted.")+'</p><div class="stfb">'+
  '<button class="sbtn" data-stf="mute">⛔ Chat-mute…</button>'+(mu?'<button class="sbtn" data-stf="unmute">✅ Unmute</button>':"")+"</div>";
 if(mr==2)h+=p.kind=="guest"?'<p class="mu" style="margin:10px 0 0">Guests can’t get a role.</p>':
  '<div class="stfb" style="margin-top:10px">'+(p.role!="helper"?'<button class="sbtn" data-stf="helper">Make helper</button>':"")+'<button class="sbtn" data-stf="dev">Make dev</button>'+(p.role?'<button class="sbtn" data-stf="none">Remove role</button>':"")+"</div>";
 return h+"</section>"}
document.addEventListener("click",e=>{const t=e.target;
 const d=t.closest("[data-sdel]");if(d){e.stopPropagation();return staffDel(d.dataset.sdel)}
 const m=t.closest("[data-smute]");if(m){e.stopPropagation();return staffMutePop(m.dataset.smute,m.dataset.sname)}
 const s=t.closest("[data-stf]");if(s&&HIST.p){const k=s.dataset.stf,p=HIST.p;
  if(k=="mute")staffMutePop(p.id,p.username);else if(k=="unmute")staffMute(p.id,0,p.username);else staffRole(p.id,k=="none"?null:k,p.username)}},true);
