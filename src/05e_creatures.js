/* ===================== HORROR CREATURES — game model + UI (rules live in 05d_crcore.js) ===================== */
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
  const san=crSwapSan(pa.type,a,pb.type,b,this.c);
  const r={color:pa.color,from:a,to:b,piece:pa.type,flags:"s",san,swap:{ta:pa.type,tb:pb.type}};
  this.H.push({r,fen:before,efen:eb,cr:crb,after:this.c.fen(),eafter:this.efen()});this.K.push(this.key());return r}}

/* ===================== UI: setup, intro, panel, board effects (bot games) ===================== */
function creNew(choice){if(!choice||choice=="none")return null;const id=CRE[choice]?choice:CRE_IDS[Math.random()*CRE_IDS.length|0];
 return{id,seed:(Math.random()*4294967296)>>>0,random:!CRE[choice],rev:{w:3,b:3},ann:-1}}
function creSetupHTML(){if(typeof stFeat=="function"&&!stFeat("creatures"))return'<label>Horror creature</label><small class="hlp">Horror creatures are switched off right now.</small>';
 const v=GS.cre||"none",pick=v!="none"&&v!="random";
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
function creStart(o){const c=!o.trainer&&!o.fen&&!o.imp&&(typeof stFeat!="function"||stFeat("creatures"))?creNew(GS.cre=="pick"?"random":GS.cre):null;GM.cre=c;g.cre=c;g._fx=null;GM.swapMode=false;GM.swapSel=null;GM.revUntil=0;if(c)creIntro(c)}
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
 (fx.shadow||[]).forEach(s=>{const q=S(s);if(!q)return;q.classList.add("cr-sh");q.insertAdjacentHTML("beforeend",'<i class="crsh"></i>');if(fx.hideEnemy&&viewer){const pc=q.querySelector(".pc."+crOpp(viewer));if(pc)pc.classList.add("cr-hid")}});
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
