const TL={winp:"Win a pawn",winn:"Win a knight",winb:"Win a bishop",winr:"Win a rook",winq:"Win the queen",defense:"Defense",mate:"Checkmate",mateIn1:"Mate in 1",mateIn2:"Mate in 2",mateIn3:"Mate in 3",mateIn4:"Mate in 4",mateIn5:"Mate in 5",mateIn6:"Mate in 6",material:"Win material",quiet:"Quiet move",promotion:"Promotion",opening:"Opening",middlegame:"Middlegame",endgame:"Endgame",fork:"Fork",pin:"Pin",skewer:"Skewer",discovered:"Discovered attack",sacrifice:"Sacrifice",backRank:"Back-rank mate",smothered:"Smothered mate",long:"3+ moves"};
/* tactical motif tagging (runs once in the background, cached) */
let ZTAG={done:false,i:0,run:false,cbs:[]};
function zTagApply(c){c.forEach((t,i)=>{if(ZD[i]&&t)t.split(",").forEach(x=>{if(x&&!ZD[i].t.includes(x))ZD[i].t.push(x)})})}
function zTagOne(p){const out=new Set();try{const c=new Chess(p.f),me=c.turn();p.m.forEach((u,k)=>{const fen=c.fen(),r=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});if(!r)return;
  if(r.color==me){motifsOfMove(fen,r).forEach(x=>out.add(x));if(!r.captured&&sac(fen,r))out.add("sacrifice");else if(r.captured&&(VAL[r.piece]||0)>(VAL[r.captured]||0)+1&&sac(fen,r))out.add("sacrifice")}});
 if(c.in_checkmate()){const h=c.history({verbose:true}),L=h[h.length-1],kc=c.turn(),B=c.board();let ks=null;B.forEach((row,ri)=>row.forEach((x,fi)=>{if(x&&x.type=="k"&&x.color==kc)ks=[ri,fi]}));
  if(ks&&L){const kr=8-ks[0];if((kr==1||kr==8)&&(L.piece=="r"||L.piece=="q")&&+L.to[1]==kr)out.add("backRank");
   if(L.piece=="n"){let ok=true;for(let dr=-1;dr<=1;dr++)for(let df=-1;df<=1;df++){if(!dr&&!df)continue;const r2=ks[0]+dr,f2=ks[1]+df;if(r2<0||r2>7||f2<0||f2>7)continue;const y=B[r2][f2];if(!y||y.color!=kc)ok=false}if(ok)out.add("smothered")}}}}catch(e){}
 return[...out].join(",")}
function zTagRun(cb){if(cb)ZTAG.cbs.push(cb);if(ZTAG.done){const c=ZTAG.cbs;ZTAG.cbs=[];c.forEach(f=>f());return}if(ZTAG.run)return;
 const C=lsGet("pzmot_"+ZDV,null);if(C&&C.length==ZD.length){zTagApply(C);ZTAG.done=true;return zTagRun()}
 ZTAG.run=true;const res=[];const step=()=>{const t0=performance.now();while(ZTAG.i<ZD.length&&performance.now()-t0<30){res[ZTAG.i]=zTagOne(ZD[ZTAG.i]);ZTAG.i++}
  if(typeof tacProgress=="function")tacProgress(ZTAG.i/ZD.length);
  if(ZTAG.i<ZD.length)return setTimeout(step,0);zTagApply(res);lsSet("pzmot_"+ZDV,res);try{localStorage.removeItem("pzmot1")}catch(e){}ZTAG.done=true;ZTAG.run=false;zTagRun()};setTimeout(step,0)}
function zThreat(p){try{const c=new Chess(p.f);if(c.in_check())return"check";const f=p.f.split(" ");f[1]=f[1]=="w"?"b":"w";f[3]="-";const t=new Chess(f.join(" "));if(t.fen().split(" ")[0]!=f[0])return"";
 const ms=t.moves({verbose:true});if(ms.some(m=>m.san.indexOf("#")>=0))return"mate";
 for(const m of ms){if(!m.captured||m.captured=="p")continue;const v=VAL[m.captured]||0;if(v>(VAL[m.piece]||0))return"mat";t.move(m);const def=t.moves({verbose:true}).some(x=>x.to==m.to);t.undo();if(!def&&v>=3)return"mat"}}catch(e){}return""}
function zPrep(p){if(p.g)return p;const N={p:"a pawn",n:"a knight",b:"a bishop",r:"a rook",q:"the queen"},pm=Math.ceil(p.m.length/2);let gl,ic;
 if(p.mate){gl="Find the best sequence of moves — checkmate in "+p.mate;ic="♚"}
 else{const c=new Chess(p.f),me=c.turn(),caps=[];for(const u of p.m){const r=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});if(!r)break;if(r.captured&&r.color==me)caps.push(r.captured)}
  caps.sort((a,b)=>VAL[b]-VAL[a]);const w=caps.find(x=>VAL[x]<=p.gain+.5&&VAL[x]>=p.gain-1.5)||(p.gain>=8&&caps.includes("q")?"q":null);
  const win=w?"win "+N[w]:p.gain>=2?"win material (+"+p.gain+")":"win a pawn";if(w&&!p.t.includes("win"+w))p.t.push("win"+w);
  const inC=new Chess(p.f).in_check();gl=inC?"You\u2019re in check: find the best defense, then "+win+" ("+pm+(pm==1?" move)":" moves)")":"Find the best combination \u2014 "+win+" ("+pm+(pm==1?" move)":" moves)")";ic=inC?"\u{1F6E1}":"⚔";if(inC&&!p.t.includes("defense"))p.t.push("defense")}
 p.g=gl;p.gi=ic;return p}
ZD.forEach((p,i)=>{p.i=i;zPrep(p)});
const zGoalH=()=>Z.p?'<span class="pzgl"><i>'+Z.p.gi+"</i>"+Z.p.g+"</span>":"";

let ZS={rating:1000,brate:1000,solved:0,failed:0,rush3:0,rush5:0,surv:0,dates:[],missed:[],pts:0,pp:false,diff:"std",bw:0,bl:0};
try{Object.assign(ZS,JSON.parse(localStorage.getItem("pzs")||"{}"))}catch(e){}
// a new puzzle set: saved positions in the old set (current puzzle, missed list) no longer apply
if(ZS.zdv!=ZDV){ZS.zdv=ZDV;ZS.cur=null;ZS.ccur=null;ZS.missed=[];try{localStorage.setItem("pzs",JSON.stringify(ZS))}catch(e){}}
const zsave=()=>{try{localStorage.setItem("pzs",JSON.stringify(ZS))}catch(e){}};
const Z={mode:"rated",sub:"3",state:"idle",p:null,pg:null,hist:[],th:[],mn:400,mx:2400,onlyMiss:false,fb:"",opp:null,tl:0,tm:null,score:0,strikes:0,hearts:5,hn:0,ht:null,sel:null,leg:[],last:null,badge:null,anim:null,done:false,lock:false,failed:false,dOff:0,inited:false,tok:0,noStreak:false,res:null,q:[],qi:0};
const WLD=["Pawn Plains","Knight Forest","Bishop Bay","Rook Ridge","Queen Peak","King Citadel"],RUSHM=["rush","survival","battle","streak"];
const ZDR={a:[],c:{}};
const dayOff=n=>{const d=new Date();d.setDate(d.getDate()+n);return d};
const dkey=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const dnum=d=>Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5);
function zstreak(){const has=n=>ZS.dates.includes(dkey(dayOff(n)));let s=has(0)?0:has(-1)?-1:has(-2)?-2:null;if(s===null)return 0;let c=0;while(has(s)){c++;s--}return c}
const eloD=(ur,pr,s,K)=>Math.round(K*(s-1/(1+Math.pow(10,(pr-ur)/400))));
function zpick(target,pool){pool=pool||ZD;const r=pool.filter(p=>!Z.hist.includes(p.i)).sort((a,b)=>Math.abs(a.r-target)-Math.abs(b.r-target)).slice(0,5);const p=r[Math.floor(Math.random()*r.length)]||pool[Math.floor(Math.random()*pool.length)];Z.hist.push(p.i);if(Z.hist.length>14)Z.hist.shift();return p}
function zLoad(p){Z.tok++;Z.p=p;Z.pg=new Chess(p.f);Z.step=0;Z.me=Z.pg.turn();if(p.pre&&p.fen0){const k=Z.tok,c0=new Chess(p.fen0);if(c0.fen()==p.fen0||c0.turn()!=Z.me){Z.pg=c0;setTimeout(()=>{if(k!=Z.tok)return;const r=Z.pg.move({from:p.pre.slice(0,2),to:p.pre.slice(2,4),promotion:p.pre[4]});if(r){Z.last={from:r.from,to:r.to};Z.anim=mvAnim(r);snd(r.captured?220:330)}else Z.pg=new Chess(p.f);Z.lock=false;zRender()},520)}}Z.fl=Z.me=="b";Z.failed=false;Z.hn=0;Z.ht=null;Z.sel=null;Z.leg=[];Z.done=false;Z.lock=!!(p.pre&&p.fen0&&Z.pg.fen()!=new Chess(p.f).fen());Z.last=null;Z.badge=null;Z.anim=null;Z.fb="";zBars();zRender();zMsg()}
function zMsg(){let t=Z.fb;if(!t){if(Z.state=="play"&&Z.p&&!Z.done)t=zGoalH()+' <span class="mv2">\u00B7 '+(Z.me=="w"?"White":"Black")+" to move</span>";else if(Z.state=="idle")t=Z.mode=="custom"?"Pick your filters and press Start":RUSHM.includes(Z.mode)?"":"Loading\u2026"}$("pzmsg").innerHTML=t||"&nbsp;"}
function zRender(){if(!Z.pg)return;const g2=Z.pg,f0=Z.fl,A=Z.anim;Z.anim=null;
 $("pbd").innerHTML=boardHTML({B:g2.board(),flip:f0,lm:Z.last,sel:Z.sel,dots:Z.sel?Z.leg:[],ht:Z.ht||[],hl:ZDR.c,ck:ckSq(g2),badge:Z.badge?{sq:Z.badge.sq,bg:Z.badge.ok?"#81b64c":"#ca3431",t:Z.badge.ok?"\u2713":"\u2715"}:null})+arrowSVG(ZDR.a,f0)+zOv();doAnim(A,"pbd",f0)}
function zOv(){
 if(Z.state=="idle"&&RUSHM.includes(Z.mode)){const D={rush:["Puzzle Rush","Solve as many puzzles as you can in "+Z.sub+" minutes. Three mistakes and the run is over."],survival:["Puzzle Survival","No clock \u2014 keep solving until you make three mistakes."],battle:["Puzzle Battle","Go head to head with a player near your Battle rating. Three minutes, three mistakes max."],streak:["Puzzle Streak","Puzzles get harder as you go. One mistake ends the streak \u2014 how far can you get?"]}[Z.mode];return'<div class="pzo"><div><h2>'+D[0]+"</h2><p>"+D[1]+'</p><button class="btn" data-pa="start">Start</button></div></div>'}
 if(Z.state=="end"&&Z.res)return'<div class="pzo"><div><h2>'+Z.res.title+"</h2><p>Score <b>"+Z.score+"</b><br>"+Z.res.extra+'</p><button class="btn" data-pa="start">Play again</button></div></div>';return""}
function zBars(){
 const M={rated:"Rated Puzzles",daily:"Daily Puzzle",rush:"Puzzle Rush",survival:"Puzzle Survival",battle:"Puzzle Battle",streak:"Puzzle Streak",custom:Z.th.length==1&&TL[Z.th[0]]?"Tactics: "+TL[Z.th[0]]:"Custom Puzzles"},X=n=>"<span class=\"zbad\">"+"\u2715".repeat(n)+"</span>"+"\u25FB".repeat(Math.max(0,3-n));
 const m=Z.mode,o=Z.opp;
 if(m=="battle"&&o){$("pzav").textContent="\u{1F916}";$("pzt1").textContent=o.name+" ("+o.rat+")";$("pzt2").innerHTML="Score "+o.score+" "+X(o.strikes)}
 else{$("pzav").textContent="\u{1F9E9}";$("pzt1").textContent=M[m];$("pzt2").innerHTML=Z.p&&Z.state=="play"?zGoalH()+(RUSHM.includes(m)?"":' <span class="mv2">\u00B7 rating '+Z.p.r+"</span>"):""}
 $("pzav2").textContent="\u{1F642}";$("pzb1").textContent="You";
 $("pzb2").innerHTML=m=="rated"?"Rating "+ZS.rating:m=="daily"?'<span class="hrt">'+"\u2764".repeat(Math.max(0,Z.hearts))+"</span>"+"\u2661".repeat(Math.max(0,5-Z.hearts)):m=="streak"?"\u{1F525} Streak "+Z.score+" \u00B7 best "+(ZS.strk||0):RUSHM.includes(m)?"Score "+Z.score+" "+X(Z.strikes):"No rating changes";
 $("pzclk").hidden=!(Z.tl&&Z.state=="play")}
function zClick(s){if(Z.state!="play"||Z.done||Z.lock||!Z.pg)return;
 const m=Z.leg.filter(x=>x.to==s);
 if(Z.sel&&m.length){if(m[0].promotion)return zPromo(m);return zTry(m[0])}
 const p=Z.pg.get(s);if(p&&p.color==Z.me){Z.sel=s;Z.leg=Z.pg.moves({square:s,verbose:true})}else{Z.sel=null;Z.leg=[]}zRender()}
function zPromo(m){promoPick($("pbd"),m[0].to,Z.me,Z.fl,t=>{if(!t){Z.sel=null;Z.leg=[];return zRender()}zTry(m.find(x=>x.promotion==t))})}
function zTry(mv){
 const uci=mv.from+mv.to+(mv.promotion||""),exp=Z.p.m[Z.step];let ok=uci==exp;
 if(!ok&&Z.p.t.includes("mate")&&Z.step==Z.p.m.length-1){const t=new Chess(Z.pg.fen());t.move({from:mv.from,to:mv.to,promotion:mv.promotion});ok=t.in_checkmate()}
 const prev=Z.last,r=Z.pg.move({from:mv.from,to:mv.to,promotion:mv.promotion});if(!r)return;
 Z.sel=null;Z.leg=[];Z.ht=null;Z.hn=0;Z.last={from:r.from,to:r.to};Z.lastMv=r;Z.anim=Z.noAnim?null:mvAnim(r);Z.noAnim=0;ZDR.a=[];ZDR.c={};sfxMove(r);Z.lock=true;
 const k=Z.tok;
 if(ok){Z.badge={sq:r.to,ok:1};Z.step++;if(Z.pg.in_checkmate()||Z.step>=Z.p.m.length){zRender();return zSolved()}zRender();setTimeout(()=>{if(k==Z.tok)zReply()},440)}
 else{Z.badge={sq:r.to,ok:0};zRender();zWrong(prev)}}
function zReply(){const u=Z.p.m[Z.step];if(!u){Z.lock=false;return}const r=Z.pg.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});if(!r){Z.lock=false;return}
 Z.last={from:r.from,to:r.to};Z.anim=mvAnim(r);Z.step++;Z.badge=null;Z.lock=false;sfxMove(r);zRender();if(Z.step>=Z.p.m.length)zSolved()}
function zRatedChange(win){const K={std:24,hard:32,xhard:40}[ZS.diff],d=eloD(ZS.rating,Z.p.r,win?1:0,K),dd=win?Math.max(1,d):Math.min(-1,d);ZS.rating=Math.max(100,ZS.rating+dd);if(win)ZS.solved++;else ZS.failed++;zsave();return dd}
function zPoints(){if(!ZS.pp)return 0;const n=10+Math.round(Z.p.r/200);ZS.pts+=n;zsave();return n}
function zWrong(prev){const k=Z.tok,m=Z.mode;zStk(false);
 if(!ZS.missed.includes(Z.p.i)){ZS.missed.push(Z.p.i);if(ZS.missed.length>200)ZS.missed.shift();zsave()}
 let msg;
 if(m=="rated"){if(!Z.failed){Z.failed=true;const d=zRatedChange(false);msg="Incorrect \u2014 rating "+d+". Try again."}else msg="That's not it. Try again."}
 else if(m=="daily"){Z.hearts--;msg="Incorrect \u2014 you lost a heart."}
 else if(m=="custom")msg="Not the move. Try again.";
 else{Z.strikes++;msg="Incorrect"}
 Z.fb='<span class="zbad">'+msg+"</span>";zBars();zMsg();zPanel();
 setTimeout(()=>{if(k!=Z.tok)return;
  if(RUSHM.includes(m)){if(Z.strikes>=(m=="streak"?1:3))return zEnd(m=="streak"?"Streak over!":"Three strikes!");return zNextRush()}
  if(m=="daily"&&Z.hearts<=0)return zDailyOut();
  const rr=Z.lastMv;Z.pg.undo();Z.last=prev;Z.badge=null;Z.anim=[{f:rr.to,t:rr.from}];Z.lock=false;Z.fb="";zRender();zMsg()},760)}
function zDailyOut(){Z.done=true;Z.lock=true;Z.fb='<span class="zbad">Out of hearts. Try again tomorrow, or retry without streak credit.</span>';zBars();zRender();zMsg();zPanel()}
function zStk(ok){if(["custom","battle"].includes(Z.mode))return;if(ok){ZS.pstk=(ZS.pstk||0)+1;if(ZS.pstk>(ZS.strk||0))ZS.strk=ZS.pstk}else ZS.pstk=0;zsave()}
function zSolved(){Z.done=true;if(!Z.failed){zStk(true);sfx("ok");if(typeof dailyHook=="function")dailyHook("puzzle",{mode:Z.mode,th:Z.th.slice()});if(Z.mode=="custom"&&Z.th.length==1){ZS.tac=ZS.tac||{};ZS.tac[Z.th[0]]=(ZS.tac[Z.th[0]]||0)+1}}const m=Z.mode,p=Z.p,k=Z.tok;if(m=="rated")ZS.cur=null;if(m=="custom")ZS.ccur=null;zsave();const meta=" \u00B7 rating "+p.r+" \u00B7 "+p.t.filter(t=>TL[t]).map(t=>TL[t]).slice(0,3).join(", ");let fb="";
 if(m=="rated"){if(!Z.failed){const d=zRatedChange(true),pt=zPoints();fb='<span class="zok">Puzzle solved! Rating +'+d+(pt?" \u00B7 +"+pt+" pts":"")+"</span>"}else fb='<span class="zok">Solved</span> <span class="mu">(no rating gain after a miss)</span>'}
 else if(m=="daily"){let t="Daily puzzle solved!";if(!Z.noStreak&&Z.hearts>0&&!ZS.dates.includes(Z.dkey)){ZS.dates.push(Z.dkey);zsave();t+=" Streak "+zstreak()+" \u{1F525}"}fb='<span class="zok">'+t+"</span>"}
 else if(m=="custom"){const i=ZS.missed.indexOf(p.i);if(i>=0){ZS.missed.splice(i,1);zsave()}fb='<span class="zok">Solved!</span><span class="mu">'+meta+"</span>"}
 else{Z.score++;Z.lock=true;zBars();zPanel();return void setTimeout(()=>{if(k==Z.tok)zNextRush()},480)}
 Z.fb=fb;zBars();zMsg();zPanel();if(["rated","custom","daily"].includes(m))setTimeout(()=>{if(k==Z.tok&&vw=="puzzles")zPop(m=="daily"?"Daily puzzle solved!":"Puzzle solved!",fb.replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().replace(/^(Daily puzzle|Puzzle) solved!\s*/,"").trim()||"Nice work!")},700)}
function zNextRush(){Z.qi++;zLoad(Z.q[Z.qi%Z.q.length]);zPanel()}
function zNextRated(){Z.state="play";const c=ZS.cur;if(c!=null&&ZD[c])zLoad(ZD[c]);else{zLoad(zpick(ZS.rating+{std:0,hard:200,xhard:400}[ZS.diff]));ZS.cur=Z.p.i;zsave()}zPanel()}
const zMatch=()=>ZD.filter(p=>p.r>=Z.mn&&p.r<=Z.mx&&(!Z.th.length||Z.th.some(t=>p.t.includes(t)))&&(!Z.onlyMiss||ZS.missed.includes(p.i)));
function zNextCustom(){const pool=zMatch();if(!pool.length){Z.fb='<span class="zbad">No puzzles match those filters.</span>';zMsg();return}Z.state="play";const c=ZS.ccur;if(c!=null&&ZD[c])zLoad(ZD[c]);else{zLoad(zpick((Z.mn+Z.mx)/2,pool));ZS.ccur=Z.p.i;zsave()}zPanel()}
function zDaily(off){Z.dOff=off;Z.hearts=5;Z.noStreak=false;const d=dayOff(-off);Z.dkey=dkey(d);Z.state="play";zLoad(ZD[(dnum(d)*11+5)%ZD.length]);if(ZS.dates.includes(Z.dkey)){Z.fb='<span class="mu">Already solved \u2014 replaying for fun.</span>';zMsg()}}
function zHint(){if(Z.state!="play"||Z.done||Z.lock||!Z.p||RUSHM.includes(Z.mode)||Z.hn>=2)return;const m=Z.p.m[Z.step];if(!m)return;
 Z.hn++;Z.ht=Z.hn==1?[m.slice(0,2)]:[m.slice(0,2),m.slice(2,4)];if(Z.mode=="rated"||Z.mode=="daily")zStk(false);
 if(Z.mode=="rated"&&!Z.failed){Z.failed=true;const d=zRatedChange(false);Z.fb='<span class="zbad">Hint used \u2014 counts as a miss ('+d+")</span>"}
 else if(Z.mode=="daily"){Z.hearts--;Z.fb='<span class="zbad">Hint used \u2014 1 heart</span>';if(Z.hearts<=0)return zDailyOut()}
 zBars();zMsg();zRender();zPanel()}
function zSol(){if(Z.state!="play"||Z.done||Z.lock||RUSHM.includes(Z.mode))return;zStk(false);if(Z.mode=="rated")ZS.cur=null;if(Z.mode=="custom")ZS.ccur=null;zsave();
 if(Z.mode=="rated"&&!Z.failed){Z.failed=true;zRatedChange(false)}if(Z.mode=="daily"){Z.hearts=0;Z.noStreak=true}
 Z.lock=true;Z.sel=null;Z.leg=[];const k=Z.tok;
 const go=()=>{if(k!=Z.tok)return;const u=Z.p.m[Z.step];if(!u){Z.done=true;Z.lock=true;Z.fb="Solution shown.";zBars();zMsg();zRender();return zPanel()}
  const r=Z.pg.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});if(!r){Z.lock=false;return}Z.last={from:r.from,to:r.to};Z.anim=mvAnim(r);Z.step++;Z.badge=null;Z.ht=null;zRender();setTimeout(go,760)};go()}
function zSkip(){if(Z.state=="play"&&!Z.done)return;if(Z.mode=="rated"){if(Z.state=="play"&&!Z.done&&!Z.failed){Z.failed=true;zRatedChange(false)}zNextRated()}else if(Z.mode=="custom")zNextCustom()}
function zStart(){if(!RUSHM.includes(Z.mode))return;const m=Z.mode;Z.score=0;Z.strikes=0;Z.res=null;Z.state="play";Z.opp=null;
 Z.q=ZD.slice().sort((a,b)=>a.r-b.r);Z.qi=m=="battle"?Math.max(0,Z.q.findIndex(p=>p.r>=ZS.brate-400)):m=="streak"?Math.max(0,Z.q.findIndex(p=>p.r>=Math.min(1000,ZS.rating-300))):0;
 if(m=="battle"){const N=["Mira","Kenji","Tom\u00E1s","Priya","Lena","Omar","Sofia","Alex","Noor","Jonas"],rat=Math.max(300,ZS.brate+Math.round((Math.random()-.5)*240)),sp=Math.max(7000,Math.min(26000,30000-rat*10));Z.opp={name:N[Math.floor(Math.random()*N.length)],rat,score:0,strikes:0,out:false,p:Math.min(.95,Math.max(.4,.62+(rat-900)/2200)),sp,next:sp*(.5+Math.random()*.8)}}
 clearInterval(Z.tm);Z.tl=m=="battle"?180000:m=="rush"?(+Z.sub)*60000:0;
 if(Z.tl){Z.t0=performance.now();Z.tm=setInterval(zTick,100);zTick()}
 zLoad(Z.q[Z.qi%Z.q.length]);zPanel()}
function zOppStep(){const o=Z.opp;if(Math.random()<o.p)o.score++;else{o.strikes++;if(o.strikes>=3)o.out=true}o.next+=o.sp*(.65+Math.random()*.7)}
function zTick(){if(Z.state!="play")return;const el=performance.now()-Z.t0,left=Math.max(0,Z.tl-el),s=Math.ceil(left/1000);$("pzclk").textContent=Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
 if(Z.mode=="battle"&&Z.opp){const o=Z.opp;let c=false;while(!o.out&&o.next<=el){zOppStep();c=true}if(c)zBars()}
 if(left<=0)zEnd("Time's up!")}
function zEnd(title){clearInterval(Z.tm);Z.tm=null;const m=Z.mode;Z.state="end";Z.tok++;Z.tl=0;let extra="";
 if(m=="rush"){const k="rush"+Z.sub;if(Z.score>ZS[k]){ZS[k]=Z.score;extra="New personal best!"}else extra="Best: "+ZS[k]}
 else if(m=="survival"){if(Z.score>ZS.surv){ZS.surv=Z.score;extra="New personal best!"}else extra="Best: "+ZS.surv}
 else if(m=="streak"){if(Z.score>(ZS.strk||0)){ZS.strk=Z.score;extra="New best streak! \u{1F525}"}else extra="Best streak: "+(ZS.strk||0)}
 else if(m=="battle"){const o=Z.opp;while(!o.out&&o.next<=180000)zOppStep();const w=Z.score>o.score?1:Z.score<o.score?0:.5,d=eloD(ZS.brate,o.rat,w,32);ZS.brate=Math.max(100,ZS.brate+d);if(w==1)ZS.bw++;else if(w==0)ZS.bl++;title=w==1?"You won!":w==0?"You lost":"Draw";extra=Z.score+" \u2013 "+o.score+" vs "+o.name+" \u00B7 Battle rating "+(d>=0?"+":"")+d}
 zsave();Z.res={title,extra};zBars();zRender();zMsg();zPanel()}
function zStop(){clearInterval(Z.tm);Z.tm=null;Z.tok++;Z.tl=0}
function zMode(m){zStop();Z.mode=m;Z.state="idle";Z.score=0;Z.strikes=0;Z.opp=null;Z.res=null;Z.fb="";Z.hearts=5;Z.noStreak=false;
 if(m=="rated")return zNextRated();
 else if(m=="daily")zDaily(Z.dOff);
 else{zLoad(zpick(ZS.rating));Z.lock=true}
 zBars();zMsg();zPanel()}
function zOpen(){zTagRun(()=>{if(vw=="puzzles"&&Z.mode=="custom")zPanel()});if(!Z.inited){Z.inited=true;zMode("rated")}else{zBars();zRender();zMsg();zPanel()}}
const zb=(a,l,on)=>'<button data-pa="'+a+'" class="'+(on?"on":"")+'">'+l+"</button>";
function zPanel(){
 const M=[["rated","Rated"],["daily","Daily"],["rush","Rush"],["survival","Survival"],["battle","Battle"],["custom","Custom"]],m=Z.mode,pl=Z.state=="play";
 let h='<div class="hd"><span>\u{1F9E9}</span>Puzzles</div><div class="pzt">'+M.map(([k,l])=>zb("mode:"+k,l,m==k)).join("")+"</div>"+'<div class="pstk'+(["custom","battle"].includes(m)?" off":"")+'"><span>\u{1F525}</span><div><b>Puzzle streak '+(ZS.pstk||0)+'</b><small>Best '+(ZS.strk||0)+' · '+(["custom","battle"].includes(m)?"Custom and Battle puzzles don\u2019t count":"every correct puzzle in Rated, Daily, Rush and Survival counts \u2014 one miss resets it")+'</small></div></div>';
 if(m=="rated"){const df={std:["Standard","Puzzles match your rating."],hard:["Hard","Tougher puzzles, bigger rating swings."],xhard:["Extra Hard","The toughest positions, the biggest swings."]};
  h+='<div class="sec"><div class="pzg"><div><small>Puzzle rating</small><b>'+ZS.rating+"</b></div><div><small>Solved / missed</small><b>"+ZS.solved+" / "+ZS.failed+'</b></div></div><label style="margin-top:12px">Difficulty</label><div class="chips" style="margin:0">'+Object.keys(df).map(k=>zb("diff:"+k,df[k][0],ZS.diff==k)).join("")+"</div><small>"+df[ZS.diff][1]+" Using a hint counts as a miss.</small></div>";
  h+='<div class="sec"><div class="ctl" style="padding:0"><button data-pa="hint">\u{1F4A1} Hint</button><button data-pa="sol">\u{1F441} Solution</button></div></div>';if(Z.done)h=h.replace(/<div class="sec"><div class="ctl" style="padding:0"><button data-pa="hint">[\s\S]*$/,'<div class="sec"><button class="btn pznext" data-pa="next">Next puzzle \u25B6</button></div>')}
 else if(m=="daily"){const days=[0,1,2,3,4,5,6].map(i=>{const n=i-6,d=dayOff(n);return'<span class="'+(ZS.dates.includes(dkey(d))?"ok":"")+(n==0?" td":"")+'" title="'+dkey(d)+'">'+d.toLocaleDateString(undefined,{weekday:"narrow"})+"</span>"}).join("");
  h+='<div class="sec"><div class="pzg"><div><small>Daily streak</small><b>\u{1F525} '+zstreak()+'</b></div><div><small>Hearts</small><b class="hrt">'+"\u2764".repeat(Math.max(0,Z.hearts))+'<span class="mu">'+"\u2661".repeat(Math.max(0,5-Z.hearts))+'</span></b></div></div><div class="dstrip">'+days+'</div><div class="chips" style="margin:12px 0 0">'+zb("dday:0","Today",Z.dOff==0)+zb("dday:1","Yesterday (48h window)",Z.dOff==1)+"</div><small>Everyone gets the same puzzle each day, refreshing at midnight. A wrong move costs 1 heart and the two-step hint costs 2. Finish within 48 hours to keep your streak alive.</small></div>";
  h+='<div class="sec"><div class="ctl" style="padding:0"><button data-pa="hint">\u{1F4A1} Hint (2 hearts)</button>'+(Z.done&&Z.hearts<=0?'<button data-pa="dretry">\u21BB Retry</button>':"")+"</div></div>"}
 else if(m=="battle"){h+='<div class="sec"><div class="pzg"><div><small>Battle rating</small><b>'+ZS.brate+"</b></div><div><small>Wins / losses</small><b>"+ZS.bw+" / "+ZS.bl+"</b></div></div><small>Head-to-head against a player with a similar rating. Three minutes, three mistakes max. The higher score wins.</small></div>"+(pl?'<div class="sec"><button class="btn btn2" data-pa="quit" style="margin:0">Resign</button></div>':"")}
 else if(m=="streak"){h+='<div class="sec"><div class="pzg"><div><small>Best streak</small><b>\u{1F525} '+(ZS.strk||0)+"</b></div><div><small>This run</small><b>"+Z.score+"</b></div></div><small>Puzzles start easy and climb in difficulty. A single wrong move ends the run, and there is no clock.</small></div>"+(pl?'<div class="sec"><button class="btn btn2" data-pa="quit" style="margin:0">Quit run</button></div>':"")}
 else if(m=="rush"||m=="survival"){h+='<div class="sec"><div class="pzg"><div><small>Best score</small><b>'+(m=="rush"?ZS["rush"+Z.sub]:ZS.surv)+"</b></div><div><small>This run</small><b>"+Z.score+"</b></div></div>"+(m=="rush"?'<label style="margin-top:12px">Time</label><div class="chips" style="margin:0">'+zb("sub:3","3 min",Z.sub=="3")+zb("sub:5","5 min",Z.sub=="5")+"</div>":"")+"<small>"+(m=="rush"?"Solve as many as you can before the clock runs out or you make three mistakes.":"No time limit. Keep going until you hit three mistakes.")+"</small></div>"+(pl?'<div class="sec"><button class="btn btn2" data-pa="quit" style="margin:0">Quit run</button></div>':"")}
 else{const TH=[["mateIn2","Mate in 2"],["mateIn3","Mate in 3"],["mateIn4","Mate in 4"],["winp","Win a pawn"],["winn","Win a knight"],["winb","Win a bishop"],["winr","Win a rook"],["winq","Win the queen"],["fork","Fork"],["pin","Pin"],["skewer","Skewer"],["discovered","Discovered attack"],["sacrifice","Sacrifice"],["backRank","Back-rank mate"],["smothered","Smothered mate"],["defense","Defense"],["long","3+ moves"],["opening","Opening"],["middlegame","Middlegame"],["endgame","Endgame"]],R=[400,600,800,1000,1200,1400,1600,1800,2000,2200,2400],opt=(v,s)=>R.map(x=>'<option value="'+x+'"'+(x==v?" selected":"")+">"+x+"</option>").join("");
  h+='<div class="sec"><label>Tactical themes <span class="mu">(none selected = any)</span></label><div class="chips" style="margin:0">'+TH.map(([k,l])=>zb("th:"+k,l,Z.th.includes(k))).join("")+'</div><div class="pzr"><div style="flex:1"><label>Min rating</label><select data-sel="mn">'+opt(Z.mn)+'</select></div><div style="flex:1"><label>Max rating</label><select data-sel="mx">'+opt(Z.mx)+'</select></div></div><div class="chips" style="margin:12px 0 0">'+zb("miss","Only puzzles I missed ("+ZS.missed.length+")",Z.onlyMiss)+"</div><small>"+zMatch().length+" puzzles match. No timer and no rating changes.</small></div>";
  h+='<div class="sec"><div class="ctl" style="padding:0">'+(pl&&!Z.done?'<button data-pa="hint">\u{1F4A1} Hint</button><button data-pa="sol">\u{1F441} Solution</button>':'<button data-pa="cstart">'+(pl?"Next puzzle \u25B6":"Start")+"</button>")+'</div></div>'}
 const lv=Math.floor(ZS.pts/100)+1,wd=WLD[Math.min(5,Math.floor((lv-1)/5))];
 h+='<div class="sec"><div class="chips" style="margin:0">'+zb("pp","Puzzle Points: "+(ZS.pp?"On":"Off"),ZS.pp)+"</div>"+(ZS.pp?'<div class="pzbar"><i style="width:'+(ZS.pts%100)+'%"></i></div><small style="margin-top:2px">World: '+wd+" \u00B7 Level "+lv+" \u00B7 "+ZS.pts+" pts</small>":"<small>Turn on Puzzle Points to earn points, level up and progress through Worlds.</small>")+"</div>";
 $("pza").innerHTML=h}
function zAct(a){const i=a.indexOf(":"),k=i<0?a:a.slice(0,i),v=i<0?"":a.slice(i+1);
 if(k=="mode")return zMode(v);
 if(k=="diff"){ZS.diff=v;zsave();return zPanel()}
 if(k=="sub"){if(Z.state!="play"){Z.sub=v;zRender();zPanel()}return}
 if(k=="pp"){ZS.pp=!ZS.pp;zsave();return zPanel()}
 if(k=="dday"){Z.dOff=+v;return zMode("daily")}
 if(k=="th"){const j=Z.th.indexOf(v);j<0?Z.th.push(v):Z.th.splice(j,1);return zPanel()}
 if(k=="miss"){Z.onlyMiss=!Z.onlyMiss;return zPanel()}
 if(k=="hint")return zHint();if(k=="sol")return zSol();if(k=="next")return zSkip();if(k=="start")return zStart();if(k=="cstart"){if(Z.state=="play"&&!Z.done)return;return zNextCustom()}
 if(k=="quit")return zMode(Z.mode);
 if(k=="dretry"){Z.hearts=5;Z.noStreak=true;const p=Z.p;zLoad(p);Z.fb='<span class="mu">Retry \u2014 this run won\u2019t count toward your streak.</span>';zMsg();zPanel()}}
$("pza").onclick=e=>{const b=e.target.closest("[data-pa]");if(b)zAct(b.dataset.pa)};
$("pza").onchange=e=>{const k=e.target.dataset.sel;if(k){Z[k]=+e.target.value;zPanel()}};
$("pbd").onclick=e=>{const b=e.target.closest("[data-pa]");if(b)zAct(b.dataset.pa)};
attachBoard($("pbd"),{click:zClick,canDrag:s=>{const p=Z.pg&&Z.pg.get(s);return!!p&&p.color==Z.me&&Z.state=="play"&&!Z.done&&!Z.lock},drop:(f,s)=>{if(Z.state!="play"||Z.done||Z.lock)return zRender();const m=Z.pg.moves({square:f,verbose:true}).filter(x=>x.to==s);if(!m.length){Z.sel=null;Z.leg=[];return zRender()}Z.sel=f;Z.leg=m;Z.noAnim=1;zClick(s)},draw:ZDR,redraw:()=>zRender()});



/* ===== GAME ARCHIVE (collections, PGN import, custom starts) ===== */
let gid=null,curArch=null,arcPend=null,revQ=false,savedKey="";
const AR={f:"all",col:"",sel:null,i:0,anim:null};
function arcGet(){return lsGet("garc",[])}
function arcPut(a){try{localStorage.setItem("garc",JSON.stringify(a.slice(0,400)))}catch(e){alert("Your browser storage is full. Delete some games from the archive to save new ones.")}}
const colGet=()=>lsGet("gcols",[]),colPut=c=>lsSet("gcols",c);
function arcSave(){const H=g.history();if(!gid||!H.length||GM.imp)return;const k=gid+":"+H.length+":"+endT;if(k==savedKey)return;savedKey=k;
 const a=arcGet(),old=a.find(x=>x.id==gid),b=a.filter(x=>x.id!=gid),U=v=>v||undefined;
 b.unshift({id:gid,d:Date.now(),bot,me,res:endT=="You Won!"?"w":endT=="Draw!"?"d":"l",msg,mv:H,tc:GM.tcText||"",fen:g.start!=SFEN?g.start:undefined,v9:U(g.v9),cr:g.v9?g.cr0:undefined,pers:GM.pers!="bal"?GM.pers:undefined,lbl:U(GM.lbl),col:old?old.col:undefined,acc:old?old.acc:undefined,tr:GM.trainer?GM.trainer.name:undefined,pre:U(GM.pre)});arcPut(b)}
function archAcc(){if(!curArch||!RV)return;const a=arcGet(),e=a.find(x=>x.id==curArch);if(!e)return;e.acc=RV.S[e.me].acc;arcPut(a)}
function arcFen(e,i){const t=new Gm(e.fen||SFEN,{v9:e.v9,cr:e.cr});for(let k=0;k<i&&k<e.mv.length;k++)if(!t.move(e.mv[k]))break;return t}
function arcNames(e){if(e.imp)return{w:e.imp.w||"White",b:e.imp.b||"Black"};const L=LV[e.bot],bn=L?L[0]+" ("+L[1]+")":"Bot";return{w:e.me=="w"?P.name||"You":bn,b:e.me=="b"?P.name||"You":bn}}
function arcPgn(e){const d=new Date(e.d),N=arcNames(e),r=e.imp?e.imp.r||"*":e.res=="d"?"1/2-1/2":(e.res=="w")==(e.me=="w")?"1-0":"0-1",q=s=>String(s).replace(/"/g,"'");
 let p='[Event "'+q(e.imp?e.imp.ev||"Imported game":"MateIQ vs "+N[e.me=="w"?"b":"w"])+'"]\n[Site "'+q(e.imp&&e.imp.site||"MateIQ")+'"]\n[Date "'+d.getFullYear()+"."+String(d.getMonth()+1).padStart(2,"0")+"."+String(d.getDate()).padStart(2,"0")+'"]\n[White "'+q(N.w)+'"]\n[Black "'+q(N.b)+'"]\n[Result "'+r+'"]\n';
 if(e.tc)p+='[TimeControl "'+q(e.tc)+'"]\n';if(e.v9)p+='[Variant "Chess960"]\n';if(e.fen)p+='[SetUp "1"]\n[FEN "'+e.fen+'"]\n';p+="\n";
 const st=(e.fen||SFEN).split(" ");let n=+st[5]||1,b=st[1]=="b";e.mv.forEach((m,i)=>{if(!b)p+=n+". ";else if(i==0)p+=n+"... ";p+=m+" ";if(b)n++;b=!b});return p+r+"\n"}
function arcBoard(){const e=arcGet().find(x=>x.id==AR.sel);if(!e){$("abd").innerHTML="";return}
 const t=arcFen(e,AR.i),fl=e.me=="b",h0=t.history({verbose:true}),lm=h0[h0.length-1];
 $("abd").innerHTML=boardHTML({B:t.board(),flip:fl,lm:lm?{from:lm.from,to:lm.c9?lm.c9.kts:lm.to}:null,ck:ckSq(t)});if(AR.anim){doAnim(AR.anim,"abd",fl);AR.anim=null}}
function arcGo(i){const e=arcGet().find(x=>x.id==AR.sel);if(!e)return;i=Math.max(0,Math.min(e.mv.length,i));
 if(i==AR.i+1){const t=arcFen(e,AR.i),m=t.move(e.mv[AR.i]);if(m)AR.anim=mvAnim(m)}AR.i=i;arcBoard();arcMoves(e)}
function arcMoves(e){const el=$("amv");el.innerHTML=mlist(e.mv.map(s=>({san:s})),e.fen,AR.i,"data-ai");scrollCur(el)}
function arcInfo(e){const N=arcNames(e),o=e.me=="w"?"b":"w",L=LV[e.bot]||["Bot",0,0,0,0,"\u{1F916}"],R={w:["Won","#81b64c"],l:["Lost","#ca3431"],d:["Draw","#9a9a9a"],u:["Unknown","#9a9a9a"]}[e.res]||["",""];
 const top=e.imp?avHTML(o=="w"?"♔":"♚"):avHTML(L[5],"","bav"),bot2=e.imp?avHTML(e.me=="w"?"♔":"♚"):avHTML(P.av,P.img);
 $("aib").innerHTML='<div class="pl">'+top+'<div class="pi"><div class="pn"><b>'+esc(N[o])+"</b>"+(e.imp&&e.imp[o+"r"]?'<span class="rt">('+esc(e.imp[o+"r"])+")</span>":"")+(!e.imp&&LVX[e.bot]?flagHTML(LVX[e.bot][0]):"")+'</div><div class="cp">'+(o=="w"?"White":"Black")+"</div></div></div>";
 $("ait").innerHTML='<div class="pl">'+bot2+'<div class="pi"><div class="pn"><b>'+esc(N[e.me])+"</b>"+(e.imp&&e.imp[e.me+"r"]?'<span class="rt">('+esc(e.imp[e.me+"r"])+")</span>":"")+(!e.imp?flagHTML(P.flag):"")+'</div><div class="cp">'+(e.me=="w"?"White":"Black")+(e.imp?" · "+esc(e.imp.r||""):' · <span style="color:'+R[1]+'">'+R[0]+"</span>")+(e.acc?" · "+e.acc+"% accuracy":"")+"</div></div></div>"}
function arcPanel(){const a=arcGet(),f=AR.f,cols=colGet(),inCol=x=>!AR.col||x.col==AR.col,L=a.filter(x=>inCol(x)&&(f=="all"||x.res==f||(f=="imp"&&x.imp))),n=k=>a.filter(x=>inCol(x)&&x.res==k&&!x.imp).length,B={w:["W","#81b64c"],l:["L","#ca3431"],d:["D","#8b8b8b"],u:["?","#777"]};
 let h='<div class="hd"><span>\u{1F4DA}</span>Game Archive<button class="hbtn2" data-aa="imp" title="Import PGN">📥 Import</button></div><div class="sec"><div class="pzg" style="grid-template-columns:repeat(4,1fr)"><div><small>Games</small><b>'+a.filter(inCol).length+'</b></div><div><small>Wins</small><b style="color:#81b64c">'+n("w")+'</b></div><div><small>Draws</small><b>'+n("d")+'</b></div><div><small>Losses</small><b style="color:#ca3431">'+n("l")+'</b></div></div><div class="chips c0" style="margin-top:12px">'+[["all","All"],["w","Wins"],["d","Draws"],["l","Losses"],["imp","Imported"]].map(([k,l])=>'<button data-af="'+k+'" class="'+(f==k?"on":"")+'">'+l+"</button>").join("")+"</div>";
 h+='<div class="chips c0 cols"><button data-acol="" class="'+(!AR.col?"on":"")+'">🗂 All folders</button>'+cols.map(c=>'<button data-acol="'+esc(c)+'" class="'+(AR.col==c?"on":"")+'">📁 '+esc(c)+" <small>"+a.filter(x=>x.col==c).length+"</small></button>").join("")+'<button data-aa="newcol">＋ Folder</button></div>'+(AR.col?'<div class="ctl" style="padding:8px 0 0"><button data-aa="rencol">✎ Rename folder</button><button data-aa="delcol">🗑 Delete folder</button></div>':"")+"</div>";
 if(!a.length)h+='<div class="sec arce"><b>No games yet</b><small>Every finished game against a bot is saved here automatically, on this device. You can also import games from other sites as PGN.</small><button class="btn" data-aa="play">Play a bot</button><button class="btn btn2" data-aa="imp">📥 Import PGN</button></div>';
 else{h+='<div id="alist">'+(L.length?L.map(e=>{const Lv=LV[e.bot]||["Bot",0,0,0,0,"\u{1F916}"],d=new Date(e.d),N=arcNames(e),bb=e.imp?[e.imp.r=="1-0"?"1–0":e.imp.r=="0-1"?"0–1":e.imp.r=="1/2-1/2"?"½":"?","#5c6b7a"]:B[e.res]||B.u;
   return'<button class="arow'+(e.id==AR.sel?" on":"")+'" data-ag="'+e.id+'"><u style="background:'+bb[1]+'">'+bb[0]+'</u><span><b>'+(e.imp?"♟ "+esc(N.w)+" vs "+esc(N.b):Lv[5]+" "+Lv[0]+" ("+Lv[1]+")")+(e.col?' <i class="ftag">📁 '+esc(e.col)+"</i>":"")+"</b><small>"+d.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"})+(e.imp?"":" "+d.toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit"})+" · "+(e.me=="w"?"White":"Black"))+" · "+Math.ceil(e.mv.length/2)+" moves"+(e.v9?" · 960":e.fen?" · custom start":"")+(e.lbl&&!e.v9?" · "+esc(e.lbl):"")+(e.acc?" · "+e.acc+"%":"")+"</small></span></button>"}).join(""):'<div class="sec"><small class="mu">No games in this filter.</small></div>')+"</div>";
  const e=a.find(x=>x.id==AR.sel);
  if(e)h+='<div class="sec"><small class="mu" style="display:block;margin-bottom:8px">'+esc(e.msg||"")+'</small><button class="btn" data-aa="rev" style="margin:0">\u{1F41F} Review with Stockfish</button><div class="ctl" style="padding:10px 0 0"><button data-aa="ana">🔍 Analysis board</button><button data-aa="pgn">\u{1F4CB} Copy PGN</button><button data-aa="dl">⬇ PGN file</button><button data-aa="del">\u{1F5D1} Delete</button></div><label style="margin-top:10px">Folder</label><select data-amove>'+'<option value="">No folder</option>'+cols.map(c=>'<option'+(e.col==c?" selected":"")+">"+esc(c)+"</option>").join("")+"</select></div>";
  h+='<div class="sec"><button class="lnk" data-aa="clear" style="margin:0">Clear all games</button></div>'}
 $("aside2").innerHTML=h}
function arcSel(id){const e=arcGet().find(x=>x.id==id);AR.sel=e?id:null;AR.i=e?e.mv.length:0;$("aview").hidden=!e;$("aempty").hidden=!!e;if(e){arcInfo(e);arcBoard();arcMoves(e)}arcPanel()}
function arcOpen(){const a=arcGet();if(!a.find(x=>x.id==AR.sel))AR.sel=a[0]?a[0].id:null;arcSel(AR.sel)}
function arcApply(e){ecancel("bot");busy=false;if(AN){ecancel("rev");AN=null}
 g.reset(e.fen||SFEN,{v9:e.v9,cr:e.cr});for(const m of e.mv)if(!g.move(m))break;me=e.me;bc=e.me;if(e.bot>=0)bot=e.bot;tcOn=false;paused=false;CPM=[];
 GM={start:e.fen||SFEN,o:{},rated:false,hints:0,tb:0,trainer:null,imp:e.imp||null,pers:e.pers||"bal",lbl:e.lbl||"",v9:!!e.v9,pre:e.pre||0,rdelta:null,tcText:e.tc||""};
 over=true;endT=e.res=="w"?"You Won!":e.res=="l"?"You Lost":"Draw!";msg=e.msg||endT;const h=g.history({verbose:true}),z=h[h.length-1];last=z?{from:z.from,to:z.c9?z.c9.kts:z.to}:null;
 // A loaded game is shown in the game layout (not the bot-setup screen), so the review panel is visible.
 PH="play";gameStarted=false;
 RV=null;RVc=null;goHide=true;gid=null;curArch=e.id;hv=null;sel=null;legal=[];pmq=[];psel=null;$("app").classList.remove("rv");updOpening();render();review()}
function arcReview(){const e=arcGet().find(x=>x.id==AR.sel);if(!e)return;if(ready&&!over&&g.history().length>GM.pre&&!confirm("Reviewing this game ends your current game against "+oppName()+". Continue?"))return;if(ready){show("bots");arcApply(e)}else{arcPend=e;show("bots")}}
function parseDate(s){const m=/(\d{4})\.(\d{2})\.(\d{2})/.exec(s||"");if(!m)return null;const d=new Date(+m[1],+m[2]-1,+m[3]);return isNaN(d)?null:+d}
function pgnImport(txt){const parts=txt.replace(/\r/g,"").replace(/^﻿/,"").split(/\n(?=\s*\[Event\s)/).map(s=>s.trim()).filter(Boolean);let ok=0,bad=0;const a=arcGet(),now=Date.now();
 parts.forEach((pg,k)=>{const c=new Chess();let good=false;try{good=c.load_pgn(pg,{sloppy:true})}catch(e){}
  if(!good){try{good=c.load_pgn(pg.replace(/\{[^}]*\}/g,"").replace(/\$\d+/g,""),{sloppy:true})}catch(e){}}
  const mv=good?c.history():[];if(!mv.length){bad++;return}const H=c.header(),r=H.Result||"*",fen=H.FEN&&H.SetUp!="0"?H.FEN:undefined;
  a.unshift({id:now+k,d:parseDate(H.Date)||now,bot:-1,me:"w",res:r=="1-0"?"w":r=="0-1"?"l":r=="1/2-1/2"?"d":"u",msg:(H.White||"White")+" vs "+(H.Black||"Black")+" · "+r+(H.Termination?" · "+H.Termination:""),mv,fen,tc:H.TimeControl||"",col:AR.col||undefined,
   imp:{w:H.White||"White",b:H.Black||"Black",wr:H.WhiteElo||"",br:H.BlackElo||"",r,ev:H.Event||"",site:H.Site||""}});ok++});
 if(ok)arcPut(a);return{ok,bad}}
function arcImportDlg(){const o=document.createElement("div");o.className="zpop";
 o.innerHTML='<div class="zpc wide" role="dialog" aria-modal="true"><h2>📥 Import PGN</h2><p>Paste one or more games exported from another chess site, or choose a .pgn file. Imported games can be replayed, reviewed and analysed.</p><textarea id="pgnt" rows="9" placeholder="[Event &quot;Casual game&quot;]&#10;[White &quot;…&quot;]&#10;&#10;1. e4 e5 2. Nf3 …"></textarea><label class="upl" style="margin:8px 0">📄 Choose PGN file<input type="file" id="pgnf" accept=".pgn,.txt,text/plain" hidden></label><div id="pgnm" class="mu" style="min-height:18px;font-size:13px"></div><button class="btn" data-ip="go">Import</button><button class="btn btn2" data-ip="x">Cancel</button></div>';
 document.body.appendChild(o);const close=()=>{o.classList.add("out");setTimeout(()=>o.remove(),260)};
 o.querySelector("#pgnf").onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{o.querySelector("#pgnt").value=String(r.result).slice(0,2e6)};r.readAsText(f)};
 o.onclick=e=>{if(e.target==o)return close();const b=e.target.closest("[data-ip]");if(!b)return;if(b.dataset.ip=="x")return close();const t=o.querySelector("#pgnt").value.trim();if(!t){o.querySelector("#pgnm").textContent="Paste a PGN first.";return}
  const r=pgnImport(t);if(!r.ok){o.querySelector("#pgnm").textContent="Couldn't read any games from that text. Check that it is a standard PGN (Chess960 games aren't supported yet).";return}
  close();AR.f=AR.f=="all"||AR.f=="imp"?AR.f:"all";const a=arcGet();AR.sel=a[0]&&a[0].id;arcOpen();toast("Imported "+r.ok+" game"+(r.ok>1?"s":"")+(r.bad?" · "+r.bad+" skipped":""))}}
function toast(t){const d=document.createElement("div");d.className="toast";d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.classList.add("out"),2400);setTimeout(()=>d.remove(),2900)}
$("aside2").onclick=e=>{const f=e.target.closest("[data-af]");if(f){AR.f=f.dataset.af;return arcPanel()}
 const cl=e.target.closest("[data-acol]");if(cl){AR.col=cl.dataset.acol;return arcPanel()}
 const r=e.target.closest("[data-ag]");if(r)return arcSel(+r.dataset.ag);
 const b=e.target.closest("[data-aa]");if(!b)return;const k=b.dataset.aa,a=arcGet(),en=a.find(x=>x.id==AR.sel);
 if(k=="play")return show("bots");if(k=="rev")return arcReview();if(k=="imp")return arcImportDlg();
 if(k=="ana"&&en){show("analysis");return anaFromGame(en.fen||SFEN,en.mv,AR.i,[],en.v9)}
 if(k=="newcol"){const n=(prompt("Name of the new folder:")||"").trim().slice(0,30);if(!n)return;const c=colGet();if(!c.includes(n)){c.push(n);colPut(c)}AR.col=n;return arcPanel()}
 if(k=="rencol"&&AR.col){const n=(prompt("Rename folder:",AR.col)||"").trim().slice(0,30);if(!n||n==AR.col)return;const c=colGet().map(x=>x==AR.col?n:x);colPut([...new Set(c)]);a.forEach(x=>{if(x.col==AR.col)x.col=n});arcPut(a);AR.col=n;return arcPanel()}
 if(k=="delcol"&&AR.col){if(!confirm("Delete the folder “"+AR.col+"”? The games stay in your archive."))return;colPut(colGet().filter(x=>x!=AR.col));a.forEach(x=>{if(x.col==AR.col)delete x.col});arcPut(a);AR.col="";return arcPanel()}
 if(k=="pgn"&&en){const p=arcPgn(en),ok=()=>{b.textContent="✓ Copied"};try{navigator.clipboard.writeText(p).then(ok,()=>arcDl(en))}catch(_){arcDl(en)}return}
 if(k=="dl"&&en)return arcDl(en);
 if(k=="del"&&en){if(!confirm("Delete this game from your archive? This can't be undone."))return;arcPut(a.filter(x=>x.id!=en.id));AR.sel=null;return arcOpen()}
 if(k=="clear"){if(!confirm("Delete all "+a.length+" saved games? This can't be undone."))return;arcPut([]);AR.sel=null;return arcOpen()}};
$("aside2").onchange=e=>{if(e.target.matches("[data-amove]")){const a=arcGet(),en=a.find(x=>x.id==AR.sel);if(!en)return;en.col=e.target.value||undefined;arcPut(a);arcPanel()}};
function arcDl(e){const u=URL.createObjectURL(new Blob([arcPgn(e)],{type:"application/x-chess-pgn"})),l=document.createElement("a");l.href=u;l.download="MateIQ-game-"+e.id+".pgn";document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}
$("anav").onclick=e=>{const b=e.target.closest("[data-an]");if(!b)return;const k=b.dataset.an,en=arcGet().find(x=>x.id==AR.sel);if(!en)return;arcGo(k=="s"?0:k=="-"?AR.i-1:k=="+"?AR.i+1:en.mv.length)};
$("amv").onclick=e=>{const b=e.target.closest("[data-ai]");if(b)arcGo(+b.dataset.ai)};
addEventListener("keydown",e=>{if(vw!="archive"||!AR.sel||/INPUT|SELECT|TEXTAREA/.test((document.activeElement||{}).tagName||""))return;const en=arcGet().find(x=>x.id==AR.sel);if(e.key=="ArrowLeft"){arcGo(AR.i-1);e.preventDefault()}else if(e.key=="ArrowRight"){arcGo(AR.i+1);e.preventDefault()}else if(e.key=="Home"||e.key=="ArrowUp"){arcGo(0);e.preventDefault()}else if((e.key=="End"||e.key=="ArrowDown")&&en){arcGo(en.mv.length);e.preventDefault()}});
/* engine restart for review */
function mkW(){const b=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));const pre='self.__W="'+WASM+'";self.fetch=()=>Promise.resolve(new Response(Uint8Array.from(atob(self.__W),c=>c.charCodeAt(0)),{headers:{"Content-Type":"application/wasm"}}));\n';return new Worker(URL.createObjectURL(new Blob([pre,b(SFJS)],{type:"text/javascript"})))}
function engNoGo(){if(!fb)return;revQ=false;$("st").textContent="Stockfish couldn't start here. If this page is open inside an app preview, download it and open it in Chrome, Edge or Firefox, then press Game Review again."}
function engRetryOld(){try{if(W)W.terminate()}catch(e){}W=null;try{W=mkW();W.onerror=engNoGo;W.onmessage=e=>eng(typeof e.data=="string"?e.data:"");send("uci");setTimeout(engNoGo,45000)}catch(e){W=null;engNoGo()}}

/* ===== MateIQ Lite: built-in JS engine, used only when Stockfish can't run ===== */
function LiteEngine(){
 const F="abcdefgh",V={p:100,n:320,b:330,r:500,q:900,k:0},MATE=1e6;
 const PST={p:[0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
  n:[-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
  b:[-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
  r:[0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],
  q:[-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
  k:[-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20]};
 let B,T,C,EP,HM,nodes,dead,stopAt,mpv=1,listener=()=>{};
 const isq=(r,f)=>F[f]+(8-r);
 function load(fe){const p=fe.split(" ");B=p[0].split("/").map(row=>{const a=[];for(const ch of row){if(/\d/.test(ch))for(let i=0;i<+ch;i++)a.push(null);else a.push([ch.toLowerCase(),ch==ch.toUpperCase()?"w":"b"])}return a});T=p[1]||"w";const c=p[2]||"-";C={w:{k:c.includes("K"),q:c.includes("Q")},b:{k:c.includes("k"),q:c.includes("q")}};EP=p[3]&&p[3]!="-"?p[3]:null;HM=+p[4]||0}
 const on=(r,f)=>r>=0&&r<8&&f>=0&&f<8;
 function att(r,f,by){const pd=by=="w"?1:-1;for(const df of[-1,1]){const rr=r+pd,ff=f+df;if(on(rr,ff)){const x=B[rr][ff];if(x&&x[1]==by&&x[0]=="p")return 1}}
  for(const[dr,df]of NM){const rr=r+dr,ff=f+df;if(on(rr,ff)){const x=B[rr][ff];if(x&&x[1]==by&&x[0]=="n")return 1}}
  for(const[dr,df]of KM){const rr=r+dr,ff=f+df;if(on(rr,ff)){const x=B[rr][ff];if(x&&x[1]==by&&x[0]=="k")return 1}
   let a=r+dr,c=f+df;while(on(a,c)){const x=B[a][c];if(x){if(x[1]==by&&(x[0]=="q"||(x[0]=="r"&&(!dr||!df))||(x[0]=="b"&&dr&&df)))return 1;break}a+=dr;c+=df}}return 0}
 const NM=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]],KM=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]],RM=KM.slice(0,4),BM=KM.slice(4);
 function ksq(c){for(let r=0;r<8;r++)for(let f=0;f<8;f++){const x=B[r][f];if(x&&x[0]=="k"&&x[1]==c)return[r,f]}return null}
 function chk(c){const k=ksq(c);return k?att(k[0],k[1],c=="w"?"b":"w"):0}
 function gen(caps){const L=[],me=T,op=me=="w"?"b":"w";
  for(let r=0;r<8;r++)for(let f=0;f<8;f++){const x=B[r][f];if(!x||x[1]!=me)continue;const t=x[0];
   const add=(tr,tf,fl,pr)=>{const y=B[tr][tf],cap=y?y[0]:fl=="e"?"p":null;if(caps&&!cap&&!pr)return;if(pr){for(const p of caps?"q":"qrbn")L.push({fr:r,ff:f,tr,tf,fl,pr:p,cap,pc:t})}else L.push({fr:r,ff:f,tr,tf,fl,cap,pc:t})};
   if(t=="p"){const d=me=="w"?-1:1,st=me=="w"?6:1,last=me=="w"?0:7;
    if(on(r+d,f)&&!B[r+d][f]){add(r+d,f,"n",r+d==last);if(r==st&&!B[r+2*d][f]&&!caps)add(r+2*d,f,"b")}
    for(const df of[-1,1]){if(!on(r+d,f+df))continue;const y=B[r+d][f+df];if(y&&y[1]==op)add(r+d,f+df,"c",r+d==last);else if(EP==isq(r+d,f+df))add(r+d,f+df,"e")}}
   else if(t=="n"||t=="k"){for(const[dr,df]of t=="n"?NM:KM){const rr=r+dr,ff=f+df;if(!on(rr,ff))continue;const y=B[rr][ff];if(!y||y[1]==op)add(rr,ff,"c")}
    if(t=="k"&&!caps){const rr=me=="w"?7:0;if(r==rr&&f==4&&!att(r,f,op)){
     if(C[me].k&&!B[rr][5]&&!B[rr][6]&&B[rr][7]&&B[rr][7][0]=="r"&&!att(rr,5,op)&&!att(rr,6,op))add(rr,6,"k");
     if(C[me].q&&!B[rr][3]&&!B[rr][2]&&!B[rr][1]&&B[rr][0]&&B[rr][0][0]=="r"&&!att(rr,3,op)&&!att(rr,2,op))add(rr,2,"q")}}}
   else for(const[dr,df]of t=="r"?RM:t=="b"?BM:KM){let rr=r+dr,ff=f+df;while(on(rr,ff)){const y=B[rr][ff];if(!y)add(rr,ff,"n");else{if(y[1]==op)add(rr,ff,"c");break}rr+=dr;ff+=df}}}
  return L}
 function mk(m){const x=B[m.fr][m.ff],sv=[B[m.tr][m.tf],C.w.k,C.w.q,C.b.k,C.b.q,EP,HM,T,null];
  B[m.tr][m.tf]=m.pr?[m.pr,x[1]]:x;B[m.fr][m.ff]=null;
  if(m.fl=="e"){sv[8]=B[m.fr][m.tf];B[m.fr][m.tf]=null}
  if(m.fl=="k"){B[m.tr][5]=B[m.tr][7];B[m.tr][7]=null}if(m.fl=="q"){B[m.tr][3]=B[m.tr][0];B[m.tr][0]=null}
  if(x[0]=="k")C[x[1]]={k:0,q:0};
  const cs=(r,f)=>{if(r==7&&f==0)C.w.q=0;if(r==7&&f==7)C.w.k=0;if(r==0&&f==0)C.b.q=0;if(r==0&&f==7)C.b.k=0};cs(m.fr,m.ff);cs(m.tr,m.tf);
  EP=(x[0]=="p"&&Math.abs(m.fr-m.tr)==2)?isq((m.fr+m.tr)/2,m.ff):null;HM=(x[0]=="p"||m.cap)?0:HM+1;T=T=="w"?"b":"w";return sv}
 function un(m,sv){const x=B[m.tr][m.tf];B[m.fr][m.ff]=m.pr?["p",x[1]]:x;B[m.tr][m.tf]=sv[0];
  if(m.fl=="e")B[m.fr][m.tf]=sv[8];if(m.fl=="k"){B[m.tr][7]=B[m.tr][5];B[m.tr][5]=null}if(m.fl=="q"){B[m.tr][0]=B[m.tr][3];B[m.tr][3]=null}
  C={w:{k:sv[1],q:sv[2]},b:{k:sv[3],q:sv[4]}};EP=sv[5];HM=sv[6];T=sv[7]}
 function legal(caps){const me=T,o=[];for(const m of gen(caps)){const sv=mk(m);if(!chk(me))o.push(m);un(m,sv)}return o}
 function ev(){let s=0,bw=0,bb=0;for(let r=0;r<8;r++)for(let f=0;f<8;f++){const x=B[r][f];if(!x)continue;const i=x[1]=="w"?r*8+f:(7-r)*8+f,v=V[x[0]]+PST[x[0]][i];s+=x[1]=="w"?v:-v;if(x[0]=="b"){x[1]=="w"?bw++:bb++}}
  s+=(bw>=2?30:0)-(bb>=2?30:0);return T=="w"?s:-s}
 const ord=m=>(m.cap?10*V[m.cap]-V[m.pc]/10+1000:0)+(m.pr?800:0);
 function qs(a,b,d){nodes++;if((nodes&1023)==0&&Date.now()>stopAt)dead=1;const st=ev();if(st>=b)return st;if(st>a)a=st;if(d>6)return st;
  const L=legal(true).sort((x,y)=>ord(y)-ord(x));for(const m of L){const sv=mk(m),s=-qs(-b,-a,d+1);un(m,sv);if(dead)return a;if(s>=b)return s;if(s>a)a=s}return a}
 function ab(d,a,b,ply){if(dead)return 0;if(HM>=100)return 0;const inC=chk(T);if(inC)d++;if(d<=0)return qs(a,b,0);nodes++;if((nodes&1023)==0&&Date.now()>stopAt)dead=1;
  const L=legal(false);if(!L.length)return inC?-MATE+ply:0;L.sort((x,y)=>ord(y)-ord(x));let best=-MATE*2;
  for(const m of L){const sv=mk(m),s=-ab(d-1,-b,-a,ply+1);un(m,sv);if(dead)return best>-MATE*2?best:0;if(s>best)best=s;if(s>a)a=s;if(a>=b)break}return best}
 const uci=m=>F[m.ff]+(8-m.fr)+F[m.tf]+(8-m.tr)+(m.pr||"");
 function pvOf(m,d){const o=[uci(m)],st=[];let sv=mk(m);st.push([m,sv]);for(let i=1;i<Math.min(d,6);i++){const L=legal(false);if(!L.length)break;let bm=null,bs=-MATE*3;for(const x of L){const s2=mk(x),s=-qs(-MATE*2,MATE*2,0);un(x,s2);if(s>bs){bs=s;bm=x}}o.push(uci(bm));st.push([bm,mk(bm)])}
  for(let i=st.length-1;i>=0;i--)un(st[i][0],st[i][1]);return o}
 function go(ms){nodes=0;dead=0;const t0=Date.now();stopAt=t0+ms;const root=legal(false);
  if(!root.length){listener("info depth 0 score "+(chk(T)?"mate 0":"cp 0"));listener("bestmove (none)");return}
  let res=root.map(m=>({m,s:0}));
  for(let d=1;d<=8;d++){const cur=[];let a=-MATE*2,second=-MATE*2;res.sort((x,y)=>y.s-x.s);
   for(const r of res){const m=r.m,sv=mk(m);const lo=mpv>1?second:a;let s=-ab(d-1,-MATE*2,-lo+ (lo>-MATE?0:0),1);un(m,sv);if(dead)break;cur.push({m,s});if(s>a){second=a;a=s}else if(s>second)second=s}
   if(dead&&cur.length<2)break;const keep=new Set(cur.map(x=>x.m));res=cur.concat(res.filter(x=>!keep.has(x.m)).map(x=>({m:x.m,s:-MATE*2})));res.sort((x,y)=>y.s-x.s);
   for(let k=0;k<Math.min(mpv,res.length);k++){const r=res[k];if(r.s<=-MATE*2)continue;const sc=Math.abs(r.s)>MATE-500?"mate "+(r.s>0?Math.ceil((MATE-r.s)/2):-Math.ceil((MATE+r.s)/2)):"cp "+r.s;listener("info depth "+d+" multipv "+(k+1)+" score "+sc+" nodes "+nodes+" pv "+pvOf(r.m,d).join(" "))}
   if(dead||Date.now()-t0>ms*.55)break}
  listener("bestmove "+uci(res[0].m))}
 function setPos(cmd){let fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",mv=[];const i=cmd.indexOf(" moves ");if(cmd.startsWith("position fen "))fen=cmd.slice(13,i<0?undefined:i);if(i>=0)mv=cmd.slice(i+7).trim().split(/\s+/);load(fen);
  for(const u of mv){const m=legal(false).find(x=>uci(x)==u||uci(x)==u+"q");if(m)mk(m)}}
 const W={onmessage:null,onerror:null,lite:true,terminate(){},postMessage(c){setTimeout(()=>run(String(c).trim()),0)}};
 listener=l=>{W.onmessage&&W.onmessage({data:l})};
 function run(c){if(c=="uci"){listener("id name MateIQ Lite");listener("uciok")}else if(c=="isready")listener("readyok");
  else if(c.startsWith("setoption name MultiPV value"))mpv=Math.max(1,+c.split(" ").pop()||1);
  else if(c.startsWith("position"))setPos(c);
  else if(c.startsWith("go")){const mt=/movetime (\d+)/.exec(c),dp=/depth (\d+)/.exec(c);go(Math.min(1500,Math.max(250,mt?+mt[1]:dp?+dp[1]*120:800)))}}
 return W}

/* Stockfish on the main thread: used when the browser blocks background workers */
function MainSF(){
 const W={onmessage:null,onerror:null,main:true,q:[],terminate(){W.dead=1},postMessage(c){if(W.dead)return;if(W.cmd)W.cmd(String(c));else W.q.push(String(c))}};
 const out=l=>{if(!W.dead&&W.onmessage)W.onmessage({data:l})},fail=e=>{if(!W.dead&&W.onerror)W.onerror(e)};
 try{
  if(typeof WebAssembly!="object")throw new Error("no wasm");
  const sc=document.createElement("script");sc.textContent=new TextDecoder().decode(Uint8Array.from(atob(SFJS),c=>c.charCodeAt(0)));document.head.appendChild(sc);
  const fac=sc._exports;if(typeof fac!="function")throw new Error("no factory");
  const bin=Uint8Array.from(atob(WASM),c=>c.charCodeAt(0));
  fac({wasmBinary:bin,locateFile:f=>f,listener:l=>setTimeout(()=>out(l),0),instantiateWasm:(imp,cb)=>{WebAssembly.instantiate(bin,imp).then(r=>cb(r.instance,r.module)).catch(fail);return{}}}).then(M=>{
   const f=[],busy=()=>M._isSearching&&M._isSearching(),u=e=>M.ccall("command",null,["string"],[e],{async:/^go\b/.test(e)}),
   l=()=>{while(f.length&&!busy())u(f.shift())};
   M.onDoneSearching=()=>setTimeout(l,1);
   const ready=()=>{if(M._isReady&&!M._isReady())return setTimeout(ready,10);W.cmd=e=>{e=e.trim();if(/^(go|setoption)/.test(e))f.push(e);else u(e);l()};const q=W.q;W.q=[];q.forEach(W.cmd)};ready();
  }).catch(fail);
 }catch(e){setTimeout(()=>fail(e),0)}
 return W}

/* ===== engine chain: background Stockfish -> main-thread Stockfish -> MateIQ Lite ===== */
let engStage=-1,engTimer=null,engUp=false,engKind="";
function initEngine(){engTry(0)}
function engTry(n){if(n>2){fb=true;ready=true;engUp=false;E.cur=null;$("st").textContent="No engine available — bots will play random moves";if(pendStart){const o=pendStart;pendStart=null;newGame(o)}else if(!g.history().length)newGame();if(typeof anaEngineState=="function")anaEngineState();return}
 engStage=n;engUp=false;eRestart();clearTimeout(engTimer);const old=W;W=null;try{if(old)old.terminate()}catch(e){}
 const fail=()=>{if(engStage==n&&!engUp)engTry(n+1)};
 try{const w=n==0?mkW():n==1?MainSF():LiteEngine();W=w;engKind=["sf","sf-main","lite"][n];
  w.onerror=fail;w.onmessage=e=>{if(W===w)eng(typeof e.data=="string"?e.data:"")};send("uci");
  if(n<2)engTimer=setTimeout(fail,30000)}catch(e){setTimeout(fail,0)}}
function engNote(){return engKind=="lite"?"Using MateIQ Lite — Stockfish can’t run in this browser view, so reviews are less precise":""}
/* ===== puzzle solved popup ===== */
function zPop(title,sub){if(!CF.pzp)return;const o=document.createElement("div");o.className="zpop";
 o.innerHTML='<div class="zpc" role="dialog" aria-modal="true"><div class="zck"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23"/><path d="M15 27l7.5 7.5L38 19"/></svg>'+[0,1,2,3,4,5,6,7,8,9,10,11].map(i=>'<i style="--a:'+(i*30)+'deg;--d:'+(i%3*40)+'ms;--c:'+["#81b64c","#f7c631","#5c8bb0","#e58f2a"][i%4]+'"></i>').join("")+"</div><h2>"+title+"</h2><p>"+sub+'</p><button class="btn" data-zp="go">'+(Z.mode=="daily"?"Play rated puzzles":"Continue")+'</button><button class="btn btn2" data-zp="stop">Stop for now</button><small>You can turn this pop-up off in Settings.</small></div>';
 document.body.appendChild(o);const close=a=>{o.classList.add("out");setTimeout(()=>o.remove(),260);if(a=="go"){Z.mode=="daily"?zMode("rated"):Z.mode=="custom"?zNextCustom():zNextRated()}else if(a=="stop")show("home")};
 o.onclick=e=>{const b=e.target.closest("[data-zp]");if(b)close(b.dataset.zp)}}
