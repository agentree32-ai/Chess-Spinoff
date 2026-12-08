/* ===================== NAVIGATION, HOME, DAILY CHALLENGES ===================== */
const LEARN=["tactics","openings","endgames"];const VIEWS={learn:"learn",home:"home",play:"playv",admin:"adminv",watch:"watchv",bots:"app",online:"onl",profile:"prof",chat:"chatv",puzzles:"pz",archive:"arc",analysis:"ana",openings:"opx",tactics:"tac",endgames:"egt"};
function show(v){const prev=vw;vw=v;Object.entries(VIEWS).forEach(([k,id])=>{const el=$(id);if(el)el.hidden=k!=v});
 if(v!="puzzles")zStop();if(prev=="analysis"&&v!="analysis")ecancel("ana");if(prev=="openings"&&v!="openings")ecancel("opx");
 document.querySelectorAll("#top nav button").forEach(b=>b.classList.toggle("on",b.dataset.v==v||(b.dataset.v=="learn"&&LEARN.includes(v))||(b.dataset.v=="play"&&["bots","online","watch"].includes(v))));if(v=="learn")learnOpen();
 {const ob=document.querySelector("#top nav .on");if(ob&&ob.scrollIntoView)ob.scrollIntoView({block:"nearest",inline:"nearest"})}
 if(v=="home")buildHome();if(v=="play"&&typeof playOpen=="function")playOpen();if(v=="watch"&&typeof watchOpen=="function")watchOpen();if(v=="admin"&&typeof adminOpen=="function")adminOpen();if(v=="archive")arcOpen();if(v=="puzzles")zOpen();
 if(v=="bots"){if(!engStarted){engStarted=true;initEngine()}buildSetup();if(prev!="bots"&&inProgress())setTimeout(()=>askGame(false),120);render()}
 if(v=="online"&&typeof mpOpen=="function")mpOpen();if(v=="profile"&&typeof profOpenView=="function")profOpenView();if(v=="chat"&&typeof chatOpen=="function")chatOpen();
 if(v=="analysis")anaOpen();if(v=="openings")opxOpen();if(v=="tactics")tacOpen();if(v=="endgames")egtOpen();scrollTo(0,0)}
document.addEventListener("click",e=>{const b=e.target.closest("[data-v]");if(b&&VIEWS[b.dataset.v]&&!b.closest("#trb")&&!b.closest("#setb")&&!b.closest("#setup"))show(b.dataset.v)});
function needEngine(){if(!engStarted){engStarted=true;initEngine()}}
function refreshViews(){if(vw=="analysis")anaRender();if(vw=="openings")opxRender();if(vw=="puzzles")zRender();if(vw=="archive")arcBoard();if(vw=="endgames")egtOpen();if(vw=="home")buildHome()}

const DCH=[{id:"win",t:"Win a game against any bot",ic:"🏆",ev:"game",ok:d=>d.res=="w"&&!d.trainer},
 {id:"winb",t:"Win a game with the black pieces",ic:"♚",ev:"game",ok:d=>d.res=="w"&&d.color=="b"&&!d.trainer},
 {id:"beat",t:"Beat Wayne (1200) or a stronger bot",ic:"🦊",ev:"game",ok:d=>d.res=="w"&&d.bot>=3&&!d.trainer},
 {id:"fast",t:"Win a game in 30 moves or fewer",ic:"⚡",ev:"game",ok:d=>d.res=="w"&&d.moves<=30&&!d.trainer},
 {id:"pz3",t:"Solve 3 puzzles without a mistake",ic:"🧩",ev:"puzzle",n:3},
 {id:"pz5",t:"Solve 5 puzzles",ic:"🧩",ev:"puzzle",n:5},
 {id:"tac",t:"Solve 2 puzzles in the Tactics Trainer",ic:"🎯",ev:"puzzle",n:2,ok:d=>d.mode=="custom"&&d.th&&d.th.length==1},
 {id:"acc",t:"Score 80%+ accuracy in a Game Review",ic:"📈",ev:"review",ok:d=>d.acc>=80},
 {id:"nobl",t:"Review a game in which you made no blunders",ic:"🛡",ev:"review",ok:d=>d.blunders==0},
 {id:"eg",t:"Complete an Endgame Trainer exercise",ic:"♔",ev:"endgame"},
 {id:"op",t:"Finish a line in the Opening Trainer",ic:"📖",ev:"opening"},
 {id:"960",t:"Play a Chess960 game of at least 10 moves",ic:"🎲",ev:"game",ok:d=>d.v9&&d.moves>=10},
 {id:"draw",t:"Draw or beat Elena (1400) or a stronger bot",ic:"🐼",ev:"game",ok:d=>d.res!="l"&&d.bot>=4&&!d.trainer}];
let DC=lsGet("dch",{date:"",prog:0,done:false,streak:0,last:""});
function dcToday(){const k=dkey(new Date());if(DC.date!=k){DC={date:k,prog:0,done:false,streak:DC.last==dkey(dayOff(-1))||DC.last==k?DC.streak||0:0,last:DC.last||""};lsSet("dch",DC)}return DCH[(dnum(new Date())*7+3)%DCH.length]}
function dailyHook(ev,d){const c=dcToday();if(DC.done||c.ev!=ev)return;if(c.ok&&!c.ok(d||{}))return;DC.prog++;
 if(DC.prog>=(c.n||1)){DC.done=true;DC.streak=(DC.last==dkey(dayOff(-1))?DC.streak||0:0)+1;DC.last=DC.date;setTimeout(()=>toast("🎉 Daily challenge complete! "+DC.streak+"-day streak 🔥"),900)}lsSet("dch",DC);if(vw=="home")buildHome()}
const FT=[{t:"Play",d:"Everything in one place: solo games against eleven bots (win without takebacks to earn 3 crowns), real-time online games and special modes like Chess960.",i:"♟",v:"play"},
 {t:"Puzzles",d:"Rated, Daily, Rush, Survival, Battle and Custom — with a running puzzle streak.",i:"🧩",v:"puzzles"},
 {t:"Academy",d:"Learn how chess really works: tactics, openings and endgames — the patterns and plans strong players rely on.",i:"🎓",v:"learn"},


 {t:"Analysis Board",d:"Move freely, explore variations, draw arrows and build positions with the FEN editor.",i:"🔍",v:"analysis"},
 {t:"Game Archive",d:"Browse, organise into folders, import PGN and review your games.",i:"📚",v:"archive"},
 {t:"Play Online",d:"Challenge a friend in real time with a game code or invitation link. Every move is checked by the server.",i:"🌐",v:"online"}];
function buildHome(){const c=dcToday(),n=c.n||1,pr=Math.min(n,DC.prog);
 $("home").innerHTML='<div class="hhead">'+avHTML(P.av,P.img,"big")+'<div><h1>Welcome'+(P.name&&P.name!="You"?", "+esc(P.name):"")+"</h1><p class=\"sub\">"+ratingLine()+" "+flagHTML(P.flag)+' · '+(ON.user?'<button class="lnk" style="margin:0" data-v="profile">My profile &amp; games</button> · ':"")+'<button class="lnk" style="margin:0" onclick="openSet(true)">Edit profile</button></p></div></div>'+
 (onIsGuest()?'<p class="adisc hgst">'+GUEST_NOTE+' <button class="lnk" style="margin:0" onclick="auLeaveGuest(\'register\')">Create an account</button></p>':"")+
 '<div class="dch'+(DC.done?" done":"")+'"><span class="dci">'+c.ic+'</span><div><small>DAILY CHALLENGE · '+new Date().toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"short"})+"</small><b>"+c.t+'</b><div class="pzbar"><i style="width:'+Math.round(pr/n*100)+'%"></i></div><small>'+(DC.done?"✅ Completed — come back tomorrow":pr+" / "+n)+' · 🔥 '+(DC.streak||0)+"-day streak</small></div></div>"+
 '<div class="fg">'+FT.map((f,i)=>'<button class="fc'+(i==0?" big":"")+(f.v?"":" soon")+'"'+(f.v?' data-v="'+f.v+'"':" disabled")+'><span class="ic">'+f.i+"</span><b>"+f.t+"</b><small>"+f.d+"</small></button>").join("")+"</div>"+
 '<button class="fbk" onclick="fbOpen()"><span class="fbi">💡</span><span class="fbt"><b>Suggestions &amp; bug reports</b><small>Got an idea or found a bug? Tell us — it takes a minute.</small></span><span class="fbgo">Send feedback →</span></button>'+
 '<p class="sub" style="margin-top:22px;font-size:13px">Tip: press <kbd>?</kbd> anywhere for keyboard shortcuts.</p>'}
function keysHelp(){if($("keys"))return $("keys").remove();const o=document.createElement("div");o.id="keys";o.className="zpop";
 const R=(k,t)=>"<tr><td>"+k.split(" ").map(x=>"<kbd>"+x+"</kbd>").join(" ")+"</td><td>"+t+"</td></tr>";
 o.innerHTML='<div class="zpc wide"><h2>⌨ Keyboard shortcuts</h2><table class="kt">'+R("← →","Previous / next move")+R("↑ Home","First move")+R("↓ End","Last move (back to the live game)")+R("F","Flip the board")+R("H","Hint (when enabled)")+R("Z","Take back (when enabled)")+R("P","Pause a timed game")+R("B","Hold to peek in blindfold mode")+R("N","New game (after a game ends)")+R("R","Game review (after a game ends)")+R("E","Engine on/off (analysis)")+R("Esc","Cancel selection, premoves and arrows · exit a variation")+R("?","Show or hide this list")+'</table><p>Right-drag on any board to draw arrows; right-click a square to circle it. Hold <kbd>Shift</kbd> (green), <kbd>Ctrl</kbd> (red) or <kbd>Alt</kbd> (blue) for other colours.</p><button class="btn" onclick="this.closest(\'.zpop\').remove()">Got it</button></div>';
 o.onclick=e=>{if(e.target==o)o.remove()};document.body.appendChild(o)}
$("kbd").onclick=keysHelp;

/* ===================== ANALYSIS BOARD + FEN EDITOR ===================== */
const ANA={root:null,cur:null,flip:false,eng:true,arrow:true,lines:[],dp:0,mode:"ana",id:0,dr:{a:[],c:{}},sel:null,leg:[],anim:null,ed:null};
function anaNode(fen,parent,r){return{id:++ANA.id,fen,parent,kids:[],san:r?r.san:"",uci:r?r.from+r.to+(r.promotion||""):"",r}}
function anaReset(fen){ANA.root=anaNode(fen||SFEN,null,null);ANA.cur=ANA.root;ANA.sel=null;ANA.leg=[];ANA.lines=[]}
function anaOpen(){if(!ANA.root)anaReset();if(ANA.eng)needEngine();anaRender();anaPanel();anaEval()}
function anaFromGame(start,sans,ply,vs,v9){ANA.mode="ana";anaReset(start||SFEN);let n=ANA.root,stop=false;const path=[n];
 (sans||[]).forEach(s=>{if(stop)return;const t=new Chess(n.fen),r=crMoveAny(t,s);if(!r){stop=true;return}const k=anaNode(t.fen(),n,r);n.kids.push(k);n=k;path.push(k)});
 let c=path[Math.min(ply==null?path.length-1:ply,path.length-1)];(vs||[]).forEach(s=>{const t=new Chess(c.fen),r=crMoveAny(t,s);if(!r)return;let k=c.kids.find(x=>x.uci==r.from+r.to+(r.promotion||""));if(!k){k=anaNode(t.fen(),c,r);c.kids.push(k)}c=k});
 ANA.cur=c;ANA.flip=me=="b";if(vw!="analysis")show("analysis");else anaOpen();if(stop)toast(v9?"Chess960 castling isn't supported on the analysis board — the game was loaded up to that move":"Some moves couldn't be loaded")}
function anaPlay(mv,nan){const c=ANA.cur,u=mv.from+mv.to+(mv.promotion||"");let k=c.kids.find(x=>x.uci==u);
 if(!k){const t=new Chess(c.fen),r=t.move({from:mv.from,to:mv.to,promotion:mv.promotion});if(!r)return;k=anaNode(t.fen(),c,r);c.kids.push(k)}
 ANA.anim=nan?null:mvAnim(k.r);sfxMove(k.r);anaGo(k)}
function anaGo(n){if(!n)return;if(n===ANA.cur.kids[0]&&!ANA.anim&&n.r)ANA.anim=mvAnim(n.r);ANA.cur=n;ANA.sel=null;ANA.leg=[];ANA.dr.a=[];ANA.dr.c={};ANA.lines=[];ANA.dp=0;anaRender();anaPanel();anaEval()}
function anaEval(){ecancel("ana");if(ANA.mode!="ana"||!ANA.eng||vw!="analysis")return anaLines();const n=ANA.cur,t=new Chess(n.fen);
 if(t.game_over()){ANA.lines=[];ANA.over=t.in_checkmate()?"Checkmate":"Draw";return anaLines()}ANA.over=null;needEngine();
 if(fb||!W){anaLines();return}
 ejob({kind:"ana",pri:1,sticky:true,fen:n.fen,opts:{mpv:3},go:"depth 24 movetime 30000",onInfo:(j,x)=>{if(ANA.cur!==n)return;ANA.lines[x.k-1]=x;if(x.k==1)ANA.dp=x.d;anaLinesT()},onDone:()=>{}});anaLines()}
let anaT=0,anaTT=null;function anaLinesT(){const now=Date.now();if(now-anaT>200){anaT=now;anaLines()}else{clearTimeout(anaTT);anaTT=setTimeout(anaLines,220)}}
function anaEngineState(){if(vw=="analysis")anaLines()}
function wpov(fen,cp){return fen.split(" ")[1]=="w"?cp:-cp}
function anaLines(){const el=$("anl");if(!el)return;const n=ANA.cur;let ev=null;
 if(!ANA.eng)el.innerHTML='<small class="mu">Engine is off.</small>';
 else if(ANA.over)el.innerHTML='<b>'+ANA.over+"</b>";
 else if(fb||(!W&&engStarted))el.innerHTML='<small class="mu">The engine isn\u2019t available in this browser view.</small>';
 else if(!ANA.lines.length)el.innerHTML='<small class="mu">'+(engUp?"Thinking…":"Starting the engine…")+"</small>";
 else{el.innerHTML=ANA.lines.filter(Boolean).map((x,i)=>{const v=wpov(n.fen,x.cp);return'<div class="eln" data-ln="'+i+'"><b class="'+(v>=0?"evp":"evn")+'">'+fmtEv(v)+"</b><span>"+esc(sanLineNum(n.fen,x.pv,10))+"</span></div>"}).join("")+'<small class="mu">'+(engKind=="lite"?"MateIQ Lite":"Stockfish")+" · depth "+ANA.dp+"</small>";ev=wpov(n.fen,ANA.lines[0].cp)}
 if(ANA.over=="Checkmate")ev=n.fen.split(" ")[1]=="w"?-1e4:1e4;else if(ANA.over)ev=0;
 const w=ev==null?50:100/(1+Math.exp(-ev/400)),bar=$("aev");bar.style.flexDirection=ANA.flip?"column":"column-reverse";bar.querySelector(".evw").style.height=w+"%";
 const t=bar.querySelector(".evt"),up=(ev||0)>=0,bt=!ANA.flip==up;t.textContent=ev==null?"":fmtEv(ev).replace("+","");t.style.top=bt?"auto":"4px";t.style.bottom=bt?"4px":"auto";t.style.color=up?"#403d39":"#fff";
 if(ANA.arrow&&ANA.lines[0]){const svg=$("anb").querySelector(".arw.eng"),u=ANA.lines[0].pv[0];const h=arrowSVG([{u,c:"#3d8bfd",o:.75,w:.17}],ANA.flip).replace('class="arw"','class="arw eng"');if(svg)svg.outerHTML=h;else $("anb").insertAdjacentHTML("beforeend",h)}}
function edToChessBoard(){return ANA.ed.B.map(r=>r.map(c=>c?{type:c[1],color:c[0]}:null))}
function anaRender(){const el=$("anb");if(!el)return;$("ana").classList.toggle("edm",ANA.mode=="ed");
 if(ANA.mode=="ed"){el.innerHTML=boardHTML({B:edToChessBoard(),flip:ANA.ed.flip,sel:ANA.ed.msel});$("anpal").innerHTML=edPalette();return}
 const n=ANA.cur,t=new Chess(n.fen),A=ANA.anim;ANA.anim=null;
 el.innerHTML=boardHTML({B:t.board(),flip:ANA.flip,lm:n.r?{from:n.r.from,to:n.r.to}:null,sel:ANA.sel,dots:ANA.sel?ANA.leg:[],hl:ANA.dr.c,ck:ckSq(t)})+arrowSVG(ANA.dr.a,ANA.flip);doAnim(A,"anb",ANA.flip);anaLines()}
function anaPath(n){const p=[];while(n){p.unshift(n);n=n.parent}return p}
function treeHTML(){const mv=(n,force)=>{const p=n.parent.fen.split(" "),num=+p[5]||1,w=p[1]=="w";return(w?"<i>"+num+".</i>":force?"<i>"+num+"…</i>":"")+'<b data-nid="'+n.id+'" class="'+(n===ANA.cur?"hs":"")+'">'+esc(n.san)+"</b> "};
 const cont=(node,force)=>{if(!node.kids.length)return"";const[m,...alts]=node.kids;let s=mv(m,force);alts.forEach(a=>{s+='<span class="vr">('+mv(a,true)+cont(a,false)+")</span> "});return s+cont(m,alts.length>0)};
 const s=cont(ANA.root,true);return s||'<small class="mu">Make a move on the board to start exploring. Each new move creates a variation — the original line is kept.</small>'}
function anaFind(id,n){n=n||ANA.root;if(n.id==id)return n;for(const k of n.kids){const f=anaFind(id,k);if(f)return f}return null}
function anaPgn(){const H=ANA.root.fen!=SFEN?'[SetUp "1"]\n[FEN "'+ANA.root.fen+'"]\n\n':"";const mv=(n,force)=>{const p=n.parent.fen.split(" "),num=+p[5]||1,w=p[1]=="w";return(w?num+". ":force?num+"... ":"")+n.san+" "};
 const cont=(node,force)=>{if(!node.kids.length)return"";const[m,...alts]=node.kids;let s=mv(m,force);alts.forEach(a=>{s+="("+(mv(a,true)+cont(a,false)).trim()+") "});return s+cont(m,alts.length>0)};return H+cont(ANA.root,true).trim()+" *"}
function anaPanel(){const el=$("ans");if(ANA.mode=="ed")return edPanel();const n=ANA.cur,op=openingOf(anaPath(n).map(x=>x.fen));
 el.innerHTML='<div class="hd"><span>🔍</span>Analysis Board</div><div class="pzt">'+'<button class="on" data-x="mode:ana">Analysis</button><button data-x="mode:ed">Board editor</button></div>'+
 '<div class="sec"><div class="engh"><label class="tgl"><input type="checkbox" data-x="eng"'+(ANA.eng?" checked":"")+'><span></span>Engine</label><label class="tgl"><input type="checkbox" data-x="arw"'+(ANA.arrow?" checked":"")+'><span></span>Best-move arrow</label></div><div id="anl"></div></div>'+
 (op?'<div class="opr" style="margin:0;border-radius:0">📖 <b>'+op.eco+"</b> "+esc(op.name)+"</div>":"")+
 '<div id="antree" class="tree">'+treeHTML()+"</div>"+
 '<div class="ctl wrap"><button data-x="del" title="Delete this move and everything after it">🗑 Delete move</button><button data-x="pro" title="Make this line the main line">⬆ Promote line</button><button data-x="flip">⇅ Flip</button><button data-x="new">✚ New board</button></div>'+
 '<div class="ctl wrap" style="padding-top:0"><button data-x="cfen">📋 FEN</button><button data-x="cpgn">📋 PGN</button><button data-x="play">▶ Play vs bot from here</button></div>'+
 '<details class="sec"><summary>Load FEN or PGN</summary><textarea id="anload" rows="4" placeholder="Paste a FEN or a PGN"></textarea><button class="btn btn2" data-x="load">Load</button><small id="anlm" class="mu"></small></details>'+
 '<div class="sec"><small class="mu">Drag or click to move · right-drag to draw arrows (Shift/Ctrl/Alt change colour) · ← → to step · press E to toggle the engine.</small></div>';
 const cu=$("antree").querySelector(".hs");if(cu){const b=$("antree");b.scrollTop=Math.max(0,cu.offsetTop-b.offsetTop-60)}anaLines()}
function anaClick(s){if(ANA.mode=="ed")return edClick(s);const t=new Chess(ANA.cur.fen),m=ANA.leg.filter(x=>x.to==s);
 if(ANA.sel&&m.length)return anaTry(m);const p=t.get(s);if(p&&p.color==t.turn()&&ANA.sel!=s){ANA.sel=s;ANA.leg=t.moves({square:s,verbose:true})}else{ANA.sel=null;ANA.leg=[]}anaRender()}
function anaTry(m,nan){if(m[0].promotion)return promoPick($("anb"),m[0].to,m[0].color,ANA.flip,t=>{if(!t){ANA.sel=null;ANA.leg=[];return anaRender()}anaPlay(m.find(x=>x.promotion==t),nan)});anaPlay(m[0],nan)}
attachBoard($("anb"),{click:anaClick,draw:ANA.dr,redraw:()=>anaRender(),
 canDrag:s=>{if(ANA.mode=="ed")return!!ANA.ed.B[8-+s[1]][FL.indexOf(s[0])];const t=new Chess(ANA.cur.fen),p=t.get(s);return!!p&&p.color==t.turn()},
 drop:(f,s)=>{if(ANA.mode=="ed")return edMove(f,s);const t=new Chess(ANA.cur.fen),m=t.moves({square:f,verbose:true}).filter(x=>x.to==s);if(!m.length){ANA.sel=null;ANA.leg=[];return anaRender()}anaTry(m,true)}});
function anaStep(d){if(d<0&&ANA.cur.parent)anaGo(ANA.cur.parent);else if(d>0&&ANA.cur.kids[0]){ANA.anim=mvAnim(ANA.cur.kids[0].r);anaGo(ANA.cur.kids[0])}}
$("anv").onclick=e=>{const b=e.target.closest("[data-av2]");if(!b)return;const k=b.dataset.av2;
 if(k=="s")anaGo(ANA.root);else if(k=="-")anaStep(-1);else if(k=="+")anaStep(1);else if(k=="e"){let n=ANA.cur;while(n.kids[0])n=n.kids[0];anaGo(n)}else if(k=="f"){if(ANA.mode=="ed")ANA.ed.flip=!ANA.ed.flip;else ANA.flip=!ANA.flip;anaRender()}};
$("ans").addEventListener("click",e=>{const nb=e.target.closest("[data-nid]");if(nb)return anaGo(anaFind(+nb.dataset.nid));const ln=e.target.closest("[data-ln]");if(ln){const x=ANA.lines[+ln.dataset.ln];if(x&&x.pv){const u=x.pv[0];anaPlay({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]})}return}
 const b=e.target.closest("[data-x]");if(!b||b.tagName=="INPUT")return;const[k,v]=b.dataset.x.split(":");
 if(k=="mode"){if(v=="ed"){ANA.mode="ed";edFromFen(ANA.cur.fen);ecancel("ana")}else{ANA.mode="ana";anaEval()}anaRender();return anaPanel()}
 if(k=="flip"){ANA.flip=!ANA.flip;return anaRender()}
 if(k=="new"){anaReset();return anaGo(ANA.root)}
 if(k=="del"){const c=ANA.cur,p=c.parent;if(!p)return;p.kids=p.kids.filter(x=>x!==c);return anaGo(p)}
 if(k=="pro"){let c=ANA.cur;while(c.parent){const p=c.parent;p.kids=[c].concat(p.kids.filter(x=>x!==c));c=p}return anaPanel()}
 if(k=="cfen"){copyTxt(ANA.cur.fen,b);return}if(k=="cpgn"){copyTxt(anaPgn(),b);return}
 if(k=="play"){const t=new Chess(ANA.cur.fen);if(t.game_over())return toast("The game is already over in this position");startGame({fen:ANA.cur.fen,me:t.turn(),noHc:true,lbl:"From analysis"});return show("bots")}
 if(k=="load"){const s=$("anload").value.trim();if(!s)return;const v=fenCheck(s);if(v.fen){anaReset(v.fen);return anaGo(ANA.root)}
  const c=new Chess();let ok=false;try{ok=c.load_pgn(s,{sloppy:true})}catch(_){}if(ok&&c.history().length){const H=c.header();return anaFromGame(H.FEN&&H.SetUp!="0"?H.FEN:SFEN,c.history(),c.history().length)}$("anlm").textContent="That isn't a valid FEN or PGN ("+(typeof v=="string"?v:"")+")."}});
$("ans").addEventListener("change",e=>{const k=e.target.dataset.x;if(k=="eng"){ANA.eng=e.target.checked;anaEval();anaRender()}if(k=="arw"){ANA.arrow=e.target.checked;anaRender()}});
function copyTxt(s,b){const ok=()=>{if(b){const t=b.textContent;b.textContent="✓ Copied";setTimeout(()=>b.textContent=t,1500)}};try{navigator.clipboard.writeText(s).then(ok,()=>prompt("Copy:",s))}catch(_){prompt("Copy:",s)}}
addEventListener("keydown",e=>{if(vw!="analysis"||/INPUT|SELECT|TEXTAREA/.test((document.activeElement||{}).tagName||"")||e.ctrlKey||e.metaKey||ANA.mode!="ana")return;const k=e.key;
 if(k=="ArrowLeft"){anaStep(-1);e.preventDefault()}else if(k=="ArrowRight"){anaStep(1);e.preventDefault()}else if(k=="ArrowUp"||k=="Home"){anaGo(ANA.root);e.preventDefault()}else if(k=="ArrowDown"||k=="End"){let n=ANA.cur;while(n.kids[0])n=n.kids[0];anaGo(n);e.preventDefault()}
 else if(k=="f"||k=="F"){ANA.flip=!ANA.flip;anaRender()}else if(k=="e"||k=="E"){ANA.eng=!ANA.eng;anaEval();anaPanel();anaRender()}else if(k=="Escape"){ANA.sel=null;ANA.leg=[];ANA.dr.a=[];ANA.dr.c={};anaRender()}});
/* --- FEN editor --- */
function edFromFen(f){const p=f.split(" "),B=p[0].split("/").map(r=>{const a=[];for(const ch of r){if(/\d/.test(ch))for(let i=0;i<+ch;i++)a.push("");else a.push((ch==ch.toUpperCase()?"w":"b")+ch.toLowerCase())}return a});
 ANA.ed={B,turn:p[1]||"w",cas:{K:/K/.test(p[2]||""),Q:/Q/.test(p[2]||""),k:/k/.test(p[2]||""),q:/q/.test(p[2]||"")},tool:ANA.ed?ANA.ed.tool:"wq",flip:ANA.flip,msel:null}}
function edFen(){const E=ANA.ed,pl=E.B.map(r=>{let s="",n=0;r.forEach(c=>{if(!c)n++;else{if(n){s+=n;n=0}s+=c[0]=="w"?c[1].toUpperCase():c[1]}});return s+(n||"")}).join("/");
 const at=(sq,c)=>E.B[8-+sq[1]][FL.indexOf(sq[0])]==c;let cs="";if(E.cas.K&&at("e1","wk")&&at("h1","wr"))cs+="K";if(E.cas.Q&&at("e1","wk")&&at("a1","wr"))cs+="Q";if(E.cas.k&&at("e8","bk")&&at("h8","br"))cs+="k";if(E.cas.q&&at("e8","bk")&&at("a8","br"))cs+="q";
 return pl+" "+E.turn+" "+(cs||"-")+" - 0 1"}
function edPalette(){const E=ANA.ed,t=(c,k)=>'<button data-tool="'+c+k+'" class="'+(E.tool==c+k?"on":"")+'">'+pcs(c,k,"pc")+"</button>";
 return'<div class="pal">'+["k","q","r","b","n","p"].map(k=>t("w",k)).join("")+'<button data-tool="x" class="'+(E.tool=="x"?"on":"")+'" title="Eraser">🧽</button></div><div class="pal">'+["k","q","r","b","n","p"].map(k=>t("b",k)).join("")+'<button data-tool="mv" class="'+(E.tool=="mv"?"on":"")+'" title="Move pieces">✋</button></div>'}
function edClick(s){const E=ANA.ed,r=8-+s[1],f=FL.indexOf(s[0]);
 if(E.tool=="mv"){if(E.msel&&E.msel!=s){edMove(E.msel,s);return}E.msel=E.B[r][f]?s:null;return anaRender()}
 if(E.tool=="x")E.B[r][f]="";else{if(E.tool[1]=="k")E.B.forEach(row=>row.forEach((c,i)=>{if(c==E.tool)row[i]=""}));E.B[r][f]=E.B[r][f]==E.tool?"":E.tool}edUpd()}
function edMove(a,b){const E=ANA.ed,pa=E.B[8-+a[1]][FL.indexOf(a[0])];E.B[8-+b[1]][FL.indexOf(b[0])]=pa;E.B[8-+a[1]][FL.indexOf(a[0])]="";E.msel=null;edUpd()}
function edUpd(){anaRender();const f=edFen(),i=$("edf");if(i&&document.activeElement!==i)i.value=f;const v=fenCheck(f),m=$("edm");if(m){m.className="hlp "+(v.fen?"zok":"zbad");m.textContent=v.fen?"✓ Legal position":v}}
function edPanel(){const E=ANA.ed,v=fenCheck(edFen()),cb=(k,l)=>'<label class="tgl"><input type="checkbox" data-ec="'+k+'"'+(E.cas[k]?" checked":"")+"><span></span>"+l+"</label>";
 $("ans").innerHTML='<div class="hd"><span>🔍</span>Analysis Board</div><div class="pzt"><button data-x="mode:ana">Analysis</button><button class="on" data-x="mode:ed">Board editor</button></div>'+
 '<div class="sec"><small class="mu">Pick a piece below the board and click squares to place it (click again to remove). Use ✋ or drag to move pieces, 🧽 to erase.</small>'+
 '<label style="margin-top:12px">Side to move</label><div class="seg"><button data-et="w" class="'+(E.turn=="w"?"on":"")+'">White to move</button><button data-et="b" class="'+(E.turn=="b"?"on":"")+'">Black to move</button></div>'+
 '<label>Castling rights</label><div class="tgls">'+cb("K","White O-O")+cb("Q","White O-O-O")+cb("k","Black O-O")+cb("q","Black O-O-O")+"</div>"+
 '<label style="margin-top:10px">FEN</label><input class="inp" id="edf" value="'+esc(edFen())+'"><small id="edm" class="hlp '+(v.fen?"zok":"zbad")+'">'+(v.fen?"✓ Legal position":esc(v))+"</small></div>"+
 '<div class="ctl wrap"><button data-ea="start">♜ Start position</button><button data-ea="clear">⬜ Clear board</button><button data-ea="flip">⇅ Flip</button><button data-ea="copy">📋 Copy FEN</button></div>'+
 '<div class="sec"><button class="btn" data-ea="ana">🔍 Analyse this position</button><button class="btn btn2" data-ea="play">▶ Play vs bot from here</button><button class="btn btn2" data-ea="use">♞ Use as custom start in Play</button></div>'}
$("anpal").addEventListener("click",e=>{const b=e.target.closest("[data-tool]");if(!b)return;ANA.ed.tool=b.dataset.tool;ANA.ed.msel=null;anaRender()});
$("ans").addEventListener("click",e=>{if(ANA.mode!="ed")return;const E=ANA.ed,t=e.target.closest("[data-et]");if(t){E.turn=t.dataset.et;edUpd();return edPanel()}
 const a=e.target.closest("[data-ea]");if(!a)return;const k=a.dataset.ea,f=edFen(),v=fenCheck(f);
 if(k=="start"){edFromFen(SFEN);edUpd();return edPanel()}if(k=="clear"){E.B=E.B.map(r=>r.map(()=>""));edUpd();return edPanel()}if(k=="flip"){E.flip=!E.flip;return anaRender()}if(k=="copy")return copyTxt(f,a);
 if(!v.fen)return toast("Fix the position first: "+v);
 if(k=="ana"){ANA.mode="ana";anaReset(v.fen);ANA.flip=E.flip;anaGo(ANA.root);return}
 if(k=="play"){startGame({fen:v.fen,me:v.fen.split(" ")[1],noHc:true,lbl:"Custom position"});return show("bots")}
 if(k=="use"){GS.sp="fen";GS.fen=v.fen;gsave();toast("Saved as your custom starting position in Play → More options");return show("bots")}});
$("ans").addEventListener("change",e=>{const k=e.target.dataset.ec;if(k&&ANA.mode=="ed"){ANA.ed.cas[k]=e.target.checked;edUpd()}});
$("ans").addEventListener("input",e=>{if(e.target.id=="edf"&&ANA.mode=="ed"){const v=fenCheck(e.target.value);if(v.fen){edFromFen(v.fen);anaRender();const m=$("edm");m.className="hlp zok";m.textContent="✓ Legal position"}else{const m=$("edm");m.className="hlp zbad";m.textContent=v}}});

/* ===================== OPENINGS: EXPLORER + TRAINER ===================== */
const OPX={tab:"exp",path:[],flip:false,sel:null,leg:[],dr:{a:[],c:{}},anim:null,lines:[],dp:0,trn:null,q:"",pick:0,col:"auto",bot:4,pc:"w"};
let OPS=null,OPSn=-1;
function opStats(){const a=arcGet();if(OPSn==a.length&&OPS)return OPS;OPS=new Map();OPSn=a.length;
 a.forEach(e=>{if(e.imp||e.fen||e.v9)return;const t=new Chess(),seen=new Set();const add=()=>{const k=fenKey(t.fen());if(seen.has(k))return;seen.add(k);const s=OPS.get(k)||{w:0,d:0,l:0};s[e.res]=(s[e.res]||0)+1;OPS.set(k,s)};add();for(let i=0;i<Math.min(30,e.mv.length);i++){if(!t.move(e.mv[i]))break;add()}});return OPS}
function opxFen(){const t=new Chess();OPX.path.forEach(s=>t.move(s));return t}
function opxOpen(){bookInit();needEngine();opxRender();opxPanel();opxEval()}
function opxRender(){const el=$("opb");if(!el)return;const T=OPX.trn,t=T?T.t:opxFen(),h=t.history({verbose:true}),lm=h[h.length-1],A=OPX.anim;OPX.anim=null;
 el.innerHTML=boardHTML({B:t.board(),flip:OPX.flip,lm:lm?{from:lm.from,to:lm.to}:null,sel:OPX.sel,dots:OPX.sel?OPX.leg:[],hl:OPX.dr.c,ck:ckSq(t),ht:T&&T.hint?[T.hint]:[]})+arrowSVG(OPX.dr.a.concat(T&&T.show?[{u:T.show,c:"#81b64c"}]:[]),OPX.flip);doAnim(A,"opb",OPX.flip)}
function opxEval(){ecancel("opx");if(OPX.tab!="exp"||vw!="openings")return;const fen=opxFen().fen(),t=new Chess(fen);OPX.lines=[];if(t.game_over()||fb||!W)return opxLines();
 ejob({kind:"opx",pri:1,sticky:true,fen,opts:{mpv:3},go:"depth 20 movetime 6000",onInfo:(j,x)=>{if(opxFen().fen()!=fen)return;OPX.lines[x.k-1]=x;OPX.dp=x.d;opxLines()},onDone:()=>{}});opxLines()}
let opxT=0;function opxLines(){const el=$("opl");if(!el)return;const n=Date.now();if(n-opxT<180&&OPX.lines.length)return;opxT=n;const fen=opxFen().fen();
 el.innerHTML=OPX.lines.length?OPX.lines.filter(Boolean).map(x=>{const v=wpov(fen,x.cp);return'<div class="eln" data-op="'+esc(sanLine(fen,x.pv,1)[0]||"")+'"><b class="'+(v>=0?"evp":"evn")+'">'+fmtEv(v)+"</b><span>"+esc(sanLineNum(fen,x.pv,6))+"</span></div>"}).join("")+'<small class="mu">depth '+OPX.dp+"</small>":'<small class="mu">'+(fb||!W?"Engine unavailable":"Engine thinking…")+"</small>"}
function opxPanel(){const el=$("ops"),tabs='<div class="hd"><span>📖</span>Openings<button class="hbtn2" data-v="learn">← Academy</button></div><div class="pzt"><button data-o="tab:exp" class="'+(OPX.tab=="exp"?"on":"")+'">Explorer</button><button data-o="tab:trn" class="'+(OPX.tab=="trn"?"on":"")+'">Opening Trainer</button></div>';
 if(OPX.tab=="trn")return el.innerHTML=tabs+trnPanel();
 const t=opxFen(),fen=t.fen(),fens=[new Chess().fen()],tt=new Chess();OPX.path.forEach(s=>{tt.move(s);fens.push(tt.fen())});const op=openingOf(fens),kids=bookKids(fen),S=opStats(),inB=!!bookNode(fen);
 const st=k=>{const s=S.get(k);if(!s)return'<span class="mu">–</span>';const n=s.w+s.d+s.l;return'<span class="wdl" title="Your results: '+s.w+" wins, "+s.d+" draws, "+s.l+' losses"><i style="width:'+s.w/n*100+'%;background:#81b64c"></i><i style="width:'+s.d/n*100+'%;background:#9a9a9a"></i><i style="width:'+s.l/n*100+'%;background:#ca3431"></i></span><small>'+n+"</small>"};
 let h=tabs+'<div class="sec"><div class="opn2">'+(op?"<b>"+op.eco+"</b> "+esc(op.name):"<b>Starting position</b>")+'</div><div class="mvline">'+(OPX.path.length?OPX.path.map((s,i)=>(i%2?"":'<i>'+(i/2+1)+".</i>")+'<b data-o="cut:'+(i+1)+'">'+esc(s)+"</b>").join(" "):'<small class="mu">Play a move on the board or pick one below.</small>')+"</div>"+(inB?"":'<small class="zbad">Out of book — this position isn\u2019t in the opening library.</small>')+"</div>";
 h+='<div class="sec"><label>Book moves</label>'+(kids.length?'<div class="okids">'+kids.map(k=>'<button data-o="mv:'+esc(k.san)+'"><b>'+esc(k.san)+"</b><span>"+(k.name?esc(k.name):'<i class="mu">continuation</i>')+"</span><em>"+k.lines+" line"+(k.lines>1?"s":"")+"</em>"+st(k.key)+"</button>").join("")+"</div>":'<small class="mu">No further book moves.</small>')+'<small class="hlp">Bars show <b>your</b> results with this move (from your archive of bot games), not master statistics.</small></div>';
 h+='<div class="sec"><label>Engine evaluation</label><div id="opl"></div></div>';
 h+='<div class="sec"><label>Practise this opening against a bot</label><div class="pzr"><select data-os="bot" style="flex:1.4">'+LV.map((l,i)=>'<option value="'+i+'"'+(OPX.bot==i?" selected":"")+">"+l[0]+" ("+l[1]+")</option>").join("")+'</select><select data-os="pc" style="flex:1"><option value="w"'+(OPX.pc=="w"?" selected":"")+'>as White</option><option value="b"'+(OPX.pc=="b"?" selected":"")+">as Black</option></select></div><button class=\"btn\" data-o=\"practise\" style=\"margin-top:10px\">▶ Play from this position</button></div>";
 h+='<div class="ctl wrap"><button data-o="back">◀ Back</button><button data-o="reset">⏮ Start</button><button data-o="flip">⇅ Flip</button><button data-o="ana">🔍 Analysis board</button></div>';
 el.innerHTML=h;opxLines()}
function trnLines(){bookInit();const q=OPX.q.toLowerCase();return BK.list.filter(e=>e.sans.length>=3&&(!q||(e.eco+" "+e.name).toLowerCase().includes(q)))}
const TRS=()=>lsGet("otrn",{});
function trnSide(e){return/(Defense|Defence|Countergambit|Sicilian|French|Caro|Pirc|Modern|Dutch|Benoni|Benko|Grünfeld|Indian|Slav|Scandinavian|Alekhine|Philidor|Petrov|Latvian|Elephant|Budapest|Englund|Stafford|Traxler|Schliemann|Owen|Nimzowitsch|Tarrasch|Marshall|Berlin|Albin|Chigorin|Accepted)/.test(e.name)?"b":"w"}
function trnPanel(){const T=OPX.trn,R=TRS();
 if(T){const e=T.e,i=T.i,done=i>=e.sans.length;let h='<div class="sec"><div class="opn2"><b>'+e.eco+"</b> "+esc(e.name)+'</div><small class="mu">You play '+(T.color=="w"?"White":"Black")+" · move "+Math.min(e.sans.length,i+1)+" of "+e.sans.length+'</small><div class="pzbar"><i style="width:'+Math.round(i/e.sans.length*100)+'%"></i></div>'+
  '<div class="mvline">'+e.sans.map((s,k)=>(k%2?"":"<i>"+(k/2+1)+".</i>")+(k<i?"<b>"+esc(s)+"</b>":"<b class=\"mu\">?</b>")).join(" ")+"</div></div>";
  h+='<div class="sec trm">'+(T.msg||"")+"</div>";
  h+='<div class="ctl wrap">'+(done?'<button data-o="tagain">↻ Again</button><button data-o="tnext">Next line ▶</button>':'<button data-o="tshow">👁 Show move</button><button data-o="tagain">↻ Restart</button>')+'<button data-o="tquit">☰ All lines</button></div>';return h}
 const L=trnLines();let h='<div class="sec"><input class="inp" data-oq placeholder="Search openings, e.g. Sicilian or C50" value="'+esc(OPX.q)+'"><small class="hlp">Pick a line, then play the book moves from memory. The trainer plays the other side. Two wrong tries reveal a hint.</small></div><div id="olist">';
 h+=L.map(e=>{const r=R[e.i];return'<button class="arow'+(OPX.pick==e.i?" on":"")+'" data-o="pick:'+e.i+'"><u style="background:'+(r&&r.best===0?"#81b64c":r?"#5c8bb0":"#555")+'">'+(r?r.n:"·")+"</u><span><b>"+e.eco+" "+esc(e.name)+"</b><small>"+esc(e.sans.slice(0,8).join(" "))+(e.sans.length>8?" …":"")+" · "+e.sans.length+" plies"+(r?" · best: "+r.best+" mistake"+(r.best==1?"":"s"):"")+"</small></span></button>"}).join("")+"</div>";
 const sel=BK.list[OPX.pick];if(sel){const def=trnSide(sel);h+='<div class="sec"><b>'+esc(sel.name)+'</b><label style="margin-top:8px">Train as</label><div class="seg">'+[["auto","Auto ("+(def=="w"?"White":"Black")+")"],["w","White"],["b","Black"]].map(([k,l])=>'<button data-o="col:'+k+'" class="'+(OPX.col==k?"on":"")+'">'+l+"</button>").join("")+'</div><button class="btn" data-o="tstart">▶ Start training</button></div>'}
 return h}
function trnStart(i){const e=BK.list[i];if(!e)return;OPX.pick=i;const color=OPX.col=="auto"?trnSide(e):OPX.col;OPX.trn={e,color,i:0,t:new Chess(),miss:0,wrong:0,hint:null,show:null,msg:"Your move — play the book move."};OPX.flip=color=="b";OPX.sel=null;OPX.leg=[];ecancel("opx");trnAuto();opxRender();opxPanel()}
function trnAuto(){const T=OPX.trn;if(!T||T.i>=T.e.sans.length)return trnDone();if(T.t.turn()!=T.color){T.lock=true;const k=T;setTimeout(()=>{if(OPX.trn!==k)return;const r=k.t.move(k.e.sans[k.i]);k.i++;k.lock=false;OPX.anim=mvAnim(r);sfxMove(r);k.msg="Your move.";opxRender();opxPanel();if(k.i>=k.e.sans.length)trnDone()},480)}}
function trnTry(mv,nan){const T=OPX.trn;if(!T||T.lock||T.i>=T.e.sans.length)return;const t2=new Chess(T.t.fen()),r=t2.move({from:mv.from,to:mv.to,promotion:mv.promotion});if(!r)return;
 if(r.san.replace(/[+#]/g,"")==T.e.sans[T.i].replace(/[+#]/g,"")){T.t.move(r.san);T.i++;T.wrong=0;T.hint=null;T.show=null;OPX.anim=nan?null:mvAnim(r);sfxMove(r);T.msg='<span class="zok">✓ Correct!</span>';OPX.sel=null;OPX.leg=[];opxRender();opxPanel();trnAuto()}
 else{T.miss++;T.wrong++;sfx("bad");const ex=new Chess(T.t.fen()).move(T.e.sans[T.i]);if(T.wrong>=2&&ex)T.hint=ex.from;T.msg='<span class="zbad">✗ '+esc(r.san)+" isn\u2019t the book move"+(T.wrong>=2?" — hint: move the highlighted piece.":". Try again.")+"</span>";OPX.sel=null;OPX.leg=[];opxRender();opxPanel()}}
function trnDone(){const T=OPX.trn;if(!T||T.fin)return;T.fin=true;const R=TRS(),r=R[T.e.i]||{n:0,best:99};r.n++;r.best=Math.min(r.best,T.miss);R[T.e.i]=r;lsSet("otrn",R);sfx("ok");
 T.msg='<span class="zok">🎉 Line complete with '+T.miss+" mistake"+(T.miss==1?"":"s")+"!</span>"+(T.miss==0?" Perfect recall.":"");dailyHook("opening",{});opxPanel()}
function opxClick(s){const T=OPX.trn,t=T?T.t:opxFen();if(T&&(T.lock||T.fin||t.turn()!=T.color))return;const m=OPX.leg.filter(x=>x.to==s);
 if(OPX.sel&&m.length)return opxTry(m);const p=t.get(s);if(p&&p.color==t.turn()&&OPX.sel!=s){OPX.sel=s;OPX.leg=t.moves({square:s,verbose:true})}else{OPX.sel=null;OPX.leg=[]}opxRender()}
function opxTry(m,nan){if(m[0].promotion)return promoPick($("opb"),m[0].to,m[0].color,OPX.flip,t=>{if(t)opxApply(m.find(x=>x.promotion==t),nan);else{OPX.sel=null;OPX.leg=[];opxRender()}});opxApply(m[0],nan)}
function opxApply(mv,nan){if(OPX.trn)return trnTry(mv,nan);const t=opxFen(),r=t.move({from:mv.from,to:mv.to,promotion:mv.promotion});if(!r)return;OPX.path.push(r.san);OPX.sel=null;OPX.leg=[];OPX.dr.a=[];OPX.dr.c={};OPX.anim=nan?null:mvAnim(r);sfxMove(r);opxRender();opxPanel();opxEval()}
attachBoard($("opb"),{click:opxClick,draw:OPX.dr,redraw:()=>opxRender(),canDrag:s=>{const T=OPX.trn,t=T?T.t:opxFen(),p=t.get(s);return!!p&&p.color==t.turn()&&(!T||(!T.lock&&!T.fin&&T.color==t.turn()))},
 drop:(f,s)=>{const T=OPX.trn,t=T?T.t:opxFen(),m=t.moves({square:f,verbose:true}).filter(x=>x.to==s);if(!m.length||(T&&(T.lock||T.fin))){OPX.sel=null;OPX.leg=[];return opxRender()}opxTry(m,true)}});
$("ops").addEventListener("click",e=>{const ln=e.target.closest("[data-op]");if(ln&&ln.dataset.op&&!OPX.trn){const t=opxFen(),r=t.move(ln.dataset.op);if(r)opxApply(r);return}
 const b=e.target.closest("[data-o]");if(!b)return;const i=b.dataset.o.indexOf(":"),k=i<0?b.dataset.o:b.dataset.o.slice(0,i),v=i<0?"":b.dataset.o.slice(i+1);
 if(k=="tab"){OPX.tab=v;if(v=="exp"){OPX.trn=null;OPX.flip=false}opxRender();opxPanel();return opxEval()}
 if(k=="mv"){const t=opxFen(),r=t.move(v);if(r)opxApply(r);return}
 if(k=="cut"){OPX.path=OPX.path.slice(0,+v);opxRender();opxPanel();return opxEval()}
 if(k=="back"){OPX.path.pop();opxRender();opxPanel();return opxEval()}if(k=="reset"){OPX.path=[];opxRender();opxPanel();return opxEval()}if(k=="flip"){OPX.flip=!OPX.flip;return opxRender()}
 if(k=="ana")return anaFromGame(SFEN,OPX.path,OPX.path.length);
 if(k=="practise"){const op=openingOf((()=>{const t=new Chess(),a=[t.fen()];OPX.path.forEach(s=>{t.move(s);a.push(t.fen())});return a})());startGame({moves:OPX.path.slice(),me:OPX.pc,bot:OPX.bot,noHc:true,lbl:op?op.name:"Opening practice"});return show("bots")}
 if(k=="pick"){OPX.pick=+v;return opxPanel()}if(k=="col"){OPX.col=v;return opxPanel()}
 if(k=="tstart")return trnStart(OPX.pick);if(k=="tagain")return trnStart(OPX.trn?OPX.trn.e.i:OPX.pick);
 if(k=="tnext"){const L=trnLines(),j=L.findIndex(x=>x.i==OPX.trn.e.i);return trnStart((L[(j+1)%L.length]||L[0]).i)}
 if(k=="tquit"){OPX.trn=null;OPX.flip=false;opxRender();return opxPanel()}
 if(k=="tshow"&&OPX.trn){const T=OPX.trn,ex=new Chess(T.t.fen()).move(T.e.sans[T.i]);if(ex){T.show=ex.from+ex.to;T.miss++;T.msg="The book move is <b>"+esc(ex.san)+"</b>. Play it to continue.";opxRender();opxPanel()}}});
$("ops").addEventListener("change",e=>{const k=e.target.dataset.os;if(k)OPX[k]=k=="bot"?+e.target.value:e.target.value});
$("ops").addEventListener("input",e=>{if(e.target.matches("[data-oq]")){OPX.q=e.target.value;const pos=e.target.selectionStart;opxPanel();const i=$("ops").querySelector("[data-oq]");i.focus();i.setSelectionRange(pos,pos)}});
$("opv").onclick=e=>{const b=e.target.closest("[data-ov]");if(!b)return;const k=b.dataset.ov;if(k=="f"){OPX.flip=!OPX.flip;return opxRender()}if(OPX.trn)return;if(k=="-")OPX.path.pop();if(k=="s")OPX.path=[];opxRender();opxPanel();opxEval()};

/* ===================== TACTICS TRAINER ===================== */
const TACS=[["fork","Forks","♞","One piece attacks two or more targets at once."],["pin","Pins","📌","Freeze a piece that shields something more valuable behind it."],["skewer","Skewers","🗡","Attack a valuable piece so that the one behind it falls."],["discovered","Discovered attacks","💥","Move one piece to unleash an attack from another."],["sacrifice","Sacrifices","🎁","Give up material to gain something bigger."],["mate","Mating patterns","♚","Finish the game: checkmate in a few moves."],["backRank","Back-rank mates","🏰","Exploit a king trapped behind its own pawns."],["smothered","Smothered mates","🐴","A knight mates a king boxed in by its own pieces."],["defense","Defence","🛡","Escape a check or threat, then strike back."]];
function tacProgress(p){const el=$("tacp");if(el)el.innerHTML=p>=1?"":"Analysing the puzzle library for tactical motifs… "+Math.round(p*100)+"%"}
function tacOpen(){const cnt=k=>ZD.filter(p=>p.t.includes(k)).length,sol=ZS.tac||{};
 $("tac").innerHTML='<div class="pgx"><button class="lnk back" data-v="learn">← Academy</button><h1>🎯 Tactics Trainer</h1><p class="sub">Train one pattern at a time with puzzles tagged by motif. Solved counts are saved on this device.</p><div id="tacp" class="mu"></div><div class="fg">'+
  TACS.map(([k,n,i,d])=>{const c=ZTAG.done||["mate","defense"].includes(k)?cnt(k):null;return'<button class="fc tcard" data-tac="'+k+'"'+(c===0?" disabled":"")+'><span class="ic">'+i+"</span><b>"+n+"</b><small>"+d+"</small><small class=\"tcn\">"+(c==null?"Counting…":c+" puzzles")+(sol[k]?" · ✓ "+sol[k]+" solved":"")+"</small></button>"}).join("")+"</div></div>";
 if(!ZTAG.done)zTagRun(()=>{if(vw=="tactics")tacOpen()})}
$("tac").addEventListener("click",e=>{const b=e.target.closest("[data-tac]");if(!b||b.disabled)return;const k=b.dataset.tac;
 Z.inited=true;show("puzzles");zStop();Z.mode="custom";Z.th=[k];Z.mn=400;Z.mx=2400;Z.onlyMiss=false;ZS.ccur=null;Z.state="idle";Z.fb="";zNextCustom();zBars();zMsg();zPanel()});

/* ===================== ENDGAME TRAINER ===================== */
const EGL=[
 {id:"kq",cat:"Basic mates",name:"Queen mate",goal:"win",side:"w",fen:"8/8/8/3k4/8/8/8/Q3K3 w - - 0 1",d:"Use the queen to box the king toward an edge, then bring your king up to help. Watch out for stalemate!"},
 {id:"kr",cat:"Basic mates",name:"Rook mate",goal:"win",side:"w",fen:"8/8/8/4k3/8/8/8/R3K3 w - - 0 1",d:"Cut the king off with the rook, take the opposition with your king and push it to the edge."},
 {id:"bb",cat:"Basic mates",name:"Two bishops mate",goal:"win",side:"w",fen:"8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1",d:"Side-by-side bishops form a wall. Drive the king into a corner — mind the 50-move rule."},
 {id:"bn",cat:"Basic mates",name:"Bishop + knight mate",goal:"win",side:"w",fen:"8/8/8/4k3/8/8/8/1N2KB2 w - - 0 1",d:"The hardest basic mate: force the king into a corner of your bishop's colour within 50 moves."},
 {id:"kp",cat:"King and pawn",name:"King in front of the pawn",goal:"win",side:"w",fen:"4k3/8/4K3/4P3/8/8/8/8 w - - 0 1",d:"Your king on the sixth rank in front of its pawn wins whoever is to move. Escort the pawn home."},
 {id:"brk",cat:"King and pawn",name:"Pawn breakthrough",goal:"win",side:"w",fen:"8/ppp5/8/PPP5/8/8/8/K6k w - - 0 1",d:"Three pawns against three, kings far away. Find the sacrificial breakthrough that queens a pawn."},
 {id:"opp1",cat:"Opposition",name:"Take the opposition",goal:"win",side:"w",fen:"8/8/4k3/8/8/4K3/4P3/8 w - - 0 1",d:"Your pawn is still at home, so you have a spare tempo. Step forward to take the opposition (1.Ke4!), reach a key square in front of the pawn and promote."},
 {id:"opp2",cat:"Opposition",name:"Defend with the opposition",goal:"draw",side:"b",n:20,fen:"4k3/8/8/4PK2/8/8/8/8 b - - 0 1",d:"You are Black. Stay in front of the pawn and take the opposition at the right moment. Hold for 20 moves or reach a draw."},
 {id:"tri",cat:"Triangulation",name:"Triangulate to win",goal:"win",side:"w",fen:"8/1p1k4/1P6/2PK4/8/8/8/8 w - - 0 1",d:"Mutual zugzwang: whoever moves loses ground. Walk your king around the triangle d5–e5–d4 to pass the move to Black. (1.c6+ only draws!)"},
 {id:"luc",cat:"Rook endings",name:"Lucena position",goal:"win",side:"w",fen:"1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1",d:"Build a bridge: drive the black king away with a check, lift your rook to the fourth rank and shelter your king from the checks."},
 {id:"phi",cat:"Rook endings",name:"Philidor position",goal:"draw",side:"b",n:25,fen:"4k3/8/r7/3PK3/8/8/8/7R b - - 0 1",d:"You are Black. Keep your rook on the sixth rank until the pawn advances, then check from behind. Hold for 25 moves."},
 {id:"qp",cat:"Queen endings",name:"Queen vs pawn on the 7th",goal:"win",side:"w",fen:"Q7/8/8/8/8/8/3pk3/7K w - - 0 1",d:"Force the black king in front of its pawn with checks, gain a tempo each time to bring your king closer, then win."}];
function egtOpen(){const P2=lsGet("egtp",{}),cats=[...new Set(EGL.map(x=>x.cat))];
 $("egt").innerHTML='<div class="pgx"><button class="lnk back" data-v="learn">← Academy</button><h1>♔ Endgame Trainer</h1><p class="sub">Play each position against full-strength Stockfish. Win exercises need checkmate; draw exercises need a drawn result or surviving the stated number of moves.</p>'+
  cats.map(c=>'<h3 class="egc">'+c+'</h3><div class="egl">'+EGL.filter(x=>x.cat==c).map(x=>{const t=new Chess(x.fen),p=P2[x.id];return'<div class="egi'+(p&&p.ok?" ok":"")+'"><div class="bdx bdp mini">'+boardHTML({B:t.board(),flip:x.side=="b"})+'</div><div class="egb"><b>'+x.name+(p&&p.ok?' <span class="zok">✓</span>':"")+'</b><span class="gl '+x.goal+'">'+(x.goal=="win"?"Goal: win":"Goal: draw")+" · you play "+(x.side=="w"?"White":"Black")+"</span><small>"+x.d+'</small><button class="btn" data-eg="'+x.id+'">'+(p&&p.ok?"Play again":"Start")+"</button>"+(p?'<small class="mu">'+p.tries+" attempt"+(p.tries>1?"s":"")+"</small>":"")+"</div></div>"}).join("")+"</div>").join("")+"</div>"}
$("egt").addEventListener("click",e=>{const b=e.target.closest("[data-eg]");if(!b)return;const x=EGL.find(y=>y.id==b.dataset.eg);if(!x)return;
 startGame({fen:x.fen,me:x.side,bot:9,tc:"0",noHc:true,lbl:"Endgame: "+x.name,trainer:{id:x.id,name:x.name,goal:x.goal,n:x.n||0,d:x.d}});show("bots")});
function trainerDone(res){const T=GM.trainer;if(!T)return;const ok=T.goal=="win"?res=="w":res!="l";T.res=ok?"✅ Exercise complete!":"❌ Not this time — press Try again.";
 const P2=lsGet("egtp",{}),p=P2[T.id]||{tries:0,ok:false};p.tries++;if(ok)p.ok=true;P2[T.id]=p;lsSet("egtp",P2);if(ok)dailyHook("endgame",{})}
function trainerBanner(){const el=$("trb"),T=GM.trainer;if(!el)return;el.hidden=!T;if(T)el.innerHTML="<b>🎯 "+esc(T.name)+"</b> — "+(T.goal=="win"?"win by checkmate":"hold the draw"+(T.n?" for "+T.n+" moves":""))+'<button class="lnk" data-v="endgames" style="margin:0 0 0 8px">All exercises</button>'}
$("trb").addEventListener("click",e=>{const b=e.target.closest("[data-v]");if(b)show(b.dataset.v)});
/* ===================== ACADEMY HUB ===================== */
function learnOpen(){const sol=ZS.tac||{},ts=Object.values(sol).reduce((a,b)=>a+b,0),R=TRS(),ol=Object.keys(R).length,E2=lsGet("egtp",{}),eg=Object.values(E2).filter(x=>x.ok).length;bookInit();
 const card=(v,ic,t,d,stat,pct)=>'<button class="fc acard" data-v="'+v+'"><span class="ic">'+ic+"</span><b>"+t+"</b><small>"+d+'</small><div class="pzbar"><i style="width:'+Math.round(pct*100)+'%"></i></div><small class="tcn">'+stat+"</small></button>";
 $("learn").innerHTML='<div class="pgx"><h1>🎓 Academy</h1><p class="sub">Understand how chess works and what makes a good plan. Three ways to train — pick one.</p><div class="fg acg">'+
  card("tactics","🎯","Tactics Trainer","Spot forks, pins, skewers, discovered attacks, sacrifices and mating patterns — the short-term tricks that win material.",ts+" themed puzzles solved",Math.min(1,ts/100))+
  card("openings","📖","Openings","Explore "+BK.list.length+" named openings move by move, see the engine's view and drill lines in the Opening Trainer.",ol+" of "+BK.list.filter(e=>e.sans.length>=3).length+" lines trained",ol/Math.max(1,BK.list.filter(e=>e.sans.length>=3).length))+
  card("endgames","♔","Endgame Trainer","King and pawn, opposition, triangulation, Lucena, Philidor and the basic mates — the technique to convert an advantage.",eg+" of "+EGL.length+" exercises completed",eg/EGL.length)+"</div></div>"}
