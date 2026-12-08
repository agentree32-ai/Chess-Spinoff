/* ===================== ONLINE · SUPABASE CONNECTION ===================== */
/* Public configuration only. The publishable key is meant to be in the page;
   every table is protected by Row Level Security. Privileged work happens in
   Supabase Edge Functions, which hold the service-role key server-side. */
const SB_URL="https://qzgovhutdbtdujjtnaym.supabase.co",SB_KEY="sb_publishable_dAMxcHFUOECghmZ9aZDV7w_ZfShVAy1";
const SB_UDOM="users.mateiq.invalid"; // internal address domain for username-only accounts (can never receive mail)
const ON={sb:null,off:false,ready:false,user:null,profile:null,stats:null,err:"",subs:[]};
function onWatch(f){ON.subs.push(f);if(ON.ready)f("READY")}
function onEmit(ev){ON.subs.forEach(f=>{try{f(ev)}catch(e){console.error(e)}})}
function onIsGuest(){return !!(ON.user&&(ON.user.is_anonymous||(ON.profile&&ON.profile.kind=="guest")))}
function onName(){return ON.profile?ON.profile.username:""}
/* Profile columns added by later migrations (role: 0009, avatar_img: 0010). If the database doesn't
   have them yet, queries are retried without them so the site keeps working. */
let PCOLS_X=",role,avatar_img";
async function profQ(base,fn){let r=await fn(ON.sb.from("profiles").select(base+PCOLS_X));
 if(r.error&&PCOLS_X&&/column|42703|schema cache/i.test((r.error.message||"")+(r.error.code||""))){PCOLS_X="";r=await fn(ON.sb.from("profiles").select(base))}return r}
const profImg=p=>p&&typeof p.avatar_img=="string"&&/^data:image\//.test(p.avatar_img)?p.avatar_img:"";
async function onLoadProfile(){if(!ON.user){ON.profile=ON.stats=null;return}
 const{data,error}=await profQ("id,username,kind,avatar,country,bio,created_at,last_seen,player_stats(games,wins,losses,draws,rating,win_rate)",q=>q.eq("id",ON.user.id).maybeSingle());
 if(error){ON.err=error.message;console.warn("MateIQ profile:",error.message);return}
 ON.err="";ON.profile=data;ON.stats=data?(Array.isArray(data.player_stats)?data.player_stats[0]:data.player_stats)||null:null}
async function onAuthChanged(ev,session){ON.user=session?session.user:null;await onLoadProfile();ON.ready=true;onEmit(ev)}
function onlineInit(){
 if(!window.supabase||!supabase.createClient){ON.off=true;console.warn("MateIQ: Supabase library not loaded — online features unavailable");setTimeout(()=>{ON.ready=true;onEmit("OFFLINE")},0);return}
 ON.sb=supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:"mateiq-auth"}});
 // Never await Supabase calls inside this callback (it can deadlock the auth lock) — defer instead.
 ON.sb.auth.onAuthStateChange((ev,session)=>{setTimeout(()=>onAuthChanged(ev,session),0)});
 setInterval(()=>{if(ON.user&&!document.hidden)ON.sb.rpc("touch_presence").then(()=>{},()=>{})},60000)}
onlineInit();
