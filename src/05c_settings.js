/* ===================== SETTINGS PANEL ===================== */
const THM=[["Tournament",{bc:0,pc:0,pm:"matte",bm:"flat",ps:"f"}],["Walnut club",{bc:20,pc:2,pm:"wood",bm:"wood",ps:"b"}],["Marble hall",{bc:21,pc:1,pm:"marble",bm:"marble",ps:"e"}],["Ocean glass",{bc:14,pc:6,pm:"glass",bm:"glass",ps:"a"}],
 ["Neon arcade",{bc:22,pc:9,pm:"neon",bm:"flat",ps:"c"}],["Royal gold",{bc:17,pc:3,pm:"metal",bm:"metal",ps:"d"}],["Rose garden",{bc:7,pc:4,pm:"gloss",bm:"plastic",ps:"a"}],["Midnight",{bc:11,pc:0,pm:"plastic",bm:"flat",ps:"f"}],
 ["Parchment",{bc:8,pc:11,pm:"cartoon",bm:"paper",ps:"e"}],["Forest lodge",{bc:13,pc:5,pm:"stone",bm:"felt",ps:"b"}],["Carbon",{bc:16,pc:10,pm:"gloss",bm:"carbon",ps:"a"}],["Candy",{bc:23,pc:7,pm:"cartoon",bm:"plastic",ps:"d"}],
 ["Tournament blue",{bc:25,pc:0,pm:"matte",bm:"flat",ps:"f"}],["Emerald",{bc:26,pc:1,pm:"gloss",bm:"flat",ps:"b"}],["Coffee house",{bc:27,pc:13,pm:"wood",bm:"wood",ps:"e"}],["Arctic",{bc:28,pc:12,pm:"glass",bm:"glass",ps:"a"}]];
const SKEYS=["ps","pm","bm","cs","sp","rd"];
function accountHTML(){const p=ON.profile;
 if(!ON.user||!p)return'<small class="sh2" style="margin:0 16px 8px">'+(ON.off?"Online features are unavailable right now.":"You’re playing offline. Log in to keep your progress online and play other people.")+"</small>"+(ON.off?"":'<div class="chips"><button id="aclog">Log in</button><button id="acreg">Create account</button></div>');
 if(onIsGuest())return'<p class="adisc" style="margin:0 16px 10px">'+GUEST_NOTE+'</p><div class="chips"><button id="acreg">✚ Create account</button><button id="aclog">Log in</button><button id="acleave">Leave guest mode</button></div>';
 return'<div class="acsum"><b>'+esc(p.username)+'</b> <span class="mu">· '+kindLabel()+"</span>"+(p.kind=="email"&&ON.user.email?'<br><span class="mu">'+esc(ON.user.email)+"</span>":"")+'<br><span class="mu">Member since '+new Date(p.created_at).toLocaleDateString(undefined,{day:"numeric",month:"long",year:"numeric"})+"</span></div>"+
  '<div class="chips"><button id="acpw">🔑 Change password</button><button id="acsw">⇄ Switch account</button><button id="acout">⎋ Log out</button></div>'}
function profileHTML(){const su=ON.user&&ON.profile;return'<div class="prof"><div class="pfa">'+avHTML(P.av,P.img)+'</div><div class="pff"><label>'+(su?"Username":"Display name")+'</label>'+(su?'<div class="inp aro" title="Usernames can’t be changed">'+esc(ON.profile.username)+' <span class="mu">🔒</span></div>':'<input class="inp" id="pfn" maxlength="20" value="'+esc(P.name)+'">')+'<label>Country</label><select id="pfc"><option value="">No flag</option>'+COUNTRIES.map(([c,n])=>'<option value="'+c+'"'+(P.flag==c?" selected":"")+">"+esc(n)+"</option>").join("")+"</select></div></div>"+
 '<div class="avs">'+AVS.map(a=>'<button data-av="'+a+'" class="'+(!P.img&&P.av==a?"on":"")+'">'+a+"</button>").join("")+"</div>"+
 '<div class="cust"><label class="upl">📷 Upload picture<input type="file" id="pfu" accept="image/*" hidden></label>'+(P.img?'<button class="sbtn" id="pfx">Remove picture</button>':"")+"</div>"+
 '<div class="chips" style="margin-top:10px">'+[[1,"Show flags"],[0,"Hide flags"]].map(([v,l])=>'<button data-pf="'+v+'" class="'+(+P.flags==v?"on":"")+'">'+l+"</button>").join("")+"</div>"+
 '<div class="cust">'+ratingLine()+"</div>"}
function mySoundsHTML(){const n=MSE.filter(([k])=>MS[k]).length;
 return'<small class="sh2" style="margin:0 16px 8px">Use your own recordings. They are saved only in this browser and play instead of the built-in sounds; events without a file keep the built-in sound.</small>'+chips("ms",[[1,"Use my sounds"],[0,"Built-in only"]])+
 '<div class="msl">'+MSE.map(([k,l])=>'<div class="msr"><b>'+l+'</b><span class="'+(MS[k]?"zok":"mu")+'">'+(MS[k]?"✓ yours":"built-in")+'</span><label class="sbtn">'+(MS[k]?"Replace":"Load")+'<input type="file" accept="audio/*" data-ms="'+k+'" hidden></label><button class="sbtn" data-mst="'+k+'" title="Play">▶</button>'+(MS[k]?'<button class="sbtn" data-msx="'+k+'" title="Remove">✕</button>':"")+"</div>").join("")+"</div>"+
 '<div class="cust"><label class="upl">✂ Split one file into all sounds<input type="file" accept="audio/*" id="msall" hidden></label>'+(n?'<button class="sbtn" id="msclr">Remove all</button>':"")+'</div><small class="sh2" id="msmsg">For a combined file, leave a short silence between sounds. They are assigned in the order listed above.</small>'}function buildSet(){
 const pv=["k","q","r","b","n","p"].map((t,i)=>'<div class="sq '+(i%2?"d":"l")+'">'+pcs("b",t,"pc")+"</div>").join("")+["p","n","b","r","q","k"].map((t,i)=>'<div class="sq '+(i%2?"l":"d")+'">'+pcs("w",t,"pc")+"</div>").join("");
 $("setb").innerHTML='<div class="prev bdp">'+pv+"</div><h3>Account</h3>"+accountHTML()+"<h3>Profile</h3>"+profileHTML()+
 '<h3>Quick themes</h3><div class="thm">'+THM.map((t,i)=>{const B=BC[t[1].bc]||BC[0],Pc=PC[t[1].pc]||PC[0];return'<button data-thm="'+i+'"><i style="--a:'+B[1]+";--b:"+B[2]+'"></i><span><s style="background:'+Pc[1]+'"></s><s style="background:'+Pc[2]+'"></s></span>'+t[0]+"</button>"}).join("")+"</div>"+
 "<h3>Pieces · style</h3>"+chips("ps",PS)+"<h3>Pieces · material</h3>"+chips("pm",PM)+"<h3>Pieces · colours</h3>"+sws("pc",PC)+cust("cw","cb","Custom white / black")+"<h3>Pieces · outline</h3>"+chips("ol",[[0,"None"],[.8,"Thin"],[1.7,"Bold"],[2.4,"Heavy"]])+
 "<h3>Board · material</h3>"+chips("bm",BO.map(x=>[x[0],x[1]]))+"<h3>Board · colours</h3>"+sws("bc",BC)+cust("cl","cd","Custom light / dark")+
 "<h3>Coordinates</h3>"+chips("co",[[1,"Inside"],[2,"Outside"],[3,"Every square"],[0,"Hidden"]])+'<div style="height:6px"></div>'+chips("cs",[["std","Classic"],["bold","Bold"],["subtle","Subtle"],["mono","High contrast"]])+
 "<h3>Animation</h3>"+chips("an",[[0,"Off"],[170,"Fast"],[280,"Normal"],[450,"Slow"]])+
 "<h3>Sounds</h3>"+chips("snd",[[1,"On"],[0,"Off"]])+'<div style="height:6px"></div>'+chips("sp",[["wood","Wooden"],["classic","Classic"],["soft","Soft"],["arcade","Arcade"]])+'<div class="cust">Volume <input type="range" id="vol" min="0" max="100" value="'+(CF.vol==null?70:CF.vol)+'" style="flex:1"><button class="sbtn" id="sndt">▶ Test</button></div>'+
 "<h3>My sounds</h3>"+mySoundsHTML()+"<h3>Game review</h3>"+chips("rd",[["fast","Fast · depth 12"],["std","Standard · depth 16"],["deep","Deep · depth 20"],["max","Maximum · depth 24"]])+'<small class="sh2">Deeper analysis gives more reliable classifications in sharp positions, but takes longer.</small>'+
 "<h3>Puzzles</h3>"+chips("pzp",[[1,"Ask to continue after each solved puzzle"],[0,"Don’t ask"]])+'<div class="chips" style="margin-top:20px"><button id="rst">Reset look &amp; sound to defaults</button><button onclick="openSet(false);fbOpen()">💡 Suggestions &amp; bugs</button></div>'}
function openSet(o){$("set").hidden=!o;if(o)buildSet()}
function setChanged(){applyAll();if(typeof refreshViews=="function")refreshViews()}
$("setb").onclick=e=>{const t=e.target;
 {const pl=t.closest("[data-mst]");if(pl){const k=pl.dataset.mst;if(msOn(k)||(CF.snd&&MS[k]))msPlay(k);else sfx(k=="mate"?"win":k=="over"?"lose":k=="stalemate"?"draw":k);return}const rx=t.closest("[data-msx]");if(rx){delete MS[rx.dataset.msx];delete MSB[rx.dataset.msx];msSave();return buildSet()}if(t.id=="msclr"){if(!confirm("Remove all of your sounds?"))return;MS={};for(const k in MSB)delete MSB[k];msSave();return buildSet()}}
 {const ac={aclog:()=>onIsGuest()?auLeaveGuest("login"):auShow("login"),acreg:()=>onIsGuest()?auLeaveGuest("register"):auShow("register"),acleave:()=>auLeaveGuest("welcome"),acpw:()=>auShow("chgpw"),acsw:()=>auSignOut("login"),acout:()=>auSignOut("welcome")}[t.id];
  if(ac){openSet(false);return ac()}}
 if(t.id=="rst"){const keep={pzp:CF.pzp};CF={...DEF,...keep};setChanged();return buildSet()}
 if(t.id=="sndt"){["move","capture","check","castle"].forEach((ev,i)=>setTimeout(()=>sfx(ev),i*380));return}
 if(t.id=="pfx"){P.img="";psave();onPushProfile();render();return buildSet()}
 const av=t.closest("[data-av]");if(av){P.av=av.dataset.av;P.img="";psave();onPushProfile();render();acctRender();return buildSet()}
 const pf=t.closest("[data-pf]");if(pf){P.flags=+pf.dataset.pf;psave();render();if(typeof buildSetup=="function")buildSetup();return buildSet()}
 const th=t.closest("[data-thm]");if(th){Object.assign(CF,THM[+th.dataset.thm][1]);setChanged();return buildSet()}
 const b=t.closest("button[data-k]");if(!b)return;const k=b.dataset.k;CF[k]=SKEYS.includes(k)?b.dataset.v:+b.dataset.v;setChanged();buildSet();if(k=="sp"||k=="snd")sfx("move")};
$("setb").oninput=e=>{const i=e.target.id;
 if(i=="vol"){CF.vol=+e.target.value;save();return}
 if(i=="pfn"){P.name=e.target.value.trim().slice(0,20)||"You";psave();render();return}
 if(i=="cw"||i=="cb"){CF[i]=e.target.value;CF.pc=-1}else if(i=="cl"||i=="cd"){CF[i]=e.target.value;CF.bc=-1}else return;applyTheme();render();save();if(typeof refreshViews=="function")refreshViews()};
$("setb").onchange=e=>{const i=e.target.id;
 {const f=e.target.files&&e.target.files[0],mk=e.target.dataset&&e.target.dataset.ms;
  if(f&&mk){if(f.size>1.5e6){toast("That file is too big — please use a clip under 1.5 MB");return}const rd=new FileReader();rd.onload=()=>{const old=MS[mk];MS[mk]=rd.result;delete MSB[mk];if(!msSave()){MS[mk]=old;msSave();toast("Browser storage is full — remove a sound or use a shorter clip");return}buildSet();msPlay(mk)};rd.readAsDataURL(f);return}
  if(f&&i=="msall"){const m=$("msmsg");if(m)m.textContent="Splitting…";msSplit(f).then(r=>{if(!msSave()){toast("Browser storage is full — try a shorter file");MS=lsGet("msnd",{});return buildSet()}CF.ms=1;save();buildSet();toast("Found "+r.found+" sound"+(r.found==1?"":"s")+" · assigned "+r.n+(r.found>MSE.length?" (extra ones ignored)":""))}).catch(()=>{const m=$("msmsg");if(m)m.textContent="Couldn\u2019t read that file. Try MP3, WAV or OGG."});return}}
 if(i=="vol")sfx("move");
 if(i=="pfc"){P.flag=e.target.value;psave();onPushProfile();render();return}
 if(i=="pfu"){const f=e.target.files&&e.target.files[0];if(!f)return;const rd=new FileReader();rd.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement("canvas");c.width=c.height=96;const x=c.getContext("2d"),s=Math.min(im.width,im.height);x.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,96,96);P.img=c.toDataURL("image/jpeg",.85);psave();onPushProfile();render();buildSet();if(ON.user&&!PCOLS_X)toast("⚠ Pictures can’t be shared yet — run the 0010 migration in Supabase")};im.onerror=()=>toast("⚠ That picture format can’t be read — use a JPG or PNG");im.src=rd.result};rd.readAsDataURL(f)}};
$("gear").onclick=$("gear2").onclick=()=>openSet($("set").hidden);$("sx").onclick=()=>openSet(false);
addEventListener("keydown",e=>{if(e.key=="Escape"){openSet(false);const k=$("keys");if(k)k.remove()}});
