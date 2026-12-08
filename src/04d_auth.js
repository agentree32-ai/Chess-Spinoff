/* ===================== ONLINE · ACCOUNTS (welcome, log in, sign up, guest) ===================== */
const auEl=id=>document.getElementById(id);
const SITE_URL=/^https?:$/.test(location.protocol)?location.origin+location.pathname.replace(/admin\/?$/,""):"https://mateiq.netlify.app/";
const GUEST_NOTE="Guest mode: Your account information, game history and progress will not be permanently saved. Create an account to keep your progress.";
const AU={scr:"",tab:"email",msg:"",ok:"",busy:false,next:"",had:false,first:true,email:"",hashErr:"",hashType:"",unT:0,synced:""};
// Read confirmation / recovery results from the link before Supabase tidies the address bar.
(function(){const h=new URLSearchParams(location.hash.slice(1)),q=new URLSearchParams(location.search);
 const d=h.get("error_description")||q.get("error_description");if(d)AU.hashErr=d.replace(/\+/g," ");AU.hashType=h.get("type")||""})();

function pwProblem(pw,un){if(pw.length<8)return"Password must be at least 8 characters";if(pw.length>72)return"Password must be at most 72 characters";
 if(!/[a-z]/.test(pw)||!/[A-Z]/.test(pw)||!/[0-9]/.test(pw))return"Password needs a lowercase letter, an uppercase letter and a number";
 if(un&&pw.toLowerCase().includes(un.toLowerCase()))return"Password must not contain your username";return null}
function unProblem(un){if(!un)return"Choose a username";if(un.length<3)return"Username must be at least 3 characters";if(un.length>20)return"Username must be at most 20 characters";
 if(!/^[A-Za-z0-9_]+$/.test(un))return"Use only letters, numbers and underscores";return null}
const emailOk=e=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)&&!e.toLowerCase().endsWith("@"+SB_UDOM);
function auErrMsg(e){const m=String((e&&(e.message||e.error_description||e.msg))||e||""),c=(e&&e.code)||"";
 if(/Invalid login credentials/i.test(m)||c=="invalid_credentials")return"Wrong email/username or password.";
 if(/Email not confirmed/i.test(m)||c=="email_not_confirmed")return"NOTCONF";
 if(/already registered|already been registered|already exists/i.test(m)||c=="user_already_exists")return"An account with this email already exists. Log in instead, or reset your password.";
 if(/Database error saving new user/i.test(m))return"That username was just taken. Please choose another one.";
 if(/rate limit|too many|over_request|over_email/i.test(m+c)||(e&&e.status==429))return"Too many attempts. Please wait a few minutes and try again.";
 if(c=="weak_password"||/weak|password should|password is known/i.test(m))return"That password is too weak. Use at least 8 characters with lowercase and uppercase letters and a number.";
 if(c=="same_password"||/should be different/i.test(m))return"Your new password must be different from your current one.";
 if(/not authorized|email_address_not_authorized/i.test(m+c))return"Email sign-up isn't available yet: the site's email service hasn't been set up. Create a username account or continue as a guest.";
 if(/Error sending .*email/i.test(m))return"We couldn’t send the email right now. Please try again in a few minutes. If it keeps happening, create a username account or continue as a guest.";
 if(/email.*invalid|invalid.*email|email_address_invalid/i.test(m+c))return"That email address doesn't look valid.";
 if(/Anonymous sign-ins are disabled/i.test(m))return"Guest mode is switched off on the server right now.";
 if(/Failed to fetch|NetworkError|Load failed|FunctionsFetchError|Failed to send a request/i.test(m+(e&&e.name||"")))return"Couldn't reach the server. Check your internet connection and try again.";
 if(/session missing|not logged in|JWT expired/i.test(m))return"Your session has expired. Please log in again.";
 return m||"Something went wrong. Please try again."}

/* ---------- screens ---------- */
function auField(id,label,type,attrs){return'<label class="afl" for="'+id+'">'+label+'</label><div class="afw"><input class="inp" id="'+id+'" type="'+type+'" '+(attrs||"")+">"+
 (type=="password"?'<button type="button" class="aeye" data-eye="'+id+'" aria-label="Show password" title="Show password">👁</button>':"")+"</div>"}
const auRules='<ul class="arules" id="arul"><li data-r="len">8+ characters</li><li data-r="low">Lowercase letter</li><li data-r="up">Uppercase letter</li><li data-r="num">Number</li></ul>';
const auBack=(to,t)=>'<button type="button" class="aback" data-au="'+to+'">← '+(t||"Back")+"</button>";
function auShow(s){AU.scr=s;const el=auEl("auth");acctMenu(false);
 if(!s){el.hidden=true;el.innerHTML="";document.body.classList.remove("authing");return}
 el.hidden=false;document.body.classList.add("authing");let h="";
 if(s=="welcome"){h='<div class="alogo">🤯</div><h1>MateIQ</h1><p class="asub">Play bots, train with puzzles and lessons, and challenge friends online.</p><div id="amsg"></div>'+
  (ON.off?'<p class="adisc">Online features couldn’t load (no connection to the MateIQ server). You can still play offline on this device.</p><button class="btn" data-au="offline">Play offline</button>':
  '<button class="btn" data-au="login">Log in</button><button class="btn btn2" data-au="register">Create account</button><button class="btn btn2 aguest" data-au="guest">Continue as Guest</button><p class="adisc" id="agnote">'+GUEST_NOTE+"</p>")}
 else if(s=="login")h=auBack("welcome")+'<h2>Log in</h2><form id="auf" novalidate>'+auField("auid","Email or username","text",'autocomplete="username" autocapitalize="none" spellcheck="false" value="'+esc(AU.email)+'"')+auField("aupw","Password","password",'autocomplete="current-password"')+
  '<div id="amsg"></div><button class="btn" type="submit">Log in</button></form><div class="acenter"><button type="button" class="lnk" data-au="forgot">Forgot password?</button></div><p class="asw">New to MateIQ? <button type="button" class="lnk" data-au="register">Create an account</button></p>';
 else if(s=="register"){const em=AU.tab=="email";h=auBack("welcome")+'<h2>Create account</h2><div class="atabs" role="tablist"><button type="button" role="tab" data-tab="email" class="'+(em?"on":"")+'">With email</button><button type="button" role="tab" data-tab="user" class="'+(em?"":"on")+'">Username only</button></div><form id="auf" novalidate>'+
  (em?auField("auem","Email","email",'autocomplete="email" autocapitalize="none" spellcheck="false"'):'<p class="ahint mu" style="margin:8px 0 0">No email needed. You’ll log in with your username and password.</p>')+
  auField("auun","Username","text",'autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20"')+'<small class="ahint" id="aun">3–20 letters, numbers or underscores. This is your public name.</small>'+
  auField("aupw","Password","password",'autocomplete="new-password"')+auRules+auField("aupw2","Confirm password","password",'autocomplete="new-password"')+
  (em?"":'<label class="achk"><input type="checkbox" id="auack"> I understand that without an email, a forgotten password can’t be recovered.</label>')+
  '<div id="amsg"></div><button class="btn" type="submit">Create account</button></form><p class="asw">Already have an account? <button type="button" class="lnk" data-au="login">Log in</button></p>'}
 else if(s=="forgot")h=auBack("login","Back to log in")+'<h2>Reset password</h2><p class="mu" style="margin:0 0 4px;font-size:14px">Enter the email you registered with and we’ll send you a link to choose a new password.</p><form id="auf" novalidate>'+
  auField("auem","Email","email",'autocomplete="email" autocapitalize="none" value="'+esc(AU.email.includes("@")?AU.email:"")+'"')+'<div id="amsg"></div><button class="btn" type="submit">Send reset link</button></form><p class="adisc">Username-only accounts have no email, so their password can’t be reset. If you’re still logged in on another device, you can change it under Settings → Account.</p>';
 else if(s=="check")h='<div class="alogo">📧</div><h2 class="acenter">Check your email</h2><p class="acenter mu" style="font-size:14px">We sent a confirmation link to <b>'+esc(AU.email)+'</b>. Open it on this device to activate your account. You’ll be logged in automatically.</p><p class="acenter mu" style="font-size:13px">Can’t find it? Check your <b>spam</b> or <b>junk</b> folder.</p><div id="amsg"></div><button class="btn btn2" data-au="resend">Resend the email</button><button class="btn" data-au="login">Go to log in</button>';
 else if(s=="sent")h='<div class="alogo">📧</div><h2 class="acenter">Check your email</h2><p class="acenter mu" style="font-size:14px">If an account exists for <b>'+esc(AU.email)+'</b>, you’ll get a link to set a new password in a minute or two. Can\u2019t find it? Check your <b>spam</b> or <b>junk</b> folder.</p><button class="btn" data-au="login">Back to log in</button>';
 else if(s=="newpw"||s=="chgpw")h=(s=="chgpw"?auBack("close","Cancel"):"")+'<h2>'+(s=="newpw"?"Choose a new password":"Change password")+'</h2><form id="auf" novalidate>'+auField("aupw","New password","password",'autocomplete="new-password"')+auRules+auField("aupw2","Confirm new password","password",'autocomplete="new-password"')+'<div id="amsg"></div><button class="btn" type="submit">Save password</button></form>';
 el.innerHTML='<div class="acard">'+h+"</div>";
 if(AU.msg)auMsg(AU.msg);else if(AU.ok)auMsg(AU.ok,true);AU.msg=AU.ok="";
 const f=el.querySelector("form input:not([type=checkbox])");if(f&&matchMedia("(pointer:fine)").matches)f.focus()}
function auMsg(t,ok){const m=auEl("amsg");if(!m)return;if(!t){m.innerHTML="";return}
 if(t=="NOTCONF"){m.innerHTML='<div class="amsg err" role="alert">Please confirm your email first. Check your inbox (and spam folder) for the link. <button type="button" class="lnk" data-au="resend">Resend it</button></div>';return}
 m.innerHTML='<div class="amsg '+(ok?"ok":"err")+'" role="'+(ok?"status":"alert")+'">'+esc(t)+"</div>"}
async function auRun(fn){if(AU.busy)return;AU.busy=true;const b=document.querySelector("#auth .btn[type=submit]"),bt=b&&b.textContent;if(b){b.disabled=true;b.textContent="Please wait…"}auMsg("");
 try{await fn()}catch(e){console.warn("MateIQ auth:",e);auMsg(auErrMsg(e))}finally{AU.busy=false;if(b&&b.isConnected){b.disabled=false;b.textContent=bt}}}
const auVal=id=>{const e=auEl(id);return e?e.value:""};

/* ---------- actions ---------- */
async function auLogin(){const id=auVal("auid").trim(),pw=auVal("aupw");if(!id||!pw)return auMsg("Enter your email or username and your password.");
 let email=id;if(!id.includes("@")){const p=unProblem(id);if(p)return auMsg("Usernames contain only letters, numbers and underscores (3–20).");email=id.toLowerCase()+"@"+SB_UDOM}
 AU.email=id;await auRun(async()=>{const{error}=await ON.sb.auth.signInWithPassword({email,password:pw});if(!error)return;
  // Username of an account registered with email: the server looks up the address and logs in.
  if(id.includes("@")||!/Invalid login credentials/i.test(error.message||""))throw error;
  const r=await ON.sb.functions.invoke("auth-login",{body:{username:id,password:pw}});
  if(r.error){let j={};try{j=await r.error.context.json()}catch(x){}throw j.code?{code:j.code,message:j.error}:j.error?{message:j.error}:error}
  const s=await ON.sb.auth.setSession({access_token:r.data.access_token,refresh_token:r.data.refresh_token});if(s.error)throw s.error})}
async function auRegister(){const em=AU.tab=="email",email=auVal("auem").trim(),un=auVal("auun").trim(),pw=auVal("aupw"),pw2=auVal("aupw2");
 if(em&&!emailOk(email))return auMsg("Enter a valid email address.");
 const up=unProblem(un);if(up)return auMsg(up);const pp=pwProblem(pw,un);if(pp)return auMsg(pp);if(pw!==pw2)return auMsg("The passwords don’t match.");
 if(!em&&!auEl("auack").checked)return auMsg("Please tick the box to confirm you understand that the password can’t be recovered.");
 await auRun(async()=>{const c=await ON.sb.rpc("check_username",{name:un});if(c.error)throw c.error;if(c.data!="ok")throw{message:c.data};
  if(em){const{data,error}=await ON.sb.auth.signUp({email,password:pw,options:{data:{username:un},emailRedirectTo:SITE_URL}});if(error)throw error;
   if(data.user&&Array.isArray(data.user.identities)&&!data.user.identities.length)throw{code:"user_already_exists"};
   if(!data.session){AU.email=email;auShow("check")}return}
  const{error}=await ON.sb.functions.invoke("auth-username",{body:{username:un,password:pw}});
  if(error){let m="";try{m=(await error.context.json()).error}catch(x){}
   if(!m&&error.name=="FunctionsFetchError"&&navigator.onLine)m="Username sign-up isn\u2019t available right now. Please try again later, or create an account with email.";
   if(!m&&error.context&&error.context.status==404)m="Username sign-up isn’t available yet (the server function hasn’t been deployed).";throw m?{message:m}:error}
  const r=await ON.sb.auth.signInWithPassword({email:un.toLowerCase()+"@"+SB_UDOM,password:pw});if(r.error)throw r.error})}
async function auForgot(){const email=auVal("auem").trim();if(!emailOk(email))return auMsg("Enter the email address you registered with.");AU.email=email;
 await auRun(async()=>{const{error}=await ON.sb.auth.resetPasswordForEmail(email,{redirectTo:SITE_URL});if(error)throw error;auShow("sent")})}
async function auResend(){if(!AU.email||!AU.email.includes("@"))return auMsg("Enter your email address on the log-in screen first.");
 await auRun(async()=>{const{error}=await ON.sb.auth.resend({type:"signup",email:AU.email,options:{emailRedirectTo:SITE_URL}});if(error)throw error;auMsg("Sent! Check your inbox (and spam folder).",true)})}
async function auNewPw(){const pw=auVal("aupw"),pw2=auVal("aupw2"),pp=pwProblem(pw,onIsGuest()?"":onName());if(pp)return auMsg(pp);if(pw!==pw2)return auMsg("The passwords don’t match.");
 await auRun(async()=>{const{error}=await ON.sb.auth.updateUser({password:pw});if(error)throw error;auShow("");toast("✅ Password updated")})}
async function auGuest(){await auRun(async()=>{const{error}=await ON.sb.auth.signInAnonymously();if(error)throw error});const m=auEl("amsg");if(m&&m.textContent&&AU.scr=="welcome")m.scrollIntoView({block:"nearest"})}
// The SIGNED_OUT event that follows shows the next screen (see onWatch below).
async function auSignOut(next){AU.next=next||"welcome";AU.out=true;const{error}=await ON.sb.auth.signOut({scope:"local"});if(error)console.warn("MateIQ sign-out:",error.message)}
function auLeaveGuest(next){if(confirm("Leave guest mode?\n\nYour guest name and anything linked to it online will not be kept."))auSignOut(next)}

/* ---------- events ---------- */
auEl("auth").addEventListener("click",e=>{const t=e.target,a=t.closest("[data-au]"),tb=t.closest("[data-tab]"),ey=t.closest("[data-eye]");
 if(ey){const i=auEl(ey.dataset.eye);i.type=i.type=="password"?"text":"password";ey.classList.toggle("on",i.type=="text");return}
 if(tb){AU.tab=tb.dataset.tab;return auShow("register")}
 if(!a)return;const k=a.dataset.au;
 if(k=="guest")return auGuest();if(k=="resend")return auResend();if(k=="close")return auShow("");
 if(k=="offline"){sessionStorage.setItem("mqOffline","1");acctRender();return auShow("")}
 auShow(k)});
auEl("auth").addEventListener("submit",e=>{e.preventDefault();const s=AU.scr;if(s=="login")auLogin();else if(s=="register")auRegister();else if(s=="forgot")auForgot();else if(s=="newpw"||s=="chgpw")auNewPw()});
auEl("auth").addEventListener("input",e=>{const id=e.target.id;
 if(id=="aupw"||id=="auun"){const pw=auVal("aupw"),r={len:pw.length>=8,low:/[a-z]/.test(pw),up:/[A-Z]/.test(pw),num:/[0-9]/.test(pw)};document.querySelectorAll("#arul li").forEach(li=>li.classList.toggle("y",r[li.dataset.r]))}
 if(id=="auun"){const un=e.target.value.trim(),h=auEl("aun");clearTimeout(AU.unT);const p=unProblem(un);
  if(!un){h.className="ahint";h.textContent="3–20 letters, numbers or underscores. This is your public name.";return}
  if(p){h.className="ahint bad";h.textContent=p;return}h.className="ahint";h.textContent="Checking…";
  AU.unT=setTimeout(async()=>{const{data,error}=await ON.sb.rpc("check_username",{name:un});if(auVal("auun").trim()!=un)return;
   if(error){h.className="ahint";h.textContent="";return}h.className="ahint "+(data=="ok"?"good":"bad");h.textContent=data=="ok"?"✓ "+un+" is available":data},350)}});

/* ---------- header account button + menu ---------- */
function kindLabel(){const p=ON.profile;return!p?"":p.kind=="guest"?"Guest · temporary":p.kind=="username"?"Username account":"Email account"}
function acctRender(){const b=auEl("acct");if(!b)return;b.hidden=false;
 if(ON.user&&ON.profile)b.innerHTML=avHTML(P.av,P.img)+'<span class="acn">'+esc(ON.profile.username)+"</span>"+(onIsGuest()?'<i class="agb">Guest</i>':"");
 else if(ON.user)b.innerHTML='<span class="acn">Account</span>';else b.innerHTML='<span class="acn">Log in</span>'}
function acctMenu(open){let m=auEl("amenu");if(!open){if(m)m.remove();return}if(m)return m.remove();
 if(typeof soPanel=="function"){soPanel(false);chPanel(false)}
 m=document.createElement("div");m.id="amenu";m.setAttribute("role","menu");const g=onIsGuest(),p=ON.profile;
 m.innerHTML='<div class="amh"><b>'+esc(p?p.username:"Account")+"</b><small>"+esc(kindLabel())+(ON.user&&ON.user.email&&p&&p.kind=="email"?" · "+esc(ON.user.email):"")+"</small></div>"+
  (g?'<p class="adisc" style="margin:0 0 6px">'+GUEST_NOTE+'</p><button data-am="register">✚ Create account</button><button data-am="login">↪ Log in to an account</button><button data-am="prof">📊 My games</button><button data-am="set">⚙ Settings</button><button data-am="fb">💡 Suggestions &amp; bugs</button><button data-am="leave">⎋ Leave guest mode</button>':
  (typeof stIsStaff=="function"&&stIsStaff()?'<button data-am="admin">🛡 Admin dashboard</button>':"")+'<button data-am="prof">📊 My profile &amp; games</button><button data-am="set">⚙ Settings</button><button data-am="fb">💡 Suggestions &amp; bugs</button>'+(p&&p.kind!="guest"?'<button data-am="pw">🔑 Change password</button>':"")+'<button data-am="switch">⇄ Switch account</button><button data-am="out">⎋ Log out</button>');
 document.body.appendChild(m)}
auEl("acct").onclick=e=>{e.stopPropagation();if(!ON.user)return auShow(ON.off?"welcome":"login");acctMenu(true)};
document.addEventListener("click",e=>{const m=auEl("amenu");if(!m)return;const b=e.target.closest("[data-am]");if(!b&&e.target.closest("#amenu"))return;acctMenu(false);if(!b)return;acctAct(b.dataset.am)});
function acctAct(k){if(k=="admin")return show("admin");if(k=="set")return openSet(true);if(k=="prof")return profOpen();if(k=="fb")return fbOpen();if(k=="pw")return auShow("chgpw");if(k=="switch")return auSignOut("login");if(k=="out")return auSignOut("welcome");
 if(k=="register"||k=="login")return auLeaveGuest(k);if(k=="leave")return auLeaveGuest("welcome")}
addEventListener("keydown",e=>{if(e.key=="Escape"){acctMenu(false);if(AU.scr=="chgpw")auShow("")}});

/* ---------- ratings: online games only (bots are practice) ---------- */
function myRating(){return ON.user&&ON.stats&&!onIsGuest()?ON.stats.rating:null}
function ratingLine(){const r=myRating(),n=ON.stats?ON.stats.games:0;
 if(r!=null)return'Online rating <b>'+r+'</b> <span class="mu">· '+n+" online game"+(n==1?"":"s")+"</span>";
 if(onIsGuest())return'<span class="mu">Unrated · create an account to get an online rating</span>';
 return'<span class="mu">Unrated · log in and play online to get a rating</span>'}

/* ---------- profile sync (server profile ↔ local display profile) ---------- */
function onPushProfile(){if(!ON.user||!ON.profile)return;const u={avatar:P.av||"🙂",country:P.flag||""};if(PCOLS_X)u.avatar_img=P.img||null;
 ON.sb.from("profiles").update(u).eq("id",ON.user.id).then(({error})=>{if(error){console.warn("MateIQ profile update:",error.message);if(typeof toast=="function")toast("⚠ Couldn’t save your profile online"+(u.avatar_img?" — the picture shows only on this device":"")+": "+error.message)}else Object.assign(ON.profile,u)})}
function auSyncProfile(){const p=ON.profile;if(!p||AU.synced==p.id)return;AU.synced=p.id;P.name=p.username;
 const dbDefault=(p.avatar||"🙂")=="🙂"&&!p.country&&!profImg(p);
 if(dbDefault&&((P.av&&P.av!="🙂")||P.flag||P.img))onPushProfile();else{P.av=p.avatar||"🙂";P.flag=p.country||"";if(PCOLS_X)P.img=profImg(p)}psave()}
function auRefreshUI(){acctRender();if(typeof render=="function")try{render()}catch(e){}if(typeof vw!="undefined"&&vw=="home"&&typeof buildHome=="function")buildHome();if(!auEl("set").hidden&&typeof buildSet=="function")buildSet()}

onWatch(ev=>{
 if(ev=="PASSWORD_RECOVERY"||(AU.first&&ON.user&&AU.hashType=="recovery")){AU.first=false;AU.had=true;auSyncProfile();auRefreshUI();auShow("newpw");return}
 if(ON.user){
  if(!ON.profile&&ON.err)toast("Couldn’t load your profile: "+ON.err);
  auSyncProfile();if(AU.scr&&AU.scr!="newpw"&&AU.scr!="chgpw")auShow("");
  if(AU.first&&AU.hashType=="signup")setTimeout(()=>toast("✅ Email confirmed. Welcome, "+onName()+"!"),300);
  else if(ev=="SIGNED_IN"&&!AU.first&&!AU.had)toast((onIsGuest()?"👋 Playing as ":"👋 Welcome, ")+onName());
 }else{
  if(AU.synced){AU.synced="";P.name="You";psave()}
  const expired=ev=="SIGNED_OUT"&&AU.had&&!AU.out;AU.out=false;
  if(AU.first&&AU.hashErr)AU.msg=/expired|invalid/i.test(AU.hashErr)?"That link has expired or was already used. Log in, or request a new link.":AU.hashErr;
  else if(expired)AU.msg="Your session has ended. Please log in again.";
  const off=sessionStorage.getItem("mqOffline")&&!ON.off&&!AU.next&&!expired;
  if(!off)auShow(AU.next||(AU.hashErr&&AU.first?"login":"welcome"));AU.next="";
 }
 if(ON.user)sessionStorage.removeItem("mqOffline");
 AU.had=!!ON.user;AU.first=false;auRefreshUI()});
