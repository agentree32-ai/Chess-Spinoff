const $=i=>document.getElementById(i),g=new Gm();
const LV=[["Martin",400,.85,1320,100,"🐣","Hi! I am still learning where the pieces go."],["Nora",700,.65,1320,120,"🐢","Slow and steady. Good luck!"],["Jimmy",1000,.3,1320,150,"🐸","Let us have some fun."],["Wayne",1200,.1,1320,200,"🦊","I like tricky tactics."],["Elena",1400,0,1400,400,"🐼","Ready when you are."],["Sven",1700,0,1700,700,"🦉","I never rush a decision."],["Aron",2000,0,2000,1000,"🐺","Do not blunder."],["Ingrid",2300,0,2300,1500,"🦅","Prepare yourself."],["Viktor",2600,0,2600,2000,"🐉","Show me your best."],["Kaan",2767,0,2767,2200,"🐀","Squeak. I already know how this endgame ends."],["Stockfish",3190,0,0,2500,"🤖","Full strength. No mercy."]];
const LVX=[["GB","Beginner","About 85% of Martin's moves are completely random. He leaves pieces hanging and rarely notices threats — ideal for learning how the pieces move and practising checkmates."],
 ["NO","Novice","Nora plays a random move roughly two times in three. The rest come from a weakened engine with almost no thinking time, so expect regular blunders."],
 ["US","Casual","Jimmy plays sensibly most of the time (30% random moves). He grabs free material but misses most tactics and has no plan."],
 ["AU","Improving","Wayne only rarely plays a random move (10%). He spots simple one-move tactics, so stop leaving pieces undefended."],
 ["ES","Club beginner","Elena is Stockfish limited to roughly 1400 strength with 0.4 s per move and no random moves. Solid but beatable with good tactics."],
 ["SE","Club player","Sven plays at roughly 1700 with 0.7 s per move. He punishes loose pieces and knows the basic endgames."],
 ["HU","Strong club","Aron plays at roughly 2000. Expect accurate tactics and sensible plans — you need to outplay him positionally."],
 ["DE","Expert","Ingrid plays at roughly 2300 (master level) with 1.5 s per move. Small inaccuracies get punished."],
 ["IS","Master","Viktor plays at roughly 2600 (grandmaster level) with 2 s per move. Very few mistakes."],
 ["TR","Super-GM","Kaan plays at roughly 2767 (super-grandmaster level) with 2.2 s per move. He hoards tiny advantages, scurries into long endgames and grinds you down — one slip and he's through the gap."],
 ["","Maximum","Unrestricted Stockfish: 2.5 s per move, up to depth 24. Practically unbeatable — use it to test your defence and endgame technique."]];
/* Every bot has its own fixed playstyle: p = base style, fav = favourite piece, agg = adds attacking flavour */
const BST=[{p:"agg",fav:"n",ic:"🐴",t:"Knight hopper",d:"Loves jumping his knights forward toward your side of the board, even when it makes little sense."},
 {p:"def",fav:"p",ic:"🛡",t:"Cautious turtle",d:"Keeps her pieces at home, pushes pawns slowly and avoids trades and risks."},
 {p:"agg",fav:"q",ic:"👸",t:"Queen rusher",d:"Brings his queen out early and goes straight for your king. Punish the early queen!"},
 {p:"tac",fav:"n",ic:"⚡",t:"Trickster",d:"Hunts forks and cheap shots, especially with knights. Watch every square his knights can reach."},
 {p:"pos",fav:"b",ic:"🧭",t:"Calm positional",d:"Develops sensibly, loves her bishops and builds small long-term advantages. Rarely attacks first."},
 {p:"pos",agg:1,fav:"r",ic:"🏹",t:"Positional attacker",d:"Builds a solid centre, then opens files for his rooks and switches to the attack."},
 {p:"agg",fav:"p",ic:"🌪",t:"Pawn stormer",d:"Hurls pawns at your king and plays for the attack at almost any cost."},
 {p:"def",fav:"k",ic:"🏰",t:"Fortress builder",d:"Defends the whole game: castles early, keeps her king wrapped up, trades pieces and waits for your mistakes."},
 {p:"tac",fav:"q",ic:"🎯",t:"Sacrificer",d:"Sharp and tactical. Happily gives up material to rip open your king."},
 {p:"pos",fav:"r",ic:"🧀",t:"Endgame grinder",d:"Trades pieces early, steers toward endgames and nibbles away at weak pawns move after move. He never lets go of a small edge."},
 {p:"bal",fav:"",ic:"🤖",t:"Universal",d:"No style and no weaknesses — just the strongest move every time."}];
const crowns=()=>lsGet("crowns",{});
// One-time: Kaan was inserted at position 9, so Stockfish moved from 9 to 10 — carry its saved crowns and archived games along.
(function(){if(lsGet("botv",1)>=2)return;const C=crowns();if(C[9]!=null){C[10]=C[9];delete C[9];lsSet("crowns",C)}
 try{const a=lsGet("garc",[]);let ch=false;a.forEach(e=>{if(e.bot==9){e.bot=10;ch=true}});if(ch)localStorage.setItem("garc",JSON.stringify(a))}catch(e){}
 try{const o=lsGet("otrn",null);if(o&&o.bot==9){o.bot=10;lsSet("otrn",o)}}catch(e){}lsSet("botv",2)})();
const crownSVG=(on,cls)=>'<svg viewBox="0 0 24 24" class="crn'+(on?" on":"")+(cls?" "+cls:"")+'"><path d="M3 8.5l4.6 4L12 5l4.4 7.5L21 8.5 19 19.5H5z"/><rect x="5" y="20.3" width="14" height="2.2" rx="1"/></svg>';
function crownRow(n,cls){return'<span class="crw'+(cls?" "+cls:"")+'">'+[0,1,2].map(i=>crownSVG(i<n)).join("")+"</span>"}const G={p:"♟︎",n:"♞",r:"♜",b:"♝",q:"♛",k:"♚"},VAL={p:1,n:3,b:3,r:5,q:9},ST={p:8,n:2,b:2,r:2,q:1};
let hv=null,vw="home",anim=null,engStarted=false,pmq=[],psel=null,bot=4,T={w:0,b:0},inc=0,tcOn=false,tlast=0,RV=null,RVc=null,AN=null,endT="",goHide=false,me="w",bc="w",sel=null,legal=[],busy=false,over=false,ready=false,fb=false,evalCp=0,last=null,msg="",pend="",W=null;
let PH="setup",gameStarted=false,paused=false,pendBot=null,hintA=null,peek=false,noAnim=false,CPM=[],lowWarn={},opName="",pendStart=null;
const DRM={a:[],c:{}};
let GM={start:SFEN,o:{},rated:true,hints:0,tb:0,trainer:null,imp:null,pers:"bal",lbl:""};
function snd(h){sfx(h>=500?"check":h<=230?"capture":"move")}
const send=c=>W&&W.postMessage(c);

/* ---------- names, ratings, avatars ---------- */
const oc=c=>c=="w"?"b":"w";
function nameOf(c){if(GM.imp)return GM.imp[c]||(c=="w"?"White":"Black");return c==me?P.name||"You":LV[bot][0]}
const oppName=()=>nameOf(oc(me));
// Ratings come only from online games; bot games are practice and never change them.
function ratingOf(c){if(GM.imp)return GM.imp[c+"r"]||"";return c==me?(myRating()||""):LV[bot][1]}
function avOf(c){if(GM.imp)return avHTML(c=="w"?"♔":"♚");return c==me?avHTML(P.av,P.img):avHTML(LV[bot][5],"","bav")}
function flagOf(c){if(GM.imp)return"";return c==me?P.flag:LVX[bot][0]}

/* ---------- engine message router ---------- */
function eng(l){
 if(l=="uciok"){send("setoption name Hash value 16");send("isready");return}
 if(l=="readyok"){if(engUp)return;engUp=true;clearTimeout(engTimer);fb=false;
  const first=!ready;ready=true;
  if(arcPend){const e=arcPend;arcPend=null;arcApply(e)}
  else if(pendStart){const o=pendStart;pendStart=null;newGame(o)}
  else if(revQ){revQ=false;review()}
  else if(first&&!gameStarted)goSetup();
  epump();render();if(engKind=="lite"&&!busy&&!over&&!RV)$("st").textContent=engNote();return}
 eline(l)}
function startGame(o){if(!engStarted){engStarted=true;initEngine()}if(!ready){pendStart=o||{};return}newGame(o)}

/* ---------- bots ---------- */
const mt=ms=>tcOn?Math.max(40,Math.min(ms,T[g.turn()]/30)):ms;
// with a creature restricting moves, tell the engine which moves it may choose from
function creSearch(){if(!g.cre||!g.creBlock())return"";const ms=g.moves({verbose:true}).filter(m=>!m.alt);return ms.length?" searchmoves "+ms.map(m=>m.c9?m.from+m.to:m.from+m.to+(m.promotion||"")).join(" "):""}
function engineMove(){
 if(over)return;busy=true;pend=g.fen();render();const l=LV[bot],k=pend;
 if(fb||!W||Math.random()<l[2]){setTimeout(()=>{if(g.fen()!=k||over)return;botPlay(styledRandom())},500);return}
 const t0=Date.now();
 ejob({kind:"bot",pri:3,fen:g.efen(),opts:{mpv:BST[bot].p!="bal"?4:1,elo:l[3]||0,c960:g.v9},go:(l[3]?"":"depth 24 ")+"movetime "+mt(l[4])+creSearch(),
  onDone:(bm,j)=>{if(g.fen()!=k||over)return;const mv=pickBot(bm,j);setTimeout(()=>{if(g.fen()!=k||over)return;botPlay(mv)},Math.max(60,380-(Date.now()-t0)))}})}
function botPlay(mv){busy=false;if(!mv){const ms=g.moves({verbose:true});mv=ms[0];if(!mv)return render()}if(paused){pendBot=mv;return render()}doMove(mv)}
function pickBot(bm,j){const ms=g.moves({verbose:true}).filter(m=>!m.alt),find=u=>u&&ms.find(m=>m.from==u.slice(0,2)&&m.to==u.slice(2,4)&&(m.promotion||"")==(u[4]||""));
 const mv=find(bm)||ms.slice().sort((a,b)=>(VAL[b.captured]||0)-(VAL[a.captured]||0))[0],st=BST[bot];if(st.p=="bal"||!mv||Math.random()<.15)return mv;
 const L=Object.values(j.lines||{}).filter(x=>x.pv&&x.pv[0]);if(L.length<2)return mv;const best=Math.max(...L.map(x=>x.cp)),mg=LV[bot][3]?70:30;
 let top=null,ts=-1e9;L.filter(x=>x.cp>=best-mg).forEach(x=>{const m=find(x.pv[0]);if(!m)return;const s=x.cp+persBonus(m,st);if(s>ts){ts=s;top=m}});return top||mv}
function kingAt(t,c){const B=t.board();for(let r=0;r<8;r++)for(let f=0;f<8;f++){const x=B[r][f];if(x&&x.type=="k"&&x.color==c)return FL[f]+(8-r)}return null}
function styledRandom(){const ms=g.moves({verbose:true}).filter(m=>!m.alt),st=BST[bot];if(!ms.length)return null;const w=ms.map(m=>Math.exp(Math.max(-60,Math.min(120,persBonus(m,st)))/35));let s=w.reduce((a,b)=>a+b,0)*Math.random();for(let i=0;i<ms.length;i++){s-=w[i];if(s<=0)return ms[i]}return ms[0]}
function persBonus(m,st){const pers=st.p,fv=st.fav;if(m.c9)return pers=="def"||pers=="pos"?35:0;const t=new Chess(g.fen()),r=t.move({from:m.from,to:m.to,promotion:m.promotion});if(!r)return 0;
 const op=oc(r.color),ks=kingAt(t,op),mk=kingAt(t,r.color),D=(a,b)=>Math.max(Math.abs(FL.indexOf(a[0])-FL.indexOf(b[0])),Math.abs(a[1]-b[1]));
 const chk=t.in_check(),cap=r.captured?VAL[r.captured]||0:0,ctr=["d4","e4","d5","e5","c4","c5","f4","f5","c3","f3","c6","f6","d3","e3","d6","e6"].includes(r.to),
  tk=ks?D(r.from,ks)-D(r.to,ks):0,tm=mk?D(r.from,mk)-D(r.to,mk):0,th=attacksFrom(t.fen(),r.to).filter(a=>a.type!="p").length,cs=/[kq]/.test(r.flags);
 const fb2=fv&&r.piece==fv?18+(pers=="agg"||pers=="tac"?th*8+Math.max(0,tk)*6:0):0,agg=(chk?45:0)+cap*8+tk*14+(r.piece=="p"&&ks&&Math.abs(FL.indexOf(r.to[0])-FL.indexOf(ks[0]))<=2?15:0)+th*10;
 if(pers=="agg")return fb2+agg;
 if(pers=="tac")return fb2+(chk?55:0)+cap*12+(th>=2?50:th*12);
 if(pers=="def")return fb2+tm*14+(r.captured&&cap>=(VAL[r.piece]||0)?25:0)-(chk?10:0)-(r.piece=="p"&&mk&&Math.abs(FL.indexOf(r.to[0])-FL.indexOf(mk[0]))<=1?25:0)+(cs?40:0);
 if(pers=="pos")return fb2+(st.agg?agg*.5:0)+(ctr?18:0)+(/[nb]/.test(r.piece)&&/[18]/.test(r.from[1])?20:0)+(cs?30:0)-(r.captured&&cap<3?5:0)-(chk&&!st.agg?15:0);return 0}

/* ---------- new game ---------- */
function newGame(o){o=o||{};
 PH="play";gameStarted=true;hv=null;gid=Date.now();curArch=gid;savedKey="";arcPend=null;["bot","rev","hint","var"].forEach(ecancel);
 RV=null;RVc=null;AN=null;goHide=false;endT="";paused=false;pendBot=null;hintA=null;peek=false;CPM=[];lowWarn={};
 bot=o.bot!=null?o.bot:+$("lv").value;pmq=[];psel=null;DRM.a=[];DRM.c={};
 let tcv=o.tc!=null?o.tc:$("tc").value;if(tcv=="c")tcv=Math.round(GS.tcm*60)+","+GS.tci;
 {const[b,i]=String(tcv).split(",");tcOn=+b>0;T.w=T.b=(+b)*1000;inc=+i||0;tlast=performance.now()}
 $("rb").textContent="Game Review";$("rb").style.backgroundImage="";$("app").classList.remove("rv");
 busy=false;over=false;msg="";last=null;sel=null;legal=[];evalCp=0;
 const c=o.me||$("cl").value;me=c=="r"?(Math.random()<.5?"w":"b"):c;bc=me;
 let fen=SFEN,v9=false,pre=[],lbl="",std=true;
 if(o.fen){fen=o.fen;v9=!!o.v9;std=false;lbl=o.lbl||"Custom position"}
 else if(o.moves){}
 else if(GS.sp=="fen"){const v=fenCheck(GS.fen);if(v.fen){fen=v.fen;std=false;lbl="Custom position"}}
 else if(GS.sp=="960"){const n=GS.n9>=0&&GS.n9<960?GS.n9:Math.random()*960|0;fen=c960Fen(n);v9=true;std=false;lbl="Chess960 #"+n}
 else if(GS.sp=="open"){bookInit();const e=BK.list[GS.op];if(e){pre=e.sans;lbl=e.name}}
 if(o.moves){pre=o.moves;lbl=o.lbl||lbl}
 const hc=o.fen||o.noHc?"none":GS.hc;
 if(hc!="none"){fen=handicapFen(fen,GS.hcs=="bot"?oc(me):me,hc);std=false;lbl=(lbl?lbl+" · ":"")+(GS.hcs=="bot"?"Bot":"You")+" without "+{p:"f-pawn",n:"a knight",r:"a rook",q:"the queen"}[hc]}
 g.reset(fen,{v9});pre.forEach(s=>g.move(s));const h0=g.history({verbose:true}),z=h0[h0.length-1];last=z?{from:z.from,to:z.to}:null;
 GM={start:fen,o,rated:false,hints:0,tb:0,trainer:o.trainer||null,imp:null,pers:BST[bot].p,lbl,crowns:null,v9,pre:pre.length,rdelta:null,tcText:tcLabel(tcv)};
 if(typeof creStart=="function")creStart(o);
 updOpening();sfx("start");trainerBanner();render();if(g.turn()!=me)engineMove()}
function tcLabel(v){const[b,i]=String(v).split(",");if(!+b)return"No timer";const m=+b/60;return(m>=1?(Number.isInteger(m)?m:m.toFixed(1))+" min":(+b)+" s")+(+i?" | "+i+" s":"")}
function updOpening(){if(GM.imp)return;if(g.v9||g.sfen!=new Chess().fen()){opName=GM.lbl||"";return}const o=openingOf(g.fens());opName=o?o.eco+" · "+o.name:""}

/* ---------- input ---------- */
function myTurn(){return!busy&&g.turn()==me}
function click(s){
 if(RV)return varClick(s);
 if(over||!ready||hv!=null||paused)return;
 if(typeof creClick=="function"&&creClick(s))return;
 if(!myTurn()){if(!GS.pre)return;if(psel&&s!=psel){addPre(psel,s);psel=null;return render()}const p=g.get(s);psel=p&&p.color==me?s:null;return render()}
 const m=legal.filter(x=>x.to==s);
 if(sel&&m.length)return tryMove(m);
 const p=g.get(s);if(p&&p.color==me&&sel!=s){sel=s;legal=g.moves({square:s,verbose:true})}else{sel=null;legal=[]}render()}
function tryMove(m,nan){if(m[0].promotion)return promoPick($("bd"),m[0].to,me,bc=="b",t=>{if(!t){sel=null;legal=[];return render()}noAnim=!!nan;doMove(m.find(x=>x.promotion==t))});noAnim=!!nan;doMove(m[0])}
function drop(f,t){
 if(RV)return varDrop(f,t);
 if(over||!ready||hv!=null||paused)return render();
 if(!myTurn()){if(GS.pre){addPre(f,t);psel=null}return render()}
 const m=g.moves({square:f,verbose:true}).filter(x=>x.to==t);if(!m.length){sel=null;legal=[];sfx("illegal");return render()}sel=f;tryMove(m,true)}
function canDrag(s){if(RV){const X=new Chess(RV.vr?RV.vr.fens[RV.vr.i]:RV.fens[RV.i]),p=X.get(s);return!!p&&p.color==X.turn()}
 const p=g.get(s);return!!p&&p.color==me&&!over&&ready&&hv==null&&!paused&&(myTurn()||GS.pre)}
function addPre(f,t){if(pmq.length>=5)return;pmq.push({from:f,to:t});sfx("premove")}
function runPre(){const p=pmq.shift();psel=null;if(!p||over||busy||g.turn()!=me){pmq=[];return render()}
 const m=g.moves({verbose:true}).find(x=>x.from==p.from&&x.to==p.to&&(!x.promotion||x.promotion=="q"));if(m)doMove(m);else{pmq=[];sfx("illegal");render()}}
attachBoard($("bd"),{click,drop,canDrag,draw:DRM,redraw:()=>render()});

/* ---------- making moves & ending games ---------- */
function doMove(mv){
 const r=g.move(mv.swap?{swap:1,from:mv.from,to:mv.to}:{from:mv.from,to:mv.to,promotion:mv.promotion});if(!r)return;
 last={from:r.from,to:r.c9?r.c9.kts:r.to};sel=null;legal=[];DRM.a=[];DRM.c={};hintA=null;
 if(tcOn)T[r.color]+=inc*1000;
 anim=hv==null&&!noAnim?mvAnim(r):null;noAnim=false;sfxMove(r,g);updOpening();
 if(g.game_over()){
  if(g.in_checkmate()){const w=oc(g.turn());endGame(w==me?"w":"l","Checkmate · "+(w==me?"You win!":oppName()+" wins"))}
  else endGame("d","Draw · "+(g.in_stalemate()?"stalemate":g.in_threefold_repetition()?"threefold repetition":g.insufficient_material()?"insufficient material":"50-move rule"))}
 else if(GM.trainer&&GM.trainer.goal=="draw"&&r.color==me&&Math.floor((g.history().length-GM.pre)/2)>=GM.trainer.n)endGame("d","You held the position for "+GM.trainer.n+" moves");
 render();if(over)return;
 if(g.turn()!=me)engineMove();
 else if(!(r.color!=me&&condCheck(r))&&pmq.length)setTimeout(runPre,40)}
function endGame(res,why){over=true;busy=false;ecancel("bot");ecancel("hint");pmq=[];psel=null;pendBot=null;paused=false;
 endT=res=="w"?"You Won!":res=="l"?"You Lost":"Draw!";msg=why;
 if(res=="w"&&!GM.trainer&&!GM.imp){GM.crowns=Math.max(0,3-GM.tb);const C=crowns();C[bot]=Math.max(C[bot]==null?-1:C[bot],GM.crowns);lsSet("crowns",C)}
 if(GM.trainer&&typeof trainerDone=="function")trainerDone(res);
 rateGame(res);
 if(typeof dailyHook=="function")dailyHook("game",{res,v9:g.v9,moves:Math.ceil(g.history().length/2),bot,color:me,trainer:!!GM.trainer,rated:GM.rated});
 sfxEnd(/^Checkmate/.test(why)?"mate":/stalemate/i.test(why)?"stalemate":"over",res)}
function rateGame(res){if(!GM.rated||GM.hints||GM.tb||GM.imp||g.history().length-GM.pre<4)return;const s=res=="w"?1:res=="d"?.5:0,K=(P.rg||0)<10?40:24,e=1/(1+Math.pow(10,(LV[bot][1]-P.rating)/400)),d=Math.round(K*(s-e));
 P.rating=Math.max(100,P.rating+d);P.rg=(P.rg||0)+1;GM.rdelta=d;psave()}
function flag(c){const o=oc(c);if(!canMate(g.board(),o))endGame("d","Draw · timeout vs insufficient material");
 else endGame(c==me?"l":"w",c==me?"You ran out of time · "+oppName()+" wins":oppName()+" ran out of time · You win!");render()}

/* ---------- conditional premoves ---------- */
const normSan=s=>String(s||"").replace(/[+#!?x=\s-]/g,"").replace(/0/g,"O").toLowerCase();
function condCheck(r){const i=CPM.findIndex(c=>normSan(c.a)==normSan(r.san)||normSan(c.a)==r.from+r.to);if(i<0)return false;
 const c=CPM.splice(i,1)[0],b=normSan(c.b),m=g.moves({verbose:true}).find(x=>!x.alt&&(normSan(x.san)==b||x.from+x.to+(x.promotion||"")==b||x.from+x.to==b));cpmDraw();
 if(!m){$("st").textContent="Conditional reply "+c.b+" isn't legal here, so it was skipped";return false}
 pmq=[];setTimeout(()=>{if(!over&&g.turn()==me&&!busy){$("st").textContent="Conditional premove: "+c.a+" → "+m.san;doMove(m)}},140);return true}
function cpmDraw(){const el=$("cpml");if(!el)return;$("cpm").hidden=!GS.pre||over||RV!=null;
 el.innerHTML=(CPM.length?CPM.map((c,i)=>'<div class="cpr">If '+esc(oppName())+' plays <b>'+esc(c.a)+'</b> → reply <b>'+esc(c.b)+'</b><button data-cx="'+i+'" title="Remove">✕</button></div>').join(""):'<small class="mu">Queue an automatic answer to a move you expect. Use SAN (e5, Nxf7+, O-O) or squares (e7e5).</small>')+
 '<div class="cpf"><input id="cpa" placeholder="If bot plays…" maxlength="8"><input id="cpb" placeholder="…reply with" maxlength="8"><button id="cpadd">Add</button></div>'}
$("cpm").addEventListener("click",e=>{const x=e.target.closest("[data-cx]");if(x){CPM.splice(+x.dataset.cx,1);return cpmDraw()}
 if(e.target.id=="cpadd"){const a=$("cpa").value.trim(),b=$("cpb").value.trim();if(!a||!b)return;if(CPM.length>=8)return;CPM.push({a,b});cpmDraw()}});
$("cpm").addEventListener("keydown",e=>{if(e.key=="Enter"&&e.target.tagName=="INPUT"&&e.target.closest("#cpm")&&$("cpadd"))$("cpadd").click()});

/* ---------- hints & pause ---------- */
function hint(){if(!GS.hints||over||!myTurn()||RV||hv!=null||!ready)return;if(fb||!W){$("st").textContent="Hints need the engine";return}
 $("st").textContent="Looking for a hint…";const k=g.fen();
 ejob({kind:"hint",pri:1,fen:g.efen(),opts:{mpv:1,c960:g.v9},go:"depth 14 movetime 1200",onDone:bm=>{if(g.fen()!=k||!bm||over)return;GM.hints++;const m=g.moves({verbose:true}).find(x=>x.from==bm.slice(0,2)&&x.to==bm.slice(2,4)&&!x.alt);hintA={u:bm.slice(0,4),san:m?m.san:bm};render()}})}
function togglePause(){if(!tcOn||over||RV)return;paused=!paused;tlast=performance.now();if(!paused&&pendBot){const m=pendBot;pendBot=null;render();return doMove(m)}render()}

/* ---------- rendering ---------- */
const capMemo={};
function capHTML(X,c,sf0){const o=oc(c),cnt=B=>{const s={w:{p:0,n:0,b:0,r:0,q:0},b:{p:0,n:0,b:0,r:0,q:0}};B.flat().forEach(x=>{if(x&&x.type!="k")s[x.color][x.type]++});return s};
 const sf=sf0||(RV?RV.fens[0]:g.sfen);if(!capMemo[sf])capMemo[sf]=cnt(new Chess(sf).board());const S=capMemo[sf],C=cnt(X.board());
 let extra=0;["q","r","b","n"].forEach(t=>extra+=Math.max(0,C[o][t]-S[o][t]));let h="";
 "pnbrq".split("").forEach(t=>{let n=t=="p"?Math.max(0,S[o].p-C[o].p-extra):Math.max(0,S[o][t]-C[o][t]);if(!n)return;h+='<span class="cg">';for(let i=0;i<n;i++)h+=pcs(o,t,"sm");h+="</span>"});
 const m=k=>{let s=0;X.board().flat().forEach(p=>{if(p&&p.color==k)s+=VAL[p.type]||0});return s},d=m(c)-m(o);
 return h+(d>0?'<span class="adv">+'+d+"</span>":"")}
/* Piece counter: how many pieces each side has left, in total and per type (kings included). */
const PCN={p:"Pawns",n:"Knights",b:"Bishops",r:"Rooks",q:"Queens",k:"King"};
function pieceCount(X){const n={w:{p:0,n:0,b:0,r:0,q:0,k:0},b:{p:0,n:0,b:0,r:0,q:0,k:0}};X.board().flat().forEach(x=>{if(x)n[x.color][x.type]++});return n}
function pieceCountHTML(X,first){const n=pieceCount(X),order=first=="b"?["b","w"]:["w","b"];
 return'<div class="pcnt">'+order.map(c=>{const s=n[c],tot=Object.values(s).reduce((a,b)=>a+b,0);
  return'<div class="pcr"><div class="pch"><i class="sw" style="background:'+(c=="w"?"#fff":"#403d39")+'"></i><b>'+(c=="w"?"White":"Black")+'</b><span class="pct">'+tot+" piece"+(tot==1?"":"s")+'</span></div><div class="pcl">'+
   "pnbrqk".split("").map(t=>'<span class="pci'+(s[t]?"":" z")+'" title="'+s[t]+" "+(s[t]==1&&t!="k"?PCN[t].slice(0,-1):PCN[t])+'">'+pcs(c,t,"pcg")+"<b>"+s[t]+"</b></span>").join("")+"</div></div>"}).join("")+"</div>"}
function fill(p,c,X){const th=busy&&c!=me&&!over&&!GM.imp;
 $(p+"av").innerHTML=avOf(c);const rt=ratingOf(c);
 $(p+"nm").innerHTML="<b>"+esc(nameOf(c))+"</b>"+(rt!==""?'<span class="rt">('+rt+")</span>":"")+flagHTML(flagOf(c))+(th?'<span class="thk"><i></i><i></i><i></i></span>':"");
 $(p+"cp").innerHTML=capHTML(X,c)}
function bar(){if(!RV)return;const ev=RV.vr&&RV.vr.ev!=null?RV.vr.ev:evalCp;const w=100/(1+Math.exp(-ev/400));$("evw").style.height=w+"%";
 $("ev").style.flexDirection=bc=="w"?"column-reverse":"column";
 const t=$("evt"),a=Math.abs(ev),up=ev>=0,bt=(bc=="w")==up;t.textContent=a>=9000?"M"+Math.round(1e4-a):(a/100).toFixed(1);t.style.top=bt?"auto":"4px";t.style.bottom=bt?"4px":"auto";t.style.color=up?"#403d39":"#fff";
 $("ev2").textContent="Evaluation: "+fmtEv(ev)}
function arrowList(){const L=DRM.a.slice();if(hintA)L.push({u:hintA.u,c:"#3d8bfd",o:.85});
 if(RV){if(RV.vr){if(RV.vr.best)L.push({u:RV.vr.best,c:"#81b64c",o:.7})}else{const o=RV.out[RV.i-1];if(o&&o.best&&!["Best","Great","Brilliant","Book"].includes(o.cls)){L.push({u:o.best,c:"#81b64c",o:.8})}}}
 return L}
function gameOverHTML(){const rd=GM.rdelta;return'<div id="go"><div>'+(GM.crowns!=null?crownRow(GM.crowns,"big")+'<p class="crt">'+(GM.tb?GM.tb+" takeback"+(GM.tb>1?"s":"")+" used · "+GM.crowns+"/3 crowns":"No takebacks — all 3 crowns!")+"</p>":"")+"<h2>"+endT+"</h2><p>"+esc(msg)+"</p>"+(rd!=null?'<p class="rd">Rating <b>'+P.rating+'</b> <span class="'+(rd>=0?"zok":"zbad")+'">'+(rd>=0?"+":"")+rd+"</span></p>":"")+(GM.trainer&&GM.trainer.res?'<p class="trr">'+GM.trainer.res+"</p>":"")+
 '<button class="btn" data-a="rm">'+(GM.trainer?"Try again":"Rematch")+'</button><button class="btn btn2" data-a="rv">Game Review</button><button class="lnk" data-a="x">View board</button></div></div>'}
function render(){
 if(over&&ready&&!RV&&!AN&&gid)arcSave();
 const VR=RV&&RV.vr,fl=bc=="b";let X,LM=last;
 if(VR){X=new Chess(VR.fens[VR.i]);const v=VR.mv[VR.i-1];if(v)LM={from:v.from,to:v.to}}
 else if(RV)X=new Chess(RV.fens[RV.i]);
 else if(hv!=null){const F=g.fens();X=new Chess(F[hv]);const hh=g.history({verbose:true})[hv-1];LM=hh?{from:hh.from,to:hh.c9?hh.c9.kts:hh.to}:null}
 else X=g;
 let badge=null;if(RV&&!VR&&RV.i>0){const o=RV.out[RV.i-1];badge={sq:o.to2||o.to,bg:CC[o.cls][0],t:CC[o.cls][1]}}
 const hide=GS.blind&&!RV&&!over&&!peek&&!GM.imp;
 let h=boardHTML({B:X.board(),flip:fl,lm:LM,sel:sel||psel,dots:(GS.dots||RV)&&sel?legal:[],pm:pmq.flatMap(p=>[p.from,p.to]),hl:DRM.c,ck:ckSq(X),badge,hide})+arrowSVG(arrowList(),fl);
 if(paused&&!over)h+='<div id="go"><div><h2>⏸ Paused</h2><p>Both clocks are stopped.</p><button class="btn" data-a="resume">Resume</button></div></div>';
 else if(over&&!RV&&!goHide&&ready&&hv==null)h+=gameOverHTML();
 $("bd").innerHTML=h;$("bd").classList.toggle("blind",hide);if(typeof creRender=="function")creRender();
 fill("t",oc(bc),X);fill("b",bc,X);$("pcnt").innerHTML=pieceCountHTML(X,oc(bc));bar();clk();doAnim();
 const H=g.history({verbose:true}),mvb=$("mv");
 if(RV)mvb.innerHTML=mlist(RV.out,RV.fens[0],RV.vr?RV.vr.base:RV.i,"data-p",o=>'<u class="dt2" style="--c:'+CC[o.cls][0]+'">'+CC[o.cls][1]+"</u>")+'<div class="mvpad"></div>';
 else mvb.innerHTML=H.length?mlist(H,g.sfen,hv==null?H.length:hv,"data-h"):'<div class="mvempty">'+(over?"No moves were played.":"Moves will appear here.")+"</div>";
 scrollCur(mvb);
 $("rb").hidden=!(over&&!RV&&H.length>0);$("ev").hidden=!RV;$("app").classList.toggle("ph-setup",PH=="setup");$("ng2").hidden=!(over&&!RV&&PH=="play");
 $("opn").innerHTML=opName?"📖 "+esc(opName):"";
 $("st").textContent=!ready?"Loading engine…":RV?msg+" · Review":over?msg:paused?"Paused":busy?oppName()+" is thinking…":g.turn()==me?"Your move"+(g.in_check()?" · Check!":"")+(hintA?" · Hint: "+hintA.san:""):"";
 if(!RV&&hv!=null)$("st").textContent="Viewing move "+hv+" of "+H.length+" · the game goes on";
 const live=!over&&!RV;$("hint").hidden=!GS.hints||!live;$("un").hidden=!GS.tb||RV;$("ps").hidden=!tcOn||!live;$("ps").textContent=paused?"▶ Resume":"⏸ Pause";$("pk").hidden=!GS.blind||!live;
 $("ghd").textContent=GM.trainer?"Endgame Trainer":GM.imp?"Imported game":"Play Bots";
 cpmDraw()}
$("nw").onclick=()=>{if(!ready)return startGame();if(inProgress())return askGame(true);newGame()};
$("ng2").onclick=()=>goSetup();
/* back to the bot-setup screen: idle board, setup panel only */
function goSetup(){["bot","rev","hint","var"].forEach(ecancel);busy=false;AN=null;RV=null;RVc=null;$("app").classList.remove("rv");
 PH="setup";gameStarted=false;gid=null;curArch=null;over=true;goHide=true;paused=false;pendBot=null;tcOn=false;hv=null;sel=null;legal=[];pmq=[];psel=null;CPM=[];hintA=null;last=null;msg="";endT="";
 GM={start:SFEN,o:{},rated:false,hints:0,tb:0,trainer:null,imp:null,pers:"bal",lbl:"",pre:0,rdelta:null,crowns:null};g.reset();bc=$("cl").value=="b"?"b":"w";me=bc;opName="";trainerBanner();buildSetup();render()}function inProgress(){return gameStarted&&!over&&!RV&&!GM.imp&&g.history({verbose:true}).slice(GM.pre).some(m=>m.color==me)}
function askGame(fromButton){if($("askg"))return;const o=document.createElement("div");o.id="askg";o.className="zpop";const n=Math.ceil(g.history().length/2);
 o.innerHTML='<div class="zpc"><div class="agb">'+avHTML(LV[bot][5],"","bav big")+'</div><h2>Game in progress</h2><p>You have an unfinished game against <b>'+esc(oppName())+'</b> (move '+n+'). Keep playing it, or start a new game? A new game resets the board.</p><button class="btn" data-ag="keep">▶ Keep playing</button><button class="btn btn2" data-ag="new">'+(fromButton?"✚ New game vs "+esc(LV[+$("lv").value][0]):"✚ New game — choose a bot")+"</button></div>";
 const close=()=>{o.classList.add("out");setTimeout(()=>o.remove(),260)};
 o.onclick=e=>{const b=e.target.closest("[data-ag]");if(!b)return;close();if(b.dataset.ag=="new"){if(fromButton)newGame();else goSetup()}};document.body.appendChild(o)}
const flipB=()=>{bc=oc(bc);render()};
$("fp").onclick=flipB;$("hint").onclick=hint;$("ps").onclick=togglePause;
$("pk").onpointerdown=()=>{peek=true;render()};$("pk").onpointerup=$("pk").onpointerleave=()=>{if(peek){peek=false;render()}};
$("rs").onclick=()=>{if(over||!ready||RV)return;if(!confirm("Resign this game?"))return;endGame("l","You resigned · "+oppName()+" wins");render()};
$("un").onclick=()=>{
 if(!ready||RV||(busy&&fb))return;if(!GS.tb){$("st").textContent="Takebacks are turned off in game setup";return}if(tcOn){$("st").textContent="Takeback is off in timed games";return}
 if(g.history().length<=GM.pre)return;hv=null;pmq=[];psel=null;ecancel("bot");busy=false;over=false;msg="";endT="";goHide=false;GM.tb++;
 g.undo();if(g.turn()!=me&&g.history().length>GM.pre)g.undo();
 const h=g.history({verbose:true}),l=h[h.length-1];last=l?{from:l.from,to:l.c9?l.c9.kts:l.to}:null;sel=null;legal=[];updOpening();render();if(g.turn()!=me)engineMove()};

/* ---------- clocks: start immediately, keep running on every page ---------- */
function fmt(ms){ms=Math.max(0,ms);return ms<10000?(ms/1000).toFixed(1):Math.floor(Math.ceil(ms/1000)/60)+":"+String(Math.ceil(ms/1000)%60).padStart(2,"0")}
function clk(){const o=oc(bc);[["t",o],["b",bc]].forEach(([p,c])=>{const e=$(p+"clk");e.hidden=!tcOn;if(tcOn){e.textContent=fmt(T[c]);e.className="clk"+(!over&&!paused&&!RV&&g.turn()==c?" on":"")+(T[c]<10000?" low":"")}})}
setInterval(()=>{const n=performance.now(),d=n-tlast;tlast=n;if(!tcOn||over||RV||!ready||paused||!g)return;const c=g.turn();T[c]-=d;
 if(T[c]<=0){T[c]=0;flag(c)}else{if(c==me&&T[c]<10000&&!lowWarn[c]){lowWarn[c]=1;sfx("low")}if(vw=="bots")clk()}},100);

/* ---------- history browsing during a game ---------- */
function hvSet(c){const n=g.history().length;sel=null;legal=[];psel=null;const prev=hv==null?n:hv;c=Math.max(0,Math.min(n,c));hv=c>=n?null:c;const cur=hv==null?n:hv;
 if(cur==prev+1){const mm=g.history({verbose:true})[cur-1];if(mm)anim=mvAnim(mm)}render()}
function hgo(k){const n=g.history().length,c=hv==null?n:hv;hvSet(k=="s"?0:k=="-"?c-1:k=="+"?c+1:n)}
$("hn").onclick=e=>{const b=e.target.closest("[data-h]");if(b&&!RV)hgo(b.dataset.h)};
$("mv").onclick=e=>{const b=e.target.closest("[data-p]");if(b&&RV)return showPly(+b.dataset.p);const h=e.target.closest("[data-h]");if(h&&!RV)hvSet(+h.dataset.h)};
$("bd").addEventListener("click",e=>{const a=e.target.closest("[data-a]");if(!a)return;const k=a.dataset.a;
 if(k=="rm")return newGame(GM.o);if(k=="resume")return togglePause();if(k=="rv"){goHide=true;render();return review()}goHide=true;render()});

/* ---------- keyboard shortcuts ---------- */
function revStep(d){if(RV.vr){const V=RV.vr;if(d<0&&V.i==0){return exitVar()}V.i=Math.max(0,Math.min(V.mv.length,V.i+d));sel=null;legal=[];if(d>0&&V.mv[V.i-1])anim=mvAnim(V.mv[V.i-1]);varEval();return showPly(RV.i,true)}showPly(Math.max(0,Math.min(RV.fens.length-1,RV.i+d)))}
addEventListener("keydown",e=>{const tg=(document.activeElement||{}).tagName||"";if(/INPUT|SELECT|TEXTAREA/.test(tg)||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key;
 if(k=="?"){if(typeof keysHelp=="function")keysHelp();return}
 if(vw!="bots")return;
 if(RV){if(k=="ArrowLeft"||k=="ArrowRight"){revStep(k=="ArrowRight"?1:-1);e.preventDefault()}else if(k=="ArrowUp"||k=="Home"){exitVar(true);showPly(0);e.preventDefault()}else if(k=="ArrowDown"||k=="End"){exitVar(true);showPly(RV.fens.length-1);e.preventDefault()}else if(k=="f"||k=="F"){bc=oc(bc);showPly(RV.i,true)}else if(k=="Escape")exitVar();return}
 if(k=="ArrowLeft"||k=="ArrowRight"){hgo(k=="ArrowLeft"?"-":"+");e.preventDefault()}else if(k=="ArrowUp"||k=="Home"){hgo("s");e.preventDefault()}else if(k=="ArrowDown"||k=="End"){hgo("e");e.preventDefault()}
 else if(k=="f"||k=="F")flipB();else if(k=="h"||k=="H")hint();else if(k=="z"||k=="Z"||k=="Backspace"){if(!over)$("un").click()}else if(k=="p"||k=="P")togglePause();
 else if(k=="n"||k=="N"){if(over)newGame()}else if(k=="r"||k=="R"){if(over&&!RV)review()}else if((k=="b"||k=="B")&&GS.blind&&!peek){peek=true;render()}
 else if(k=="Escape"){sel=null;legal=[];pmq=[];psel=null;if(GM.cre){GM.swapMode=false;GM.swapSel=null}DRM.a=[];DRM.c={};render()}});
addEventListener("keyup",e=>{if((e.key=="b"||e.key=="B")&&peek){peek=false;render()}});

/* ===================== GAME SETUP PANEL ===================== */
function setupHTML(){bookInit();const C0=crowns(),bi=+$("lv").value,st=BST[bi],l=LV[bi],x=LVX[bi],ch=(k,v,t,on)=>'<button data-g="'+k+'" data-v="'+v+'" class="'+(on?"on":"")+'">'+t+"</button>",tg=(k,t)=>'<label class="tgl"><input type="checkbox" data-gk="'+k+'"'+(GS[k]?" checked":"")+"><span></span>"+t+"</label>";
 let h='<label>Opponent</label><div class="bots" id="bots">'+LV.map((b,i)=>'<button data-b="'+i+'"'+(i==+$("lv").value?' class="on"':"")+'><span>'+b[5]+"</span><i class=\"bst\" title=\""+BST[i].t+"\">"+BST[i].ic+"</i>"+(C0[i]!=null?crownRow(C0[i],"sm"):"")+"<b>"+b[0]+"</b><small>"+b[1]+"</small></button>").join("")+"</div>";
 h+='<div class="bdesc"><div class="bdh"><span class="bdi">'+l[5]+'</span><div><b>'+l[0]+" "+flagHTML(x[0])+'</b><small>'+x[1]+" · "+(l[0]=="Stockfish"?"~"+l[1]:l[1])+' rating</small></div></div><p>“'+esc(l[6])+'”</p><div class="pstyle"><span>'+st.ic+'</span><div><b>Playstyle: '+st.t+'</b><small>'+st.d+'</small></div></div><p class="mu">'+x[2]+'</p>'+(C0[bi]!=null?'<p class="bcrd">'+crownRow(C0[bi],"sm")+" Best result: "+C0[bi]+"/3 crowns</p>":'<p class="bcrd mu">Not beaten yet — win without takebacks for 3 crowns.</p>')+'<div class="lvbar"><i style="width:'+Math.round((+$("lv").value+1)*10)+'%"></i></div></div>';

 h+='<label>Play as</label><div class="seg" id="seg">'+[["w","White","#fff"],["b","Black","#403d39"],["r","Random","linear-gradient(90deg,#fff 50%,#403d39 50%)"]].map(([c,t,bg])=>'<button data-c="'+c+'" class="'+($("cl").value==c?"on":"")+'"><i class="sw" style="background:'+bg+'"></i>'+t+"</button>").join("")+"</div>";
 h+='<label for="tc">Time control</label><select id="tc">'+[["0","No timer"],["60,0","1 min · Bullet"],["120,1","2 | 1 · Bullet"],["180,0","3 min · Blitz"],["180,2","3 | 2 · Blitz"],["300,0","5 min · Blitz"],["300,3","5 | 3 · Blitz"],["600,0","10 min · Rapid"],["600,5","10 | 5 · Rapid"],["900,10","15 | 10 · Rapid"],["1800,0","30 min · Classical"],["c","Custom…"]].map(([v,t])=>'<option value="'+v+'"'+(TCV==v?" selected":"")+">"+t+"</option>").join("")+"</select>";
 if(TCV=="c")h+='<div class="pzr cus"><div><label>Minutes</label><input type="number" min="0.25" max="180" step="0.25" data-gn="tcm" value="'+GS.tcm+'"></div><div><label>Increment (s)</label><input type="number" min="0" max="60" step="1" data-gn="tci" value="'+GS.tci+'"></div></div>';
 h+=creSetupHTML();
 h+='<details class="more"'+(SETOPEN?" open":"")+'><summary>More options</summary>';
 h+='<label>Starting position</label><div class="chips c0">'+ch("sp","std","Standard",GS.sp=="std")+ch("sp","open","Opening",GS.sp=="open")+ch("sp","fen","Custom FEN",GS.sp=="fen")+ch("sp","960","Chess960",GS.sp=="960")+"</div>";
 if(GS.sp=="open"){h+='<select data-gs="op">'+BK.list.map((e,i)=>'<option value="'+i+'"'+(GS.op==i?" selected":"")+">"+e.eco+" "+esc(e.name)+"</option>").join("")+'</select><small class="hlp">Starts after '+esc((BK.list[GS.op]||BK.list[0]).sans.join(" "))+"</small>"}
 if(GS.sp=="fen"){const v=fenCheck(GS.fen);h+='<input class="inp" data-gt="fen" placeholder="Paste a FEN, e.g. 8/8/4k3/…" value="'+esc(GS.fen)+'"><small class="hlp '+(v.fen?"zok":"zbad")+'" id="fenmsg">'+(GS.fen?v.fen?"✓ Valid position":esc(v):"Tip: build one in the Analysis → Board editor")+"</small>"}
 if(GS.sp=="960")h+='<div class="pzr"><div style="flex:1"><label>Position number (0–959)</label><input type="number" min="0" max="959" data-gn="n9" value="'+(GS.n9>=0?GS.n9:"")+'" placeholder="Random"></div></div><small class="hlp">Pieces on the back rank are shuffled. Castle by moving your king onto the rook (or to the g/c-file).</small>';
 h+='<label>Handicap</label><div class="pzr"><select data-gs="hc" style="flex:1.3">'+[["none","No handicap"],["p","Remove the f-pawn"],["n","Remove a knight"],["r","Remove a rook"],["q","Remove the queen"]].map(([v,t])=>'<option value="'+v+'"'+(GS.hc==v?" selected":"")+">"+t+"</option>").join("")+'</select><select data-gs="hcs" style="flex:1">'+[["bot","from the bot"],["me","from me"]].map(([v,t])=>'<option value="'+v+'"'+(GS.hcs==v?" selected":"")+">"+t+"</option>").join("")+"</select></div>";
 h+='<label>Assistance</label><div class="tgls">'+tg("hints","Hint button")+tg("dots","Legal-move dots")+tg("tb","Takebacks")+tg("pre","Premoves")+tg("blind","Blindfold mode")+"</div><small class=\"hlp\">Bot games are practice: they never change your rating — only online games do. Blindfold hides the pieces — hold B or the Peek button to look.</small>";
 h+="</details>";
 return h+'<button class="btn" id="nw2">New Game</button>'}
let TCV="0",SETOPEN=false;
function buildSetup(){$("setup").innerHTML=setupHTML();const t=$("tc");if(t)t.onchange=()=>{TCV=t.value;buildSetup()}}
$("setup").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
 if(b.id=="nw2")return $("nw").click();
 if(b.dataset.b!=null){$("lv").value=b.dataset.b;buildSetup();return}
 if(b.dataset.c){$("cl").value=b.dataset.c;return buildSetup()}
 if(b.dataset.g){GS[b.dataset.g]=b.dataset.v;gsave();return buildSetup()}});
$("setup").addEventListener("toggle",e=>{if(e.target.classList&&e.target.classList.contains("more"))SETOPEN=e.target.open},true);
$("setup").addEventListener("change",e=>{const t=e.target;if(t.dataset.gk){GS[t.dataset.gk]=t.checked?1:0;gsave();render();return}if(t.dataset.gs){GS[t.dataset.gs]=t.dataset.gs=="op"?+t.value:t.value;gsave();buildSetup()}
 if(t.dataset.gn){const v=t.value===""?-1:+t.value;GS[t.dataset.gn]=t.dataset.gn=="n9"?(v>=0?Math.min(959,Math.floor(v)):-1):Math.max(0,v);gsave()}});
$("setup").addEventListener("input",e=>{const t=e.target;if(t.dataset.gt){GS[t.dataset.gt]=t.value;gsave();const v=fenCheck(t.value),m=$("fenmsg");if(m){m.className="hlp "+(v.fen?"zok":"zbad");m.textContent=t.value?v.fen?"✓ Valid position":v:""}}});
LV.forEach((l,i)=>$("lv").add(new Option(l[0]+" ("+l[1]+")",i,i==4,i==4)));

/* ===================== GAME REVIEW ===================== */
const EP=c=>1/(1+Math.exp(-.00368208*Math.max(-1500,Math.min(1500,c)))),sv=(t,v)=>t=="cp"?+v:(v>0?1e4-v:-1e4-v);
const pcs=(c,t,k)=>'<svg class="'+k+" "+c+'" viewBox="0 0 45 45"><use href="#'+CF.ps+'-'+t+'"/></svg>';
const CC={Brilliant:["#26c2a3","!!"],Great:["#5c8bb0","!"],Best:["#81b64c","★"],Excellent:["#96bc4b","✓"],Good:["#95af8a","○"],Book:["#a88865","📖"],Inaccuracy:["#f7c631","?!"],Mistake:["#e58f2a","?"],Miss:["#ff7769","×"],Blunder:["#ca3431","??"]};
const TX={Brilliant:"a brilliant move",Great:"a great move",Best:"the best move",Excellent:"an excellent move",Good:"a good move",Book:"a book move",Inaccuracy:"an inaccuracy",Mistake:"a mistake",Miss:"a miss",Blunder:"a blunder"};
const RDEP={fast:[12,500,"Fast"],std:[16,1500,"Standard"],deep:[20,4000,"Deep"],max:[24,9000,"Maximum"]};
function review(){
 if(AN){ecancel("rev");AN=null;$("rb").textContent="Game Review";$("rb").style.backgroundImage="";return render()}
 if(!over||RV)return;
 if(RVc){RV=RVc;$("app").classList.add("rv");return showPly(RV.out.length)}
 if(fb||!W||!engUp){revQ=true;$("st").textContent="Starting the engine for the review…";if(fb||!W)engTry(0);return}
 const d=RDEP[CF.rd]||RDEP.std;AN={i:0,fens:g.fens(),efens:g.efens(),res:[],d,t0:Date.now()};$("rb").textContent="Cancel analysis";nextAn()}
function nextAn(){const A=AN;if(!A)return;
 while(A.i<A.fens.length){const c=new Chess(A.fens[A.i]);if(c.game_over()){A.res[A.i]={cp:c.in_checkmate()?-1e4:0};A.i++}else break}
 const pc=Math.round(100*A.i/A.fens.length);$("st").textContent="Analyzing at depth "+A.d[0]+"… "+pc+"%";$("rb").style.backgroundImage="linear-gradient(90deg,#5d9948 "+pc+"%,#81b64c "+pc+"%)";
 if(A.i>=A.fens.length)return finishAn();
 ejob({kind:"rev",pri:2,sticky:true,fen:A.efens[A.i],opts:{mpv:2,c960:g.v9},go:"depth "+A.d[0]+" movetime "+A.d[1],onDone:(bm,j)=>{if(AN!==A)return;const c=j.lines;A.res[A.i]={cp:c[1]?c[1].cp:0,best:bm,cp2:c[2]?c[2].cp:null,pv:c[1]&&c[1].pv,dp:c[1]?c[1].d:0};A.i++;nextAn()}})}
function sac(fen,m){
 const t=new Chess(fen),r=t.move({from:m.from,to:m.to,promotion:m.promotion});if(!r)return false;
 const v=VAL[r.piece]||0;if(v<3)return false;
 const at=t.moves({verbose:true}).filter(x=>x.to==r.to&&x.captured);if(!at.length)return false;
 at.sort((a,b)=>(VAL[a.piece]||99)-(VAL[b.piece]||99));const a=at[0];
 t.move({from:a.from,to:a.to,promotion:a.promotion});
 const def=t.moves({verbose:true}).some(x=>x.to==r.to&&x.captured);
 return v-(def?(VAL[a.piece]||99):0)-(r.captured?VAL[r.captured]:0)>=2}
function phaseOf(fen,ply,oEnd){let t=0;new Chess(fen).board().flat().forEach(p=>{if(p&&p.type!="p"&&p.type!="k")t+=VAL[p.type]});return t<=26?"e":ply<oEnd&&t>=44?"o":"m"}
const PHN={o:"Opening",m:"Middlegame",e:"Endgame"};
function finishAn(){
 const A=AN;AN=null;const mv=g.history({verbose:true}),fens=A.fens,out=[],cl=c=>Math.max(-1000,Math.min(1000,c)),stm=i=>fens[i].split(" ")[1];let prev=0;
 const op=g.v9?null:openingOf(fens),oEnd=Math.min(30,Math.max(16,op?op.ply+2:16));
 mv.forEach((m,i)=>{
  const R=A.res[i],N=A.res[i+1]||{cp:0},b=R.cp,a=-N.cp,e0=EP(b),e1=EP(a),uci=m.from+m.to+(m.promotion||"");
  let loss=uci==R.best?0:Math.max(0,e0-e1);if(loss<.001)loss=0;
  let c=uci==R.best?"Best":loss<=.02?"Excellent":loss<=.05?"Good":loss<=.1?"Inaccuracy":loss<=.2?"Mistake":"Blunder";
  if(loss<=.02&&uci==R.best&&R.cp2!=null&&e0-EP(R.cp2)>=.1&&e0<=.85)c="Great";
  if(loss<=.02&&e0<=.9&&e1>=.4&&!m.c9&&sac(fens[i],m))c="Brilliant";
  if(e0>=.9&&e1>=.9&&loss>.05&&loss<=.2)c="Good";
  if(prev>=.1&&e0>=.7&&e1<=.6&&(c=="Inaccuracy"||c=="Mistake"))c="Miss";
  if(op&&i<op.ply&&bookNode(fens[i+1])&&loss<=.05&&c!="Brilliant"&&c!="Great")c="Book";
  prev=loss;
  out.push({color:m.color,san:m.san,from:m.from,to:m.to,to2:m.c9?m.c9.kts:m.to,c9:!!m.c9,cls:c,best:R.best,e0,e1,loss,pv:R.pv,cp:R.cp,gap:R.cp2!=null?e0-EP(R.cp2):0,cpl:uci==R.best?0:Math.min(300,Math.max(0,cl(b)-cl(a))),acc:Math.max(0,Math.min(100,103.1668*Math.exp(-4.354*loss)-3.1669)),ph:phaseOf(fens[i],i,oEnd)})});
 const S={w:{n:{},a:[],c:[],ph:{o:[],m:[],e:[]}},b:{n:{},a:[],c:[],ph:{o:[],m:[],e:[]}}},av=x=>x.length?x.reduce((p,q)=>p+q,0)/x.length:0;
 Object.keys(CC).forEach(k=>{S.w.n[k]=0;S.b.n[k]=0});
 out.forEach(o=>{const s=S[o.color];s.n[o.cls]++;s.a.push(o.acc);s.c.push(o.cpl);s.ph[o.ph].push(o.acc)});
 ["w","b"].forEach(c=>{const s=S[c];s.acc=av(s.a).toFixed(1);s.pa={};["o","m","e"].forEach(p=>s.pa[p]=s.ph[p].length?av(s.ph[p]).toFixed(0):null);{const n=s.c.length,w=Math.min(1,n/40),e=2600*Math.exp(-.016*av(s.c));s.elo=Math.round(Math.max(250,Math.min(2900,800*(1-w)+e*w))/50)*50}});
 const evW=A.res.map((r,i)=>stm(i)=="w"?r.cp:-r.cp),wp=evW.map(EP),crit=[];
 for(let i=1;i<wp.length;i++){const s=Math.abs(wp[i]-wp[i-1]);if(s>=.12)crit.push({i,s,a:wp[i-1],b:wp[i]})}
 crit.sort((x,y)=>y.s-x.s);const CR=crit.slice(0,4).sort((x,y)=>x.i-y.i);CR.forEach(c=>{out[c.i-1].crit=1});
 RV={fens,res:A.res,out,S,i:mv.length,evW,op,crit:CR,dep:A.d,vr:null};archAcc();
 if(typeof dailyHook=="function")dailyHook("review",{acc:+S[me].acc,blunders:S[me].n.Blunder});
 $("app").classList.add("rv");$("rb").textContent="Game Review";$("rb").style.backgroundImage="";
 $("sum").innerHTML=sumHTML();showPly(mv.length)}
function plyLabel(i){const f=RV.fens[i-1].split(" "),n=+f[5]||1;return n+(f[1]=="w"?". ":"… ")+RV.out[i-1].san}
function sumHTML(){const R=RV,o=oc(me),x=R.S[me],y=R.S[o],ck=(k,v,s)=>'<div class="ac"><small>'+k+"</small><b>"+v+"</b>"+(s?"<i>"+s+"</i>":"")+"</div>",nm=GM.imp?nameOf(me):"You",nmp=GM.imp?nm:"Your",on=GM.imp?nameOf(o):oppName();
 let h=(R.op?'<div class="opr">📖 <b>'+R.op.eco+"</b> "+esc(R.op.name)+'<small>Book until move '+Math.ceil(R.op.ply/2)+"</small></div>":GM.lbl?'<div class="opr">♟ '+esc(GM.lbl)+"</div>":"");
 h+='<div class="acs">'+ck(nmp+" accuracy",x.acc+"%")+ck(on+" accuracy",y.acc+"%")+ck(nmp+" est. performance",x.elo,"estimate")+ck(on+" est. performance",y.elo,"estimate")+"</div>";
 h+='<table class="pht"><tr><th></th><th>'+esc(nm)+"</th><th>"+esc(on)+"</th></tr>"+["o","m","e"].map(p=>{const a=x.pa[p],b=y.pa[p];return"<tr><td>"+PHN[p]+"</td><td>"+(a!=null?a+"%":"–")+"</td><td>"+(b!=null?b+"%":"–")+"</td></tr>"}).join("")+"</table>";
 h+='<div class="ct"><span></span><i>'+esc(nm.slice(0,8))+"</i><i>"+esc(on.slice(0,8))+"</i>";Object.keys(CC).forEach(k=>h+='<span class="cl" style="--c:'+CC[k][0]+'"><u>'+CC[k][1]+"</u>"+k+'</span><em class="'+(x.n[k]?"":"z")+'">'+x.n[k]+'</em><em class="'+(y.n[k]?"":"z")+'">'+y.n[k]+"</em>");h+="</div>";
 if(R.crit.length)h+='<div class="crh">⚡ Critical moments</div>'+R.crit.map(c=>'<button class="crm" data-ply="'+c.i+'"><b>'+esc(plyLabel(c.i))+'</b><span>'+Math.round(c.a*100)+"% → "+Math.round(c.b*100)+"% for White</span></button>").join("");
 const sw=strengths();h+='<div class="sw2"><div><div class="crh">💪 Strengths</div><ul>'+sw.s.map(t=>"<li>"+t+"</li>").join("")+'</ul></div><div><div class="crh">🎯 To improve</div><ul>'+sw.w.map(t=>"<li>"+t+"</li>").join("")+"</ul></div></div>";
 return h+'<div class="nt">Analysed by '+(engKind=="lite"?"MateIQ Lite":"Stockfish")+" at "+R.dep[2].toLowerCase()+" depth ("+R.dep[0]+" plies, ≤"+(R.dep[1]/1000)+" s per position) — change it in Settings → Game review. Accuracy per move = 103.17·e^(−0.0435·Δ) − 3.17, where Δ is the win-chance % lost. <b>Est. performance is a rough guess from this one game, not an official rating.</b>"+(GM.hints?" You used "+GM.hints+" hint"+(GM.hints>1?"s":"")+" this game.":"")+"</div>"}
function strengths(){const R=RV,S=R.S[me],out=R.out.filter(o=>o.color==me),s=[],w=[],ph=["o","m","e"].filter(p=>S.pa[p]!=null).map(p=>[p,+S.pa[p]]);
 ph.sort((a,b)=>b[1]-a[1]);if(ph.length&&ph[0][1]>=75)s.push("Strong "+PHN[ph[0][0]].toLowerCase()+" play ("+ph[0][1]+"% accuracy).");
 if(R.op&&R.op.ply>=8)s.push("Followed opening theory ("+esc(R.op.name)+") for "+Math.ceil(R.op.ply/2)+" moves.");
 if(S.n.Brilliant+S.n.Great)s.push("Found "+(S.n.Brilliant?S.n.Brilliant+" brilliant ":"")+(S.n.Brilliant&&S.n.Great?"and ":"")+(S.n.Great?S.n.Great+" great ":"")+"move"+(S.n.Brilliant+S.n.Great>1?"s":"")+".");
 if(!S.n.Blunder&&out.length>=10)s.push("No blunders — careful, solid play.");
 const mw=R.evW.map(c=>EP(me=="w"?c:-c)),lo=Math.min(...mw),hi=Math.max(...mw),res=endT=="You Won!"?"w":endT=="Draw!"?"d":"l";
 if(lo<=.2&&res!="l")s.push("Fought back from a losing position.");
 if(+S.acc>=85)s.push("High overall accuracy ("+S.acc+"%).");
 const wp=ph.slice().sort((a,b)=>a[1]-b[1]);if(wp.length&&wp[0][1]<70)w.push(PHN[wp[0][0]]+" needs work ("+wp[0][1]+"% accuracy).");
 const bl=out.filter(o=>o.cls=="Blunder");if(bl.length){const k=R.out.indexOf(bl[0])+1;w.push(bl.length+" blunder"+(bl.length>1?"s":"")+" — e.g. "+esc(plyLabel(k))+". Before each move, ask: what does my opponent attack now?")}
 const mi=out.filter(o=>o.cls=="Miss").length;if(mi)w.push("Missed "+mi+" chance"+(mi>1?"s":"")+" to punish your opponent's mistakes — look for checks, captures and threats first.");
 if(hi>=.85&&res!="w")w.push("Had a winning position but didn't convert it — simplify by trading pieces when ahead.");
 const ina=out.filter(o=>o.cls=="Inaccuracy"||o.cls=="Mistake").length;if(ina>=4)w.push(ina+" inaccuracies or mistakes — slow down in quiet positions and compare candidate moves.");
 if(!s.length)s.push("Kept the game going — every game is practice.");if(!w.length)w.push("Nothing major — keep it up!");return{s:s.slice(0,4),w:w.slice(0,4)}}
const NMN={p:"pawn",n:"knight",b:"bishop",r:"rook",q:"queen",k:"king"},MOT={fork:"a fork",pin:"a pin",skewer:"a skewer",discovered:"a discovered attack"};
function mval(fen){let w=0,b=0;new Chess(fen).board().flat().forEach(p=>{if(p&&p.type!="k"){const v=VAL[p.type]||0;p.color=="w"?w+=v:b+=v}});return{w,b}}
function pvPlay(fen,pv,n){const t=new Chess(fen),s=[];for(const u of(pv||[]).slice(0,n)){const m=t.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});if(!m)break;s.push(m)}return{t,s}}
function sanPv(fen,pv){return sanLine(fen,pv,6).join(" ")}
function explain(o,i){
 const R=RV,fb2=R.fens[i-1],mover=o.color,opp=oc(mover),out=[],yr=mover==me&&!GM.imp?"Your":esc(nameOf(mover))+"'s";
 const t=new Chess(fb2),m=t.move(o.san);if(!m)return[why(o,i)];
 const pn=NMN[m.piece],pc=x=>Math.round(x*100)+"%";let a;
 if(m.san.indexOf("#")>=0)a="This move delivers checkmate and ends the game.";
 else if(/^O-O/.test(m.san))a="Castling tucks the king to safety and brings a rook toward the center.";
 else if(m.promotion)a="The pawn promotes to a "+NMN[m.promotion]+", a huge material gain.";
 else if(m.captured)a=(m.piece=="p"?"The pawn":yr+" "+pn)+" captures a "+NMN[m.captured]+" on "+m.to+"."+(m.san.indexOf("+")>=0?" It also gives check.":"");
 else if(m.san.indexOf("+")>=0)a=yr+" "+pn+" goes to "+m.to+" with check, forcing a reply.";
 else if(i<=14&&(m.piece=="n"||m.piece=="b")&&/[18]/.test(m.from[1])&&!/[18]/.test(m.to[1]))a="Develops the "+pn+" toward the center, where it controls more squares.";
 else if(i<=14&&m.piece=="p"&&/[de]/.test(m.to[0])&&/[45]/.test(m.to[1]))a="A central pawn move that claims space and opens lines for the pieces.";
 else a=yr+" "+pn+" moves from "+m.from+" to "+m.to+".";
 out.push(a);
 const L=o.cls,bs=o.best?sanPv(fb2,[o.best]):"";let bd="",bestMot=[];
 if(o.best){try{const tb=new Chess(fb2),bm=tb.move({from:o.best.slice(0,2),to:o.best.slice(2,4),promotion:o.best[4]});if(bm){bd=bm.san.indexOf("#")>=0?", which delivers checkmate":bm.captured?", which wins the "+NMN[bm.captured]+" on "+bm.to:bm.san.indexOf("+")>=0?", which gives check":"";bestMot=motifsOfMove(fb2,bm)}}catch(e){}}
 const bad=["Inaccuracy","Mistake","Miss","Blunder"].includes(L);let pun=null;
 const af=R.res&&R.res[i];
 if(bad&&af&&af.pv){const M0=mval(R.fens[i]),pl=pvPlay(R.fens[i],af.pv,4);if(pl.s.length){const M1=mval(pl.t.fen());pun={first:pl.s[0],san:pl.s.slice(0,3).map(x=>x.san).join(" "),lost:(M0[mover]-M1[mover])-(M0[opp]-M1[opp]),mate:pl.t.in_checkmate(),mot:motifsOfMove(R.fens[i],pl.s[0])}}}
 const myMot=o.c9?[]:motifsOfMove(fb2,m);
 if(L=="Brilliant")out.push("A sound sacrifice: material is given up, but the engine confirms the winning chances stay at "+pc(o.e1)+".");
 else if(L=="Great")out.push("The only move that keeps control; the next best option would lose about "+pc(o.gap)+" of winning chances.");
 else if(L=="Book")out.push("A standard opening move"+(RV.op?" in the "+esc(RV.op.name):"")+".");
 else if(L=="Best")out.push("This is the engine's top choice in the position.");
 else if(L=="Excellent"||L=="Good")out.push("Nearly as strong as the best move"+(bs?" ("+bs+")":"")+", losing only "+pc(o.loss)+" of winning chances.");
 else if(bad){
  const lead=L=="Blunder"?"This is a blunder.":L=="Mistake"?"This is a mistake.":L=="Miss"?"The opponent slipped, but this lets the advantage go.":"This is slightly inaccurate.";
  if(pun&&pun.mate)out.push(lead+" It allows "+pun.first.san+", leading to checkmate.");
  else if(!m.captured&&m.piece!="p"&&m.piece!="k"&&hangingAt(R.fens[i],m.to))out.push(lead+" The "+pn+" on "+m.to+" is left hanging — it can be taken for free or by a cheaper piece"+(pun?" ("+pun.first.san+")":"")+".");
  else if(pun&&pun.mot.length)out.push(lead+" It allows "+MOT[pun.mot[0]]+" with "+pun.first.san+(pun.lost>=2?", costing about "+pun.lost+" points of material":"")+".");
  else if(pun&&pun.lost>=2)out.push(lead+" The opponent can answer "+pun.san+" and "+(mover==me?"you end":"it ends")+" up about "+pun.lost+" points of material down.");
  else if(pun&&pun.first.captured)out.push(lead+" After "+pun.first.san+" the "+NMN[pun.first.captured]+" is lost or traded on bad terms.");
  else out.push(lead+" The winning chances fall from "+pc(o.e0)+" to "+pc(o.e1)+" — the position gets harder to hold, even if nothing is lost immediately.");
  if(bs)out.push("A better idea was "+bs+bd+(bestMot.length?" — it sets up "+MOT[bestMot[0]]:"")+".")}
 if(!bad&&myMot.length)out.push("Tactically, it creates "+MOT[myMot[0]]+".");
 const ev=R.evW[i],mv2=mover=="w"?ev:-ev;
 if(Math.abs(mv2)>=9000){const n=Math.max(1,Math.round(1e4-Math.abs(mv2)));out.push(mv2>0?"The engine now sees a forced mate in "+n+".":"The engine now sees a forced mate in "+n+" against "+(mover==me&&!GM.imp?"you":esc(nameOf(mover)))+".")}
 return out}
function why(o,i){const p=x=>Math.round(x*100)+"%",b=o.best?sanPv(RV.fens[i-1],[o.best]):"",d=p(o.e0)+" → "+p(o.e1),L=o.cls;
 return L=="Brilliant"?"A sound piece sacrifice: winning chances stay at "+p(o.e1)+".":L=="Great"?"The only move that holds the position; the next best loses "+p(o.gap)+" of winning chances.":L=="Best"||L=="Book"?"This is the engine's top choice.":L=="Excellent"||L=="Good"?"Close to best, only "+p(o.loss)+" of winning chances lost."+(b?" Best was "+b+".":""):L=="Miss"?"The opponent erred, but this missed a chance to take a winning position ("+d+")."+(b?" Best was "+b+".":""):"Winning chances dropped "+d+"."+(b?" Best was "+b+".":"")}
function bubble(o,i){const c=CC[o.cls],R=RV,bs=o.best?sanLine(R.fens[i-1],[o.best],1)[0]||o.best:"",bestEv=R.fens[i-1].split(" ")[1]=="w"?o.cp:-o.cp,pv=o.pv?sanLineNum(R.fens[i-1],o.pv,8):"",ex=explain(o,i),isBest=["Best","Great","Brilliant","Book"].includes(o.cls)||!bs||bs==o.san;
 return'<div class="sfb" style="--c:'+c[0]+'"><div class="sfa">\u{1F41F}</div><div class="sfm"><div class="sfh"><b>'+(engKind=="lite"?"MateIQ Lite says":"Stockfish says")+'</b><span><u>'+c[1]+"</u>"+esc(o.san)+" is "+TX[o.cls]+"</span></div>"+
 '<div class="cmp"><div><small>Played</small><b><u class="dt2" style="--c:'+c[0]+'">'+c[1]+"</u>"+esc(o.san)+"</b><em>"+fmtEv(R.evW[i])+'</em></div><div class="'+(isBest?"same":"")+'"><small>Engine best</small><b>'+(isBest?"✓ "+esc(o.san):'<u class="dt2" style="--c:#81b64c">★</u>'+esc(bs))+"</b><em>"+fmtEv(bestEv)+"</em></div></div>"+
 "<p>"+ex.join("</p><p>")+"</p>"+(pv?'<div class="pv"><span>Engine line</span>'+esc(pv)+"</div>":"")+'<div class="tryv">Tip: move the pieces on the board to explore your own variation.</div></div></div>'}
function graphSVG(i){const R=RV,n=R.evW.length,X=k=>(k*300/Math.max(1,n-1)).toFixed(1),pts=R.evW.map((c,k)=>X(k)+","+(64*(1-EP(c))).toFixed(1)).join(" ");
 return'<svg id="gr" viewBox="0 0 300 64" preserveAspectRatio="none"><polygon fill="#f0f0ee" points="0,64 '+pts+' 300,64"/><line x1="0" x2="300" y1="32" y2="32" stroke="#888" stroke-width="1" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>'+R.crit.map(c=>'<line x1="'+X(c.i)+'" x2="'+X(c.i)+'" y1="0" y2="64" stroke="#e58f2a" stroke-width="1" stroke-opacity=".7" vector-effect="non-scaling-stroke"/>').join("")+
 R.out.map((o,k)=>["Blunder","Mistake","Miss","Brilliant","Great"].includes(o.cls)?'<circle cx="'+X(k+1)+'" cy="'+(64*(1-EP(R.evW[k+1]))).toFixed(1)+'" r="2.6" fill="'+CC[o.cls][0]+'" vector-effect="non-scaling-stroke"/>':"").join("")+
 '<line x1="'+X(i)+'" x2="'+X(i)+'" y1="0" y2="64" stroke="#81b64c" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>'}
function showPly(i,keepVar){
 if(!keepVar){if(RV.vr)ecancel("var");RV.vr=null}
 if(!keepVar&&RV.i==i-1&&RV.out[i-1])anim=mvAnim({from:RV.out[i-1].from,to:RV.out[i-1].to,san:RV.out[i-1].san});
 RV.i=i;evalCp=RV.evW[i];const o=RV.out[i-1],n=RV.evW.length;last=o?{from:o.from,to:o.to2||o.to}:null;if(!keepVar){sel=null;legal=[]}render();
 let h=graphSVG(i);
 if(RV.vr)h+=varHTML();else if(o)h+=bubble(o,i);else h+='<div class="mcd"><small>Starting position'+(RV.op?" · "+esc(RV.op.name):"")+"</small></div>";
 $("mc").innerHTML=h;$("gr").onclick=e=>{const r=e.currentTarget.getBoundingClientRect();showPly(Math.round((e.clientX-r.left)/r.width*(n-1)))}}
/* --- exploring your own variations during review --- */
function varFen(){return RV.vr?RV.vr.fens[RV.vr.i]:RV.fens[RV.i]}
function varClick(s){const X=new Chess(varFen()),m=legal.filter(x=>x.to==s);if(sel&&m.length)return varMove(m);
 const p=X.get(s);if(p&&p.color==X.turn()&&sel!=s){sel=s;legal=X.moves({square:s,verbose:true})}else{sel=null;legal=[]}render()}
function varDrop(f,t){const X=new Chess(varFen()),m=X.moves({square:f,verbose:true}).filter(x=>x.to==t);if(!m.length){sel=null;legal=[];return render()}varMove(m,true)}
function varMove(m,nan){if(m[0].promotion)return promoPick($("bd"),m[0].to,m[0].color,bc=="b",t=>{if(!t){sel=null;legal=[];return render()}varApply(m.find(x=>x.promotion==t),nan)});varApply(m[0],nan)}
function varApply(mv,nan){sel=null;legal=[];
 if(!RV.vr){const nx=RV.out[RV.i];if(nx&&nx.from==mv.from&&nx.to==mv.to&&!nx.c9){if(nan)anim=null;return showPly(RV.i+1)}RV.vr={base:RV.i,fens:[RV.fens[RV.i]],mv:[],i:0,ev:null,best:null,line:""}}
 const V=RV.vr;V.fens=V.fens.slice(0,V.i+1);V.mv=V.mv.slice(0,V.i);const t=new Chess(V.fens[V.i]),r=t.move({from:mv.from,to:mv.to,promotion:mv.promotion});if(!r)return;
 V.fens.push(t.fen());V.mv.push(r);V.i++;anim=nan?null:mvAnim(r);sfxMove(r,t);varEval();showPly(RV.i,true)}
function varEval(){const V=RV&&RV.vr;if(!V)return;const fen=V.fens[V.i],t=new Chess(fen);V.ev=null;V.best=null;V.line="";
 if(t.game_over()){V.ev=t.in_checkmate()?(t.turn()=="w"?-1e4:1e4):0;return}if(fb||!W)return;
 ejob({kind:"var",pri:1,fen,opts:{mpv:1},go:"depth 18 movetime 2500",onInfo:(j,x)=>{if(!RV||RV.vr!==V||V.fens[V.i]!=fen||x.k!=1)return;V.ev=t.turn()=="w"?x.cp:-x.cp;V.best=x.pv[0];V.line=sanLineNum(fen,x.pv,6);V.dp=x.d;varLive()},onDone:()=>{}})}
let varT=0;function varLive(){const n=Date.now();if(n-varT<180)return;varT=n;bar();const el=$("vrl");if(el)el.innerHTML=varEvHTML();if(RV&&RV.vr&&RV.vr.best&&!$("bd").querySelector(".arw polyline[stroke='#81b64c']"))render()}
function varEvHTML(){const V=RV.vr;return'<b class="vev">'+fmtEv(V.ev)+'</b><span>'+(V.line?esc(V.line):"Engine thinking…")+"</span>"+(V.dp?'<small>depth '+V.dp+"</small>":"")}
function varHTML(){const V=RV.vr,base=RV.fens[V.base].split(" ");let n=+base[5]||1,b=base[1]=="b",s="";
 V.mv.forEach((m,k)=>{if(!b)s+='<i>'+n+".</i>";else if(k==0)s+="<i>"+n+"…</i>";s+='<b data-vi="'+(k+1)+'" class="'+(V.i==k+1?"hs":"")+'">'+esc(m.san)+"</b>";if(b)n++;b=!b});
 return'<div class="vrb"><div class="vrh">🔀 Your variation <small>from move '+(V.base?esc(plyLabel(V.base)):"start")+'</small></div><div class="vrm">'+s+'</div><div class="vrl" id="vrl">'+varEvHTML()+'</div><div class="ctl" style="padding:8px 0 0"><button data-vx="b">◀ Back</button><button data-vx="x">✕ Exit variation</button></div><small class="mu">The original game is unchanged.</small></div>'}
function exitVar(silent){if(!RV||!RV.vr)return;ecancel("var");const b=RV.vr.base;RV.vr=null;sel=null;legal=[];if(!silent)showPly(b)}
$("mc").addEventListener("click",e=>{const v=e.target.closest("[data-vi]");if(v&&RV&&RV.vr){RV.vr.i=+v.dataset.vi;varEval();return showPly(RV.i,true)}const x=e.target.closest("[data-vx]");if(x){if(x.dataset.vx=="x")exitVar();else revStep(-1)}});
$("sum").addEventListener("click",e=>{const c=e.target.closest("[data-ply]");if(c&&RV){exitVar(true);showPly(+c.dataset.ply)}});
$("rb").onclick=review;
$("nav").onclick=e=>{const k=e.target.closest("[data-n]");if(!k||!RV)return;const n=k.dataset.n,L=RV.fens.length-1;
 if(n=="f"){bc=oc(bc);return showPly(RV.i,true)}
 if(n=="a"){if(typeof anaFromGame=="function"){const ply=RV.vr?RV.vr.base:RV.i;anaFromGame(RV.fens[0],RV.out.map(o=>o.san),ply,RV.vr?RV.vr.mv.slice(0,RV.vr.i).map(m=>m.san):[]);}return}
 if(n=="x"){exitVar(true);RVc=RV;RV=null;$("app").classList.remove("rv");goHide=true;const h=g.history({verbose:true}),z=h[h.length-1];last=z?{from:z.from,to:z.c9?z.c9.kts:z.to}:null;return render()}
 if(RV.vr&&(n=="-"||n=="+"))return revStep(n=="+"?1:-1);
 exitVar(true);showPly(n=="s"?0:n=="e"?L:Math.max(0,Math.min(L,RV.i+(n=="+"?1:-1))))};
