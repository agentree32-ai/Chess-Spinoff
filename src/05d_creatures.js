/* ===================== HORROR CREATURES =====================
   At most ONE creature per game (or none). Everything a creature does is a pure function of
   (creature, seed, game history), so a position always has exactly one creature state: the same
   for both players, the bot and the server.
   Rules shared by every creature:
   - Effects that restrict moves are switched off while the side to move is in check, and are
     ignored if they would leave no legal move at all. Checkmate and stalemate therefore stay
     exactly as in normal chess, and no creature can decide a game by itself.
   - Visual effects never change the real position, the move list or the legal moves. */

function crHash(seed,a,b){let h=(seed>>>0)^Math.imul((a|0)+0x632be5ab,0x9E3779B1)^Math.imul((b|0)+0x165667b1,0x85EBCA6B);
 h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);h^=h>>>16;return h>>>0}
const CR_SQ=[];for(let r=8;r>=1;r--)for(let f=0;f<8;f++)CR_SQ.push(FL[f]+r);
const crOpp=c=>c=="w"?"b":"w";
const CR_PN={p:"pawn",n:"knight",b:"bishop",r:"rook",q:"queen",k:"king"};
const crSide=c=>c=="w"?"White":"Black";
function crPieces(ch,c){const out=[];ch.board().forEach((row,r)=>row.forEach((x,f)=>{if(x&&(!c||x.color==c))out.push({sq:FL[f]+(8-r),type:x.type,color:x.color})}));return out}
// squares strictly between a and b on a straight or diagonal line ([] for knight jumps)
function crBetween(a,b){const fa=FL.indexOf(a[0]),ra=+a[1],fb=FL.indexOf(b[0]),rb=+b[1],df=Math.sign(fb-fa),dr=Math.sign(rb-ra);
 if(a==b||!(fa==fb||ra==rb||Math.abs(fb-fa)==Math.abs(rb-ra)))return[];const out=[];let f=fa+df,r=ra+dr;while(f!=fb||r!=rb){out.push(FL[f]+r);f+=df;r+=dr}return out}
function crPick(seed,a,list,n){const out=[];for(let i=0;out.length<n&&i<40&&list.length;i++){const s=list[crHash(seed,a,i)%list.length];if(!out.includes(s))out.push(s)}return out}

/* A context describes one moment of a game: ply = half-moves played so far. */
function crCtx(cre,ply,ch,H,getF,getRaw){let F=null,raw=null;
 return{id:cre.id,seed:cre.seed,ply,ch,H,F:i=>{F=F||getF();return F[i]},raw:()=>{raw=raw||getRaw();return raw}}}
const crAt=(x,i)=>new Chess(x.F(i));

const CRE={
 boiled:{n:"The Boiled One",ic:"📺",col:"#c0392b",tag:"Analog-horror interference that hides parts of the board.",
  rules:["Every 6 half-moves a broadcast interference covers 3 squares with static for 2 turns — one turn for each player.","Covered squares hide what stands on them. The pieces are still there and every move works normally. Kings are never covered and check is always shown.","Every 12 half-moves the signal drops out completely for a moment, so stay alert.","It never moves a piece or changes which moves are legal."],
  fx(x){const o={},p=x.ply;
   if(p>=6&&p%6<2){const e=p-p%6,st=crAt(x,e),ks=crPieces(st).filter(q=>q.type=="k").map(q=>q.sq),kn=crPieces(x.ch).filter(q=>q.type=="k").map(q=>q.sq);
    o.obscure=crPick(x.seed,e,CR_SQ.filter(s=>!ks.includes(s)),3).filter(s=>!kn.includes(s));
    o.status="📡 Interference: squares are covered by static "+(p%6==0?"for 2 turns":"for this turn");if(p%6==0)o.say="📺 The Boiled One’s broadcast covers part of the board"}
   else{const n=p<6?6-p:6-p%6;o.status="Next interference in "+n+" half-move"+(n==1?"":"s")}
   if(p>0&&p%12==0)o.event="blackout";return o}},
 swapper:{n:"The Swapper",ic:"🔀",col:"#8e44ad",tag:"Lets each player trade the places of two of their own pieces.",
  rules:["Each player gets 2 swaps. Instead of a normal move, you may swap the places of two of your own pieces.","Swaps are allowed from move 4 on, and at least 4 of your own moves must pass between two of your swaps.","Kings can’t be swapped, two pieces of the same type can’t be swapped, and a pawn can’t be put on the first or last rank.","You can’t swap while in check, and the swap must not leave your king in check. A swap may give check, or even checkmate.","A swapped rook loses its castling right. Bots never swap: in bot games the swaps are yours alone."],
  fx(x){return{}}},
 watcher:{n:"The Watcher",ic:"👁",col:"#d35400",tag:"Freezes one of your pieces with its stare.",
  rules:["Every 5 half-moves the Watcher opens its eye on the player to move and stares at one of their pieces (never the king). That piece can’t move this turn.","Because 5 is odd, the stare alternates between the players.","One half-move earlier a closed eye warns whose turn is next.","If you’re in check, or the watched piece holds all your legal moves, the Watcher blinks and nothing is frozen.","Which piece it picks comes from the game’s seed. It’s the same for both players and can’t be changed."],
  fx(x){const o={},p=x.ply,tm=x.ch.turn();
   if(p>=5&&p%5==0){if(x.ch.in_check()){o.status="👁 The Watcher blinks: you’re in check";return o}
    const raw=x.raw(),cand=[...new Set(raw.filter(m=>m.piece!="k").map(m=>m.from))].sort((a,b)=>CR_SQ.indexOf(a)-CR_SQ.indexOf(b));
    if(cand.length){const fr=cand[crHash(x.seed,p,1)%cand.length];
     if(raw.some(m=>m.from!=fr)){o.frozen=fr;o.block=m=>m.from!=fr;const t=x.ch.get(fr);
      o.status="👁 "+crSide(tm)+"’s "+CR_PN[t.type]+" on "+fr+" is frozen this turn";o.say="👁 The Watcher stares at "+crSide(tm)+"’s "+CR_PN[t.type]+" on "+fr}
     else o.status="👁 The Watcher blinks: that piece holds every legal move"}}
   else{const n=p<5?5-p:5-p%5;o.status="Next stare in "+n+" half-move"+(n==1?"":"s")+" · on "+crSide(n%2?crOpp(tm):tm)+"’s pieces";if(n==1)o.warn=1}
   return o}},
 mimic:{n:"The Mimic",ic:"🎭",col:"#16a085",tag:"Disguises pieces as other pieces. Remember what is what.",
  rules:["Every 8 half-moves the Mimic disguises 2 pieces of each player for 4 half-moves: they look like a different piece.","Disguised pieces shimmer, so you always know which ones are fake, but not what they really are.","Only the look changes. Every piece still moves, captures and gives check as what it really is, and selecting your own piece shows its real moves.","Each player has 3 reveals per game: press Reveal to see the true pieces for a few seconds."],
  fx(x){const o={},p=x.ply;
   if(p>=4&&(p-4)%8<4){const e=p-(p-4)%8,st=crAt(x,e);let tr=[];
    ["w","b"].forEach((c,ci)=>{const ps=crPieces(st,c).filter(q=>q.type!="k");crPick(x.seed,e*2+ci,ps.map(q=>q.sq),2).forEach((sq,i)=>{const q=ps.find(z=>z.sq==sq);
     const opts=["n","b","r","q","p"].filter(t=>t!=q.type&&!(t=="p"&&/[18]/.test(sq)));tr.push({sq,fake:opts[crHash(x.seed,e,10+ci*2+i)%opts.length]})})});
    for(let i=e;i<p;i++){const r=x.H[i];if(!r)break;tr=crTrack(tr,r)}
    o.disguise={};tr.forEach(t=>{const pc=x.ch.get(t.sq);if(pc&&pc.type!="k"&&!(t.fake=="p"&&/[18]/.test(t.sq)))o.disguise[t.sq]=t.fake});
    const left=4-(p-4)%8;o.status="🎭 "+Object.keys(o.disguise).length+" pieces are disguised for "+left+" more half-move"+(left==1?"":"s");if(p==e)o.say="🎭 The Mimic has disguised some pieces"}
   else{const n=p<4?4-p:8-(p-4)%8;o.status="Next disguise in "+n+" half-move"+(n==1?"":"s")}
   return o}},
 shadow:{n:"The Shadow",ic:"🌑",col:"#34495e",tag:"Darkness that hides enemy pieces and protects everything inside it.",
  rules:["Every 8 half-moves a shadow covers two files from rank 3 to rank 6 for 4 half-moves. One half-move earlier its outline appears.","Inside the shadow you can’t see your opponent’s pieces. Your own stay visible.","Nothing standing in the shadow can be captured.","If you’re in check, the shadow can’t protect anything, so you can always get out of check.","Legal-move dots still show where your pieces can really go, so a careful player can probe the dark."],
  fx(x){const o={},p=x.ply,zone=e=>{const f=1+crHash(x.seed,e,3)%5,z=[];for(let r=3;r<=6;r++){z.push(FL[f]+r);z.push(FL[f+1]+r)}return z};
   if(p>=2&&(p-2)%8<4){const e=p-(p-2)%8,z=zone(e);o.shadow=z;o.hideEnemy=1;
    o.block=m=>!(m.captured&&(z.includes(m.to)||(m.flags.indexOf("e")>=0&&z.includes(m.to[0]+m.from[1]))));
    const left=4-(p-2)%8;o.status="🌑 Shadow over "+z[0][0]+"–"+z[1][0]+" files: hidden enemies, no captures inside ("+left+" more half-move"+(left==1?"":"s")+")";if(p==e)o.say="🌑 The Shadow falls over the "+z[0][0]+" and "+z[1][0]+" files"}
   else{const n=p<2?2-p:8-(p-2)%8;if(n==1){o.gather=zone(p+1)}o.status="Next shadow in "+n+" half-move"+(n==1?"":"s")}
   return o}},
 glitch:{n:"The Glitch",ic:"👾",col:"#27ae60",tag:"A digital entity that corrupts squares and the board’s display.",
  rules:["Every 6 half-moves the Glitch corrupts 2 empty squares between ranks 3 and 6 for 3 half-moves.","No piece may move onto a corrupted square or slide through it. Knights can still jump over it.","If you’re in check, the corruption is switched off so you can always defend.","The board flickers and animations stutter. That’s only on screen: the real position and moves are never touched."],
  fx(x){const o={},p=x.ply;
   if(p>=3&&(p-3)%6<3){const e=p-(p-3)%6,st=crAt(x,e),fw=crPick(x.seed,e,CR_SQ.filter(s=>+s[1]>=3&&+s[1]<=6&&!st.get(s)),2);o.firewall=fw;o.glitch=1;
    o.block=m=>!(fw.includes(m.to)||crBetween(m.from,m.to).some(s=>fw.includes(s)));
    const left=3-(p-3)%6;o.status="👾 Corrupted: "+fw.join(" and ")+" ("+left+" more half-move"+(left==1?"":"s")+")";if(p==e){o.say="👾 The Glitch corrupted "+fw.join(" and ");o.event="glitch"}}
   else{const n=p<3?3-p:6-(p-3)%6;o.status="Next corruption in "+n+" half-move"+(n==1?"":"s")}
   return o}}};
const CRE_IDS=Object.keys(CRE);

// follow pieces through a move (used to keep a disguise on the same piece)
function crTrack(tr,r){const mv=(a,b)=>{tr=tr.filter(t=>t.sq!=b||a==b).map(t=>t.sq==a?Object.assign({},t,{sq:b}):t)};
 if(r.swap){return tr.map(t=>t.sq==r.from?Object.assign({},t,{sq:r.to}):t.sq==r.to?Object.assign({},t,{sq:r.from}):t)}
 if(r.c9){const c=r.c9,a=sqn(c.rf,c.row),b=sqn(c.rt,c.row);return tr.map(t=>t.sq==a?Object.assign({},t,{sq:b}):t)}
 if(r.flags&&r.flags.indexOf("e")>=0)tr=tr.filter(t=>t.sq!=r.to[0]+r.from[1]);
 mv(r.from,r.to);
 if(r.flags&&/[kq]/.test(r.flags)){const k=r.to[1],q=r.flags.indexOf("q")>=0;mv((q?"a":"h")+k,(q?"d":"f")+k)}
 return tr}

function creFx(x){const d=CRE[x.id];if(!d)return{};const o=d.fx(x)||{};if(o.block&&x.ch.in_check()){o.block=null;o.frozen=null;o.blockOff=1}return o}
function creFilter(all,fx){if(!fx.block||!all.some(fx.block))return null;return fx.block}   // null = no restriction right now

/* ---------- The Swapper: rules shared with the server ---------- */
const CR_SWAPS=2,CR_SWAP_FROM=6,CR_SWAP_GAP=8;
function crSwapInfo(x,c){let used=0,last=-1;x.H.forEach((r,i)=>{if(r.swap&&r.color==c){used++;last=i}});
 const left=CR_SWAPS-used;let why="";
 if(left<=0)why="No swaps left";else if(x.ply<CR_SWAP_FROM)why="Swaps unlock on move 4";else if(last>=0&&x.ply-last<CR_SWAP_GAP)why="Ready in "+Math.ceil((CR_SWAP_GAP-(x.ply-last))/2)+" of your moves";
 else if(x.ch.turn()!=c)why="Wait for your turn";else if(x.ch.in_check())why="Not while in check";
 return{left,ready:!why,why}}
function crSwapFen(fen,a,b){const t=new Chess(fen),pa=t.get(a),pb=t.get(b),c=pa.color;t.remove(a);t.remove(b);t.put(pa,b);t.put(pb,a);
 const p=t.fen().split(" ");let cs=fen.split(" ")[2];
 [a,b].forEach(s=>{const pc=s==a?pa:pb;if(pc.type!="r")return;const m={a1:"Q",h1:"K",a8:"q",h8:"k"}[s];if(m&&((c=="w")==(m==m.toUpperCase())))cs=cs.replace(m,"")});
 p[1]=crOpp(c);p[2]=cs||"-";p[3]="-";p[4]=pa.type=="p"||pb.type=="p"?"0":String(+p[4]+1);if(c=="b")p[5]=String(+p[5]+1);return p.join(" ")}
// returns an error message, or null when the swap a<->b is legal right now
function crSwapErr(x,a,b){const c=x.ch.turn(),inf=crSwapInfo(x,c);if(!inf.ready)return inf.why;
 const pa=x.ch.get(a),pb=x.ch.get(b);if(!pa||!pb||pa.color!=c||pb.color!=c)return"Pick two of your own pieces";
 if(pa.type=="k"||pb.type=="k")return"Kings can’t be swapped";if(pa.type==pb.type)return"Two "+CR_PN[pa.type]+"s can’t be swapped";
 if((pa.type=="p"&&/[18]/.test(b))||(pb.type=="p"&&/[18]/.test(a)))return"A pawn can’t go to the first or last rank";
 const p=crSwapFen(x.ch.fen(),a,b).split(" ");p[1]=c;const t=new Chess();if(!t.load(p.join(" ")))return"That swap isn’t possible";
 if(t.in_check())return"That swap would leave your king in check";return null}

/* ---------- game model integration (works for any Gm: bot games, archive replays) ---------- */
{const _moves=Gm.prototype.moves,_move=Gm.prototype.move,_reset=Gm.prototype.reset;
 Gm.prototype.reset=function(f,o){this.cre=null;this._fx=null;return _reset.call(this,f,o)};
 Gm.prototype.creCtx=function(){return crCtx(this.cre,this.H.length,this.c,this.H.map(h=>h.r),()=>this.fens(),()=>_moves.call(this,{verbose:true}))};
 Gm.prototype.creFx=function(){const k=this.H.length+" "+this.c.fen();if(!this._fx||this._fx.k!=k)this._fx={k,fx:creFx(this.creCtx())};return this._fx.fx};
 Gm.prototype.creBlock=function(){if(!this.cre)return null;return creFilter(_moves.call(this,{verbose:true}),this.creFx())};
 Gm.prototype.moves=function(o){const bl=this.creBlock();if(!bl)return _moves.call(this,o);o=o||{};
  const m=_moves.call(this,Object.assign({},o,{verbose:true})).filter(bl);return o.verbose||o.square?m:m.map(x=>x.san)};
 Gm.prototype.move=function(m,o){
  if(m&&(m.swap||(typeof m=="string"&&m.indexOf("⇄")>=0))){let a=m.from,b=m.to;if(typeof m=="string"){const q=m.match(/([a-h][1-8]).*⇄[A-Z]?([a-h][1-8])/);if(!q)return null;a=q[1];b=q[2]}return this.swapMove(a,b)}
  const bl=this.creBlock(),r=_move.call(this,m,o);if(r&&bl&&!bl(r)){this.undo();return null}return r};
 Gm.prototype.swapMove=function(a,b){if(this.cre&&crSwapErr(this.creCtx(),a,b))return null;
  const pa=this.c.get(a),pb=this.c.get(b);if(!pa||!pb||pa.color!=pb.color)return null;
  const before=this.c.fen(),eb=this.efen(),crb=this.cr?JSON.stringify(this.cr):null,nf=crSwapFen(before,a,b);if(!this.c.load(nf)){this.c.load(before);return null}
  if(this.v9){const c=pa.color,row=c=="w"?"1":"8";[[a,pa],[b,pb]].forEach(([s,pc])=>{if(pc.type=="r"&&s[1]==row){const f=FL.indexOf(s[0]);if(this.cr[c].k==f)this.cr[c].k=null;if(this.cr[c].q==f)this.cr[c].q=null}})}
  const L=t=>t=="p"?"":t.toUpperCase(),san=L(pa.type)+a+"⇄"+L(pb.type)+b+(this.c.in_checkmate()?"#":this.c.in_check()?"+":"");
  const r={color:pa.color,from:a,to:b,piece:pa.type,flags:"s",san,swap:{ta:pa.type,tb:pb.type}};
  this.H.push({r,fen:before,efen:eb,cr:crb,after:this.c.fen(),eafter:this.efen()});this.K.push(this.key());return r}}

/* ===================== UI: setup, intro, panel, board effects (bot games) ===================== */
function creNew(choice){if(!choice||choice=="none")return null;const id=CRE[choice]?choice:CRE_IDS[Math.random()*CRE_IDS.length|0];
 return{id,seed:(Math.random()*4294967296)>>>0,random:!CRE[choice],rev:{w:3,b:3},ann:-1}}
function creSetupHTML(){const v=GS.cre||"none",pick=v!="none"&&v!="random";
 const chip=(k,t)=>'<button data-crc="'+k+'" class="'+((k=="pick"?pick:v==k)?"on":"")+'">'+t+"</button>";
 let h='<label>Horror creature</label><div class="chips c0">'+chip("none","None")+chip("random","🎲 Random")+chip("pick","Choose…")+"</div>";
 if(v=="random")h+='<small class="hlp">One of the six creatures joins at random. You’ll see its rules before the first move.</small>';
 if(pick){h+='<div class="crg">'+CRE_IDS.map(id=>'<button data-crp="'+id+'" class="'+(v==id?"on":"")+'" style="--cc:'+CRE[id].col+'"><span>'+CRE[id].ic+"</span>"+CRE[id].n.replace("The ","")+"</button>").join("")+"</div>";
  const d=CRE[v];h+=d?'<div class="crd" style="--cc:'+d.col+'"><b>'+d.ic+" "+d.n+"</b><small>"+d.tag+'</small><ul class="crr">'+d.rules.map(x=>"<li>"+x+"</li>").join("")+"</ul></div>":'<small class="hlp">Pick a creature to read what it does.</small>'}
 return h}
$("setup").addEventListener("click",e=>{const b=e.target.closest("[data-crc],[data-crp]");if(!b)return;e.stopPropagation();
 if(b.dataset.crc)GS.cre=b.dataset.crc=="pick"?(CRE[GS.cre]?GS.cre:"pick"):b.dataset.crc;else GS.cre=b.dataset.crp;gsave();buildSetup()},true);
function creIntro(c){const d=CRE[c.id];if(!d)return;const o=document.createElement("div");o.className="zpop crpop";o.style.setProperty("--cc",d.col);
 o.innerHTML='<div class="zpc wide"><div class="crbig">'+d.ic+"</div><h2>"+(c.random?"A creature has joined: ":"")+d.n+'</h2><p class="mu">'+d.tag+'</p><ul class="crr">'+d.rules.map(x=>"<li>"+x+"</li>").join("")+'</ul><button class="btn">I’m ready</button></div>';
 o.onclick=e=>{if(e.target==o||e.target.closest(".btn"))o.remove()};document.body.appendChild(o)}
// called by newGame
function creStart(o){const c=!o.trainer&&!o.fen&&!o.imp?creNew(GS.cre=="pick"?"random":GS.cre):null;GM.cre=c;g.cre=c;g._fx=null;GM.swapMode=false;GM.swapSel=null;GM.revUntil=0;if(c)creIntro(c)}
// the creature state for what is on the board right now (live position, or a move being browsed)
function creNow(){if(!GM.cre||RV)return null;const i=hv==null?g.H.length:hv;if(i==g.H.length)return{x:g.creCtx(),fx:g.creFx(),live:true};
 const ch=new Chess(g.fens()[i]);return{x:crCtx(GM.cre,i,ch,g.H.slice(0,i).map(h=>h.r),()=>g.fens(),()=>ch.moves({verbose:true})),live:false,get fx(){return creFx(this.x)}}}
function creSwapOn(){return GM.cre&&GM.cre.id=="swapper"&&GM.swapMode&&!over&&hv==null&&myTurn()}
// board click hook (returns true when the click was used for a swap)
function creClick(s){if(!creSwapOn())return false;const x=g.creCtx();
 if(!GM.swapSel){const p=g.get(s);if(p&&p.color==me&&p.type!="k"){GM.swapSel=s;render()}else toast("Pick one of your own pieces (not the king) to swap");return true}
 if(s==GM.swapSel){GM.swapSel=null;render();return true}
 const err=crSwapErr(x,GM.swapSel,s);if(err){const p=g.get(s);if(p&&p.color==me&&p.type!="k"&&!crSwapErr(x,s,GM.swapSel)){GM.swapSel=s;render();return true}toast("🔀 "+err);return true}
 const a=GM.swapSel;GM.swapSel=null;GM.swapMode=false;doMove({swap:1,from:a,to:s});return true}
function crePanelHTML(){const n=creNow();if(!n)return"";const d=CRE[GM.cre.id],fx=n.fx;
 let h='<div class="crh" style="--cc:'+d.col+'"><span class="crbig sm">'+d.ic+"</span><div><b>"+d.n+"</b><small>"+(fx.status||"")+"</small></div></div>";
 if(d===CRE.swapper){const mi=crSwapInfo(n.x,me),oi=crSwapInfo(n.x,oc(me));
  h+='<div class="crrow"><span>Your swaps: <b>'+mi.left+"</b> · "+oppName()+": <b>"+oi.left+"</b></span>"+(n.live&&!over?'<button class="sbtn'+(GM.swapMode?" on":"")+'" data-cra="swap"'+(mi.ready?"":" disabled")+">"+(GM.swapMode?"Cancel swap":"🔀 Swap")+"</button>":"")+"</div>"+
   (GM.swapMode?'<small class="hlp">Click two of your pieces to swap them.</small>':mi.ready||over?"":'<small class="hlp">'+mi.why+"</small>")}
 if(d===CRE.mimic){const l=GM.cre.rev[me];h+='<div class="crrow"><span>Reveals left: <b>'+l+'</b></span><button class="sbtn" data-cra="reveal"'+(l>0&&fx.disguise&&Object.keys(fx.disguise).length&&!(GM.revUntil>Date.now())?"":" disabled")+">🔍 Reveal</button></div>"}
 return h+'<details class="crmore"><summary>Rules</summary><ul class="crr">'+d.rules.map(x=>"<li>"+x+"</li>").join("")+"</ul></details>"}
$("crp").addEventListener("click",e=>{const b=e.target.closest("[data-cra]");if(!b||!GM.cre)return;
 if(b.dataset.cra=="swap"){GM.swapMode=!GM.swapMode;GM.swapSel=null;sel=null;legal=[];render()}
 if(b.dataset.cra=="reveal"&&GM.cre.rev[me]>0){GM.cre.rev[me]--;GM.revUntil=Date.now()+3000;render();setTimeout(render,3050)}});
// decorate a freshly drawn board with the creature's effects
function creDecorate(el,fx,viewer,o){o=o||{};const S=s=>el.querySelector('[data-s="'+s+'"]');
 (fx.obscure||[]).forEach(s=>{const q=S(s);if(q){q.classList.add("cr-ob");q.insertAdjacentHTML("beforeend",'<i class="crst"></i>')}});
 (fx.shadow||[]).forEach(s=>{const q=S(s);if(!q)return;q.classList.add("cr-sh");q.insertAdjacentHTML("beforeend",'<i class="crsh"></i>');if(fx.hideEnemy){const pc=q.querySelector(".pc."+crOpp(viewer));if(pc)pc.classList.add("cr-hid")}});
 (fx.gather||[]).forEach(s=>{const q=S(s);if(q){q.classList.add("cr-ga");q.insertAdjacentHTML("beforeend",'<i class="crga"></i>')}});
 (fx.firewall||[]).forEach(s=>{const q=S(s);if(q){q.classList.add("cr-fw");q.insertAdjacentHTML("beforeend",'<i class="crfw"></i>')}});
 if(fx.frozen){const q=S(fx.frozen);if(q){q.classList.add("cr-fr");q.insertAdjacentHTML("beforeend",'<i class="creye">👁</i>')}}
 if(fx.disguise){const rev=o.reveal;Object.entries(fx.disguise).forEach(([s,t])=>{const q=S(s),u=q&&q.querySelector(".pc use");if(!u)return;u.closest(".pc").classList.add(rev?"cr-rv":"cr-mi");if(!rev)u.setAttribute("href","#"+CF.ps+"-"+t)})}
 if(o.swapSel){const q=S(o.swapSel);if(q)q.classList.add("cr-ss")}
 (o.swapOk||[]).forEach(s=>{const q=S(s);if(q)q.classList.add("cr-so")})}
function creEvent(el,ev){if(!ev||!el)return;el.classList.remove("cre-blackout","cre-glitch");void el.offsetWidth;el.classList.add("cre-"+ev);setTimeout(()=>el.classList.remove("cre-"+ev),1600)}
// called from render() right after the board is drawn
function creRender(){const bd=$("bd"),cp=$("crp");const n=creNow();bd.dataset.cre=n?GM.cre.id:"";if(!n){cp.innerHTML="";cp.hidden=true;return}
 cp.hidden=false;const fx=n.fx;let swapOk=null;
 if(creSwapOn()&&GM.swapSel){const x=g.creCtx();swapOk=crPieces(g.c,me).map(q=>q.sq).filter(s=>!crSwapErr(x,GM.swapSel,s))}
 creDecorate(bd,fx,me,{reveal:GM.revUntil>Date.now(),swapSel:creSwapOn()?GM.swapSel:null,swapOk});bd.classList.toggle("cre-gl",!!fx.glitch);
 if(n.live&&GM.cre.ann!=n.x.ply&&!over){GM.cre.ann=n.x.ply;if(fx.say){toast(fx.say);sfx("premove")}creEvent(bd,fx.event)}
 cp.innerHTML=crePanelHTML()}
