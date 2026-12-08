/* ===================== MateIQ core: game model, book, sound, engine jobs, shared board ===================== */
const SFEN="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",FL="abcdefgh";
const sqn=(f,r)=>FL[f]+(8-r);
const fenKey=f=>f.split(" ").slice(0,3).join(" ");
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};

/* ---------- Chess960 ---------- */
function c960(n){const a=Array(8).fill(null);let q=n;a[2*(q%4)+1]="b";q=Math.floor(q/4);a[2*(q%4)]="b";q=Math.floor(q/4);
 const em=()=>a.map((x,i)=>x?null:i).filter(x=>x!=null);a[em()[q%6]]="q";q=Math.floor(q/6);
 const K=[[0,1],[0,2],[0,3],[0,4],[1,2],[1,3],[1,4],[2,3],[2,4],[3,4]][q],e=em(),n1=e[K[0]],n2=e[K[1]];a[n1]="n";a[n2]="n";
 const r=em();a[r[0]]="r";a[r[1]]="k";a[r[2]]="r";return a.join("")}
function c960Fen(n){const a=c960(n);return a+"/pppppppp/8/8/8/8/PPPPPPPP/"+a.toUpperCase()+" w KQkq - 0 1"}
function rowArr(s){const a=[];for(const ch of s){if(/\d/.test(ch))for(let i=0;i<+ch;i++)a.push("");else a.push(ch)}return a}
function crFrom(pl,cf){const R=pl.split("/"),cr={w:{k:null,q:null},b:{k:null,q:null}};
 [["w",7,"K","R"],["b",0,"k","r"]].forEach(([c,ri,KK,RR])=>{const row=rowArr(R[ri]||""),kf=row.indexOf(KK);if(kf<0)return;const rooks=row.map((x,i)=>x==RR?i:-1).filter(i=>i>=0);
  for(const ch of cf||""){const up=c=="w"?ch==ch.toUpperCase()&&/[A-Z]/.test(ch):ch==ch.toLowerCase()&&/[a-z]/.test(ch);if(!up)continue;const L=ch.toLowerCase();
   if(L=="k"){const r=rooks.filter(i=>i>kf);if(r.length)cr[c].k=Math.max(...r)}else if(L=="q"){const r=rooks.filter(i=>i<kf);if(r.length)cr[c].q=Math.min(...r)}
   else{const f=FL.indexOf(L);if(f>=0&&rooks.includes(f))cr[c][f>kf?"k":"q"]=f}}});return cr}

/* ---------- Game model: chess.js plus Chess960 castling, own repetition tracking ---------- */
class Gm{
 constructor(f,o){this.reset(f,o)}
 reset(f,o){o=o||{};this.v9=!!o.v9;this.start=f||SFEN;this.c=new Chess();let fs=this.start;
  if(this.v9){const p=fs.split(" ");this.cr=o.cr?JSON.parse(JSON.stringify(o.cr)):crFrom(p[0],p[2]||"-");p[2]="-";fs=p.join(" ")}else this.cr=null;
  if(!this.c.load(fs)){this.c.reset();this.start=SFEN;this.v9=false;this.cr=null}
  this.cr0=this.cr?JSON.parse(JSON.stringify(this.cr)):null;this.sfen=this.c.fen();this.sefen=this.efen();this.H=[];this.K=[this.key()];return this}
 key(){return fenKey(this.efen())+" "+(this.c.fen().split(" ")[3])}
 fen(){return this.c.fen()}
 efen(){const f=this.c.fen();if(!this.v9)return f;const p=f.split(" "),cr=this.cr;let s="";
  if(cr.w.k!=null)s+=FL[cr.w.k].toUpperCase();if(cr.w.q!=null)s+=FL[cr.w.q].toUpperCase();if(cr.b.k!=null)s+=FL[cr.b.k];if(cr.b.q!=null)s+=FL[cr.b.q];p[2]=s||"-";return p.join(" ")}
 turn(){return this.c.turn()}get(s){return this.c.get(s)}board(){return this.c.board()}
 in_check(){return this.c.in_check()}in_checkmate(){return this.c.in_checkmate()}
 in_stalemate(){return!this.c.in_check()&&this.moves().length==0}
 insufficient_material(){return this.c.insufficient_material()}
 in_threefold_repetition(){const k=this.K[this.K.length-1];return this.K.filter(x=>x==k).length>=3}
 fifty(){return+(this.c.fen().split(" ")[4])>=100}
 in_draw(){return this.in_stalemate()||this.insufficient_material()||this.in_threefold_repetition()||this.fifty()}
 game_over(){return this.in_checkmate()||this.in_draw()}
 history(o){return o&&o.verbose?this.H.map(h=>h.r):this.H.map(h=>h.r.san)}
 fens(){return[this.sfen].concat(this.H.map(h=>h.after))}
 efens(){return[this.sefen].concat(this.H.map(h=>h.eafter))}
 moves(o){o=o||{};const q={verbose:true};if(o.square)q.square=o.square;let m=this.c.moves(q);
  if(this.v9){const cs=this.castles();if(o.square){const ks=cs.filter(x=>x.from==o.square);m=m.concat(ks);ks.forEach(x=>{if(x.c9.kts!=x.from&&x.c9.kts!=x.to&&!m.some(y=>y.to==x.c9.kts))m.push(Object.assign({},x,{to:x.c9.kts,alt:1}))})}else m=m.concat(cs)}
  return o.verbose||o.square?m:m.map(x=>x.san)}
 castles(){if(!this.v9)return[];const c=this.turn(),cr=this.cr[c],row=c=="w"?7:0,B=this.c.board(),out=[];if(cr.k==null&&cr.q==null)return out;
  const kf=B[row].findIndex(x=>x&&x.type=="k"&&x.color==c);if(kf<0||this.c.in_check())return out;
  for(const side of["k","q"]){const rf=cr[side];if(rf==null)continue;const rp=B[row][rf];if(!rp||rp.type!="r"||rp.color!=c)continue;
   const kt=side=="k"?6:2,rt=side=="k"?5:3,lo=Math.min(kf,kt,rf,rt),hi=Math.max(kf,kt,rf,rt);let ok=true;
   for(let f=lo;f<=hi;f++)if(f!=kf&&f!=rf&&B[row][f]){ok=false;break}if(!ok)continue;
   for(let f=Math.min(kf,kt);f<=Math.max(kf,kt);f++){const t=new Chess(this.c.fen());t.remove(sqn(kf,row));t.remove(sqn(rf,row));t.put({type:"k",color:c},sqn(f,row));if(t.in_check()){ok=false;break}}
   if(!ok)continue;const nf=this.castleFen(c,kf,rf,kt,rt),t=new Chess(nf);
   out.push({color:c,from:sqn(kf,row),to:sqn(rf,row),flags:side,piece:"k",san:(side=="k"?"O-O":"O-O-O")+(t.in_checkmate()?"#":t.in_check()?"+":""),c9:{kf,rf,kt,rt,row,side,kts:sqn(kt,row),nf}})}
  return out}
 castleFen(c,kf,rf,kt,rt){const row=c=="w"?7:0,t=new Chess(this.c.fen());t.remove(sqn(kf,row));t.remove(sqn(rf,row));t.put({type:"k",color:c},sqn(kt,row));t.put({type:"r",color:c},sqn(rt,row));
  const p=t.fen().split(" ");p[1]=c=="w"?"b":"w";p[2]="-";p[3]="-";p[4]=String(+p[4]+1);if(c=="b")p[5]=String(+p[5]+1);return p.join(" ")}
 move(m,o){if(m==null)return null;
  if(this.v9){const cs=this.castles();let hit=null;
   if(typeof m=="string"){const s=m.replace(/[+#!?]/g,"").replace(/0/g,"O");hit=cs.find(x=>x.san.replace(/[+#]/g,"")==s)}
   else hit=cs.find(x=>x.from==m.from&&(x.to==m.to||(x.c9.kts==m.to&&!this.c.moves({square:m.from,verbose:true}).some(y=>y.to==m.to))));
   if(hit){const before=this.c.fen(),eb=this.efen(),crb=JSON.stringify(this.cr);this.c.load(hit.c9.nf);this.cr[hit.color]={k:null,q:null};
    const r=Object.assign({},hit);this.H.push({r,fen:before,efen:eb,cr:crb,after:this.c.fen(),eafter:this.efen()});this.K.push(this.key());return r}}
  const before=this.c.fen(),eb=this.efen(),crb=this.cr?JSON.stringify(this.cr):null;let r;
  try{r=this.c.move(m,o||{sloppy:true})}catch(e){r=null}if(!r)return null;
  if(this.v9){const c=r.color,o2=c=="w"?"b":"w",row=c=="w"?7:0,orow=c=="w"?0:7;
   if(r.piece=="k")this.cr[c]={k:null,q:null};
   if(r.piece=="r"&&+r.from[1]==8-row){const f=FL.indexOf(r.from[0]);if(this.cr[c].k==f)this.cr[c].k=null;if(this.cr[c].q==f)this.cr[c].q=null}
   if(r.captured=="r"&&+r.to[1]==8-orow){const f=FL.indexOf(r.to[0]);if(this.cr[o2].k==f)this.cr[o2].k=null;if(this.cr[o2].q==f)this.cr[o2].q=null}}
  this.H.push({r,fen:before,efen:eb,cr:crb,after:this.c.fen(),eafter:this.efen()});this.K.push(this.key());return r}
 undo(){const h=this.H.pop();if(!h)return null;this.c.load(h.fen);if(h.cr)this.cr=JSON.parse(h.cr);this.K.pop();return h.r}
}

/* ---------- FIDE: can this side still deliver mate by any legal sequence? (timeout rule) ---------- */
function matInfo(B){const s={w:{p:0,n:0,b:0,r:0,q:0,bl:0,bd:0},b:{p:0,n:0,b:0,r:0,q:0,bl:0,bd:0}};
 B.forEach((row,r)=>row.forEach((x,f)=>{if(!x||x.type=="k")return;s[x.color][x.type]++;if(x.type=="b")s[x.color][(r+f)%2?"bd":"bl"]++}));return s}
function canMate(B,c){const s=matInfo(B),me=s[c],op=s[c=="w"?"b":"w"];
 if(me.p||me.r||me.q)return true;if(!me.n&&!me.b)return false;
 if(me.n&&me.b)return true;
 if(me.b){if(me.bl&&me.bd)return true;const oth=me.bl?"bd":"bl";return op.p>0||op.n>0||op[oth]>0}
 if(me.n>=2)return true;
 return op.p+op.n+op.b+op.r>0}

/* ---------- Handicap ---------- */
function handicapFen(fen,color,kind){if(!kind||kind=="none")return fen;const t=new Chess(),p=fen.split(" ");if(!t.load(fen))return fen;
 const row=color=="w"?"1":"8",prow=color=="w"?"2":"7",B=t.board(),ri=color=="w"?7:0;let sq=null;
 if(kind=="p")sq=t.get("f"+prow)&&t.get("f"+prow).type=="p"?"f"+prow:null;
 else{const ty={n:"n",r:"r",q:"q"}[kind];for(let f=0;f<8;f++){const x=B[ri][f];if(x&&x.type==ty&&x.color==color){sq=FL[f]+row;break}}}
 if(!sq)return fen;t.remove(sq);const q=t.fen().split(" ");let cf=p[2];
 if(kind=="r"){const kf=B[ri].findIndex(x=>x&&x.type=="k"&&x.color==color),f=FL.indexOf(sq[0]);const L=f<kf?"q":"k";cf=cf.replace(color=="w"?L.toUpperCase():L,"");
  cf=cf.split("").filter(ch=>!(ch.toLowerCase()==sq[0]&&(color=="w")==(ch==ch.toUpperCase()))).join("")||"-"}
 q[2]=cf;q[3]=p[3];return q.join(" ")}

/* ---------- FEN validation ---------- */
function fenCheck(f){f=(f||"").trim().replace(/\s+/g," ");if(!f)return"Enter a FEN string";const p=f.split(" ");while(p.length<6)p.push(p.length==1?"w":p.length==2?"-":p.length==3?"-":p.length==4?"0":"1");f=p.join(" ");
 const t=new Chess(),v=t.validate_fen(f);if(!v.valid)return v.error||"Invalid FEN";
 const pl=p[0];if((pl.match(/K/g)||[]).length!=1||(pl.match(/k/g)||[]).length!=1)return"Each side needs exactly one king";
 const rows=pl.split("/");if(/[pP]/.test(rows[0])||/[pP]/.test(rows[7]))return"Pawns can't stand on the first or last rank";
 t.load(f);const q=f.split(" ");q[1]=q[1]=="w"?"b":"w";q[3]="-";const t2=new Chess();if(t2.load(q.join(" "))&&t2.in_check())return"The side not to move is in check";
 return{fen:f}}

/* ---------- Opening book (ECO-style names) ---------- */
const BOOKSRC=`A00|Polish Opening|b4
A00|Grob Opening|g4
A00|Van 't Kruijs Opening|e3
A00|Mieses Opening|d3
A00|Hungarian Opening|g3
A00|Amar Opening|Nh3
A01|Nimzo-Larsen Attack|b3
A02|Bird's Opening|f4
A03|Bird's Opening: Dutch Variation|f4 d5
A02|Bird's Opening: From's Gambit|f4 e5
A04|Zukertort Opening|Nf3
A04|Zukertort: Sicilian Invitation|Nf3 c5
A05|Zukertort: Indian|Nf3 Nf6
A06|Réti Opening|Nf3 d5
A07|King's Indian Attack|Nf3 d5 g3
A09|Réti: Advance Variation|Nf3 d5 c4 d4
A10|English Opening|c4
A13|English: Agincourt Defense|c4 e6
A15|English: Anglo-Indian|c4 Nf6
A20|English: King's English|c4 e5
A22|English: Reversed Sicilian|c4 e5 Nc3 Nf6
A25|English: Closed|c4 e5 Nc3 Nc6 g3
A30|English: Symmetrical|c4 c5
A40|Queen's Pawn Game|d4
A40|Englund Gambit|d4 e5
A40|Horwitz Defense|d4 e6
A41|Old Indian Defense|d4 d6
A43|Old Benoni|d4 c5
A45|Indian Defense|d4 Nf6
A45|Trompowsky Attack|d4 Nf6 Bg5
A46|Indian: Knights Variation|d4 Nf6 Nf3
A46|London System|d4 Nf6 Bf4
A48|London System: Indian Setup|d4 Nf6 Nf3 g6 Bf4
A51|Budapest Gambit|d4 Nf6 c4 e5
A52|Budapest Gambit: Adler Variation|d4 Nf6 c4 e5 dxe5 Ng4 Nf3
A56|Benoni Defense|d4 Nf6 c4 c5
A57|Benko Gambit|d4 Nf6 c4 c5 d5 b5
A60|Modern Benoni|d4 Nf6 c4 c5 d5 e6
A80|Dutch Defense|d4 f5
A82|Dutch: Staunton Gambit|d4 f5 e4
A81|Dutch: Leningrad Variation|d4 f5 g3 Nf6 Bg2 g6
A84|Dutch: Classical|d4 f5 c4 Nf6 g3 e6
B00|Nimzowitsch Defense|e4 Nc6
B00|Owen's Defense|e4 b6
B00|St. George Defense|e4 a6
B01|Scandinavian Defense|e4 d5
B01|Scandinavian: Main Line|e4 d5 exd5 Qxd5 Nc3 Qa5
B01|Scandinavian: Modern Variation|e4 d5 exd5 Nf6
B01|Scandinavian: Portuguese Gambit|e4 d5 exd5 Nf6 d4 Bg4
B02|Alekhine's Defense|e4 Nf6
B03|Alekhine: Four Pawns Attack|e4 Nf6 e5 Nd5 d4 d6 c4 Nb6 f4
B04|Alekhine: Modern Variation|e4 Nf6 e5 Nd5 d4 d6 Nf3
B06|Modern Defense|e4 g6
B07|Pirc Defense|e4 d6 d4 Nf6 Nc3 g6
B09|Pirc: Austrian Attack|e4 d6 d4 Nf6 Nc3 g6 f4
B10|Caro-Kann Defense|e4 c6
B11|Caro-Kann: Two Knights Attack|e4 c6 Nc3 d5 Nf3
B12|Caro-Kann: Advance Variation|e4 c6 d4 d5 e5
B13|Caro-Kann: Exchange Variation|e4 c6 d4 d5 exd5 cxd5
B14|Caro-Kann: Panov Attack|e4 c6 d4 d5 exd5 cxd5 c4
B15|Caro-Kann: Main Line|e4 c6 d4 d5 Nc3 dxe4 Nxe4
B18|Caro-Kann: Classical Variation|e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5
B20|Sicilian Defense|e4 c5
B20|Sicilian: Wing Gambit|e4 c5 b4
B21|Sicilian: Smith-Morra Gambit|e4 c5 d4 cxd4 c3
B22|Sicilian: Alapin Variation|e4 c5 c3
B23|Sicilian: Closed|e4 c5 Nc3
B23|Sicilian: Grand Prix Attack|e4 c5 Nc3 Nc6 f4
B27|Sicilian: Hyperaccelerated Dragon|e4 c5 Nf3 g6
B30|Sicilian: Old Sicilian|e4 c5 Nf3 Nc6
B31|Sicilian: Rossolimo Variation|e4 c5 Nf3 Nc6 Bb5
B32|Sicilian: Open, Nc6|e4 c5 Nf3 Nc6 d4 cxd4 Nxd4
B33|Sicilian: Sveshnikov Variation|e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5
B35|Sicilian: Accelerated Dragon|e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6
B40|Sicilian: French Variation|e4 c5 Nf3 e6
B41|Sicilian: Kan Variation|e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6
B44|Sicilian: Taimanov Variation|e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6
B50|Sicilian: Modern Variations|e4 c5 Nf3 d6
B51|Sicilian: Moscow Variation|e4 c5 Nf3 d6 Bb5+
B54|Sicilian: Open|e4 c5 Nf3 d6 d4 cxd4 Nxd4
B56|Sicilian: Classical Variation|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6
B70|Sicilian: Dragon Variation|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6
B76|Sicilian: Dragon, Yugoslav Attack|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3
B80|Sicilian: Scheveningen Variation|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6
B90|Sicilian: Najdorf Variation|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6
B90|Sicilian: Najdorf, English Attack|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3
B92|Sicilian: Najdorf, Opocensky Variation|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2
B94|Sicilian: Najdorf, Main Line Bg5|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5
C00|French Defense|e4 e6
C00|French: King's Indian Attack|e4 e6 d3
C01|French: Exchange Variation|e4 e6 d4 d5 exd5 exd5
C02|French: Advance Variation|e4 e6 d4 d5 e5
C03|French: Tarrasch Variation|e4 e6 d4 d5 Nd2
C10|French: Rubinstein Variation|e4 e6 d4 d5 Nc3 dxe4
C11|French: Classical Variation|e4 e6 d4 d5 Nc3 Nf6
C11|French: Steinitz Variation|e4 e6 d4 d5 Nc3 Nf6 e5
C15|French: Winawer Variation|e4 e6 d4 d5 Nc3 Bb4
C20|King's Pawn Game|e4 e5
C20|Bongcloud Attack|e4 e5 Ke2
C21|Center Game|e4 e5 d4 exd4 Qxd4
C21|Danish Gambit|e4 e5 d4 exd4 c3
C23|Bishop's Opening|e4 e5 Bc4
C25|Vienna Game|e4 e5 Nc3
C29|Vienna Gambit|e4 e5 Nc3 Nf6 f4
C30|King's Gambit|e4 e5 f4
C30|King's Gambit Declined: Classical|e4 e5 f4 Bc5
C31|King's Gambit: Falkbeer Countergambit|e4 e5 f4 d5
C33|King's Gambit Accepted|e4 e5 f4 exf4
C40|King's Knight Opening|e4 e5 Nf3
C40|Latvian Gambit|e4 e5 Nf3 f5
C40|Elephant Gambit|e4 e5 Nf3 d5
C41|Philidor Defense|e4 e5 Nf3 d6
C42|Petrov's Defense|e4 e5 Nf3 Nf6
C42|Petrov: Classical Attack|e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4
C42|Stafford Gambit|e4 e5 Nf3 Nf6 Nxe5 Nc6
C44|King's Pawn: Ponziani Opening|e4 e5 Nf3 Nc6 c3
C44|Scotch Game|e4 e5 Nf3 Nc6 d4
C44|Scotch Gambit|e4 e5 Nf3 Nc6 d4 exd4 Bc4
C45|Scotch Game: Main Line|e4 e5 Nf3 Nc6 d4 exd4 Nxd4
C46|Three Knights Game|e4 e5 Nf3 Nc6 Nc3
C47|Four Knights Game|e4 e5 Nf3 Nc6 Nc3 Nf6
C47|Four Knights: Scotch Variation|e4 e5 Nf3 Nc6 Nc3 Nf6 d4
C48|Four Knights: Spanish Variation|e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5
C50|Italian Game|e4 e5 Nf3 Nc6 Bc4
C50|Italian: Hungarian Defense|e4 e5 Nf3 Nc6 Bc4 Be7
C50|Italian: Blackburne Shilling Gambit|e4 e5 Nf3 Nc6 Bc4 Nd4
C50|Italian: Giuoco Pianissimo|e4 e5 Nf3 Nc6 Bc4 Bc5 d3
C51|Evans Gambit|e4 e5 Nf3 Nc6 Bc4 Bc5 b4
C53|Italian: Giuoco Piano|e4 e5 Nf3 Nc6 Bc4 Bc5 c3
C55|Two Knights Defense|e4 e5 Nf3 Nc6 Bc4 Nf6
C55|Two Knights: Modern Bishop's Opening|e4 e5 Nf3 Nc6 Bc4 Nf6 d3
C57|Two Knights: Knight Attack|e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5
C57|Two Knights: Traxler Counterattack|e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 Bc5
C57|Two Knights: Fried Liver Attack|e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7
C60|Ruy Lopez|e4 e5 Nf3 Nc6 Bb5
C62|Ruy Lopez: Steinitz Defense|e4 e5 Nf3 Nc6 Bb5 d6
C63|Ruy Lopez: Schliemann Defense|e4 e5 Nf3 Nc6 Bb5 f5
C64|Ruy Lopez: Classical Variation|e4 e5 Nf3 Nc6 Bb5 Bc5
C65|Ruy Lopez: Berlin Defense|e4 e5 Nf3 Nc6 Bb5 Nf6
C67|Ruy Lopez: Berlin Endgame|e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8
C68|Ruy Lopez: Exchange Variation|e4 e5 Nf3 Nc6 Bb5 a6 Bxc6
C70|Ruy Lopez: Morphy Defense|e4 e5 Nf3 Nc6 Bb5 a6 Ba4
C78|Ruy Lopez: Morphy Defense, Main Line|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O
C80|Ruy Lopez: Open Variation|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4
C84|Ruy Lopez: Closed|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7
C88|Ruy Lopez: Closed, Main Line|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3
C89|Ruy Lopez: Marshall Attack|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5
D00|Queen's Pawn Game|d4 d5
D00|Blackmar-Diemer Gambit|d4 d5 e4
D00|London System|d4 d5 Bf4
D00|Jobava London System|d4 d5 Nc3 Nf6 Bf4
D01|Richter-Veresov Attack|d4 d5 Nc3 Nf6 Bg5
D02|London System: Main Line|d4 d5 Nf3 Nf6 Bf4
D03|Torre Attack|d4 Nf6 Nf3 e6 Bg5
D05|Colle System|d4 d5 Nf3 Nf6 e3
D06|Queen's Gambit|d4 d5 c4
D07|Queen's Gambit: Chigorin Defense|d4 d5 c4 Nc6
D08|Queen's Gambit: Albin Countergambit|d4 d5 c4 e5
D10|Slav Defense|d4 d5 c4 c6
D11|Slav: Modern Line|d4 d5 c4 c6 Nf3
D15|Slav: Main Line|d4 d5 c4 c6 Nf3 Nf6 Nc3
D17|Slav: Czech Variation|d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5
D43|Semi-Slav Defense|d4 d5 c4 c6 Nf3 Nf6 Nc3 e6
D47|Semi-Slav: Meran Variation|d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 dxc4 Bxc4 b5
D20|Queen's Gambit Accepted|d4 d5 c4 dxc4
D30|Queen's Gambit Declined|d4 d5 c4 e6
D32|Tarrasch Defense|d4 d5 c4 e6 Nc3 c5
D35|QGD: Exchange Variation|d4 d5 c4 e6 Nc3 Nf6 cxd5
D37|QGD: Three Knights|d4 d5 c4 e6 Nc3 Nf6 Nf3
D37|QGD: Harrwitz Attack|d4 d5 c4 e6 Nc3 Nf6 Nf3 Be7 Bf4
D53|QGD: Orthodox Defense|d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7
D80|Grünfeld Defense|d4 Nf6 c4 g6 Nc3 d5
D85|Grünfeld: Exchange Variation|d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3
E00|Catalan Opening|d4 Nf6 c4 e6 g3
E04|Catalan: Open Defense|d4 Nf6 c4 e6 g3 d5 Bg2 dxc4
E11|Bogo-Indian Defense|d4 Nf6 c4 e6 Nf3 Bb4+
E12|Queen's Indian Defense|d4 Nf6 c4 e6 Nf3 b6
E20|Nimzo-Indian Defense|d4 Nf6 c4 e6 Nc3 Bb4
E32|Nimzo-Indian: Classical Variation|d4 Nf6 c4 e6 Nc3 Bb4 Qc2
E40|Nimzo-Indian: Rubinstein Variation|d4 Nf6 c4 e6 Nc3 Bb4 e3
E60|King's Indian Defense|d4 Nf6 c4 g6
E61|King's Indian: Main Line|d4 Nf6 c4 g6 Nc3 Bg7
E62|King's Indian: Fianchetto Variation|d4 Nf6 c4 g6 Nf3 Bg7 g3
E70|King's Indian: Normal Variation|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6
E76|King's Indian: Four Pawns Attack|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4
E80|King's Indian: Sämisch Variation|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3
E90|King's Indian: Classical Variation|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2
E97|King's Indian: Mar del Plata|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7`;
let BK=null;
function bookInit(){if(BK)return BK;BK={list:[],map:new Map()};
 BOOKSRC.split("\n").forEach((ln,i)=>{const[eco,name,mv]=ln.split("|");const sans=mv.trim().split(/\s+/),t=new Chess(),keys=[fenKey(t.fen())],fens=[t.fen()];
  for(const s of sans){const r=t.move(s);if(!r){console.warn("book",name,s);return}keys.push(fenKey(t.fen()));fens.push(t.fen())}
  const e={i:BK.list.length,eco,name,sans,fen:t.fen(),key:keys[keys.length-1]};BK.list.push(e);
  keys.forEach((k,j)=>{let n=BK.map.get(k);if(!n){n={key:k,fen:fens[j],e:null,kids:new Map(),ply:j};BK.map.set(k,n)}
   if(j==keys.length-1&&(!n.e||n.e.sans.length<sans.length))n.e=e;
   if(j<sans.length){const nk=keys[j+1];if(!n.kids.has(sans[j]))n.kids.set(sans[j],nk)}})});
 return BK}
const bookNode=fen=>bookInit().map.get(fenKey(fen))||null;
function openingOf(fens){bookInit();let op=null,ply=0;for(let i=0;i<fens.length&&i<40;i++){const n=BK.map.get(fenKey(fens[i]));if(!n)continue;ply=i;if(n.e)op=n.e}
 return op?{eco:op.eco,name:op.name,ply,e:op}:null}
function bookKids(fen){const n=bookNode(fen);if(!n)return[];return[...n.kids.entries()].map(([san,k])=>{const c=BK.map.get(k),e=c&&c.e;return{san,key:k,fen:c&&c.fen,name:e?e.name:"",eco:e?e.eco:"",lines:BK.list.filter(x=>{const t=bookPathKeys(x);return t.includes(k)}).length}}).sort((a,b)=>b.lines-a.lines)}
const bpk=new Map();function bookPathKeys(e){if(bpk.has(e.i))return bpk.get(e.i);const t=new Chess(),a=[fenKey(t.fen())];e.sans.forEach(s=>{t.move(s);a.push(fenKey(t.fen()))});bpk.set(e.i,a);return a}

/* ---------- Sound packs (synthesised, no downloads) ---------- */
let SCX=null;
function actx(){try{SCX=SCX||new(window.AudioContext||window.webkitAudioContext)();if(SCX.state=="suspended")SCX.resume();return SCX}catch(e){return null}}
function sTone(a,t,f,d,ty,v,f2){const o=a.createOscillator(),g2=a.createGain();o.type=ty||"sine";o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);
 g2.gain.setValueAtTime(.0001,t);g2.gain.exponentialRampToValueAtTime(v,t+.006);g2.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g2);g2.connect(a.destination);o.start(t);o.stop(t+d+.02)}
let NBUF=null;
function sKnock(a,t,f,v,d){d=d||.09;if(!NBUF){NBUF=a.createBuffer(1,a.sampleRate*.2,a.sampleRate);const x=NBUF.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=(Math.random()*2-1)*Math.pow(1-i/x.length,3)}
 const s=a.createBufferSource(),bp=a.createBiquadFilter(),g2=a.createGain();s.buffer=NBUF;bp.type="bandpass";bp.frequency.value=f;bp.Q.value=4;
 g2.gain.setValueAtTime(v,t);g2.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(bp);bp.connect(g2);g2.connect(a.destination);s.start(t);s.stop(t+d+.02);
 sTone(a,t,f/5,d*.8,"sine",v*.5,f/9)}
/* Realistic piece placement: a wooden piece with a felt base set onto a wooden board.
   Short broadband transient + a few fast-decaying wood resonances (modal synthesis) + a soft low thump. */
let NB2=null;
function sPlace(a,t,v,pitch,bright){pitch=(pitch||1)*(0.94+Math.random()*.12);bright=bright==null?1:bright;
 if(!NB2){NB2=a.createBuffer(1,Math.floor(a.sampleRate*.12),a.sampleRate);const x=NB2.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1}
 const out=a.createGain();out.gain.value=v;const lp=a.createBiquadFilter();lp.type="lowpass";lp.frequency.value=5200*bright;lp.Q.value=.5;out.connect(lp);lp.connect(a.destination);
 /* contact transient */
 const n=a.createBufferSource(),hp=a.createBiquadFilter(),ng=a.createGain();n.buffer=NB2;hp.type="bandpass";hp.frequency.value=2600*pitch;hp.Q.value=.8;
 ng.gain.setValueAtTime(.0001,t);ng.gain.exponentialRampToValueAtTime(.9,t+.0015);ng.gain.exponentialRampToValueAtTime(.0001,t+.022);n.connect(hp);hp.connect(ng);ng.connect(out);n.start(t);n.stop(t+.05);
 /* wood body resonances */
 [[610,.075,1],[1130,.05,.55],[1790,.032,.32],[2650,.02,.2],[3900,.012,.1]].forEach(([f,d,gn])=>{const o=a.createOscillator(),g2=a.createGain();o.type="sine";o.frequency.setValueAtTime(f*pitch,t);o.frequency.exponentialRampToValueAtTime(f*pitch*.985,t+d);
  g2.gain.setValueAtTime(.0001,t);g2.gain.exponentialRampToValueAtTime(gn*.42,t+.0012);g2.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g2);g2.connect(out);o.start(t);o.stop(t+d+.02)});
 /* board thump */
 const th=a.createOscillator(),tg=a.createGain();th.type="sine";th.frequency.setValueAtTime(190*pitch,t);th.frequency.exponentialRampToValueAtTime(95*pitch,t+.07);
 tg.gain.setValueAtTime(.0001,t);tg.gain.exponentialRampToValueAtTime(.55,t+.003);tg.gain.exponentialRampToValueAtTime(.0001,t+.09);th.connect(tg);tg.connect(out);th.start(t);th.stop(t+.11)}const SPK={
 wood:{move:(a,t,v)=>sPlace(a,t,v,1),capture:(a,t,v)=>{sPlace(a,t,v*.55,1.35,.6);sPlace(a,t+.075,v*1.05,.95)},castle:(a,t,v)=>{sPlace(a,t,v,1);sPlace(a,t+.16,v*.85,.92)},
  check:(a,t,v)=>{sPlace(a,t,v*1.05,1);sTone(a,t+.03,1320,.16,"sine",v*.12)},promote:(a,t,v)=>{sPlace(a,t,v,1);sPlace(a,t+.12,v*.7,1.12,.7)}}, classic:{move:(a,t,v)=>sTone(a,t,330,.1,"triangle",v*.6),capture:(a,t,v)=>sTone(a,t,220,.12,"triangle",v*.7),castle:(a,t,v)=>{sTone(a,t,330,.08,"triangle",v*.6);sTone(a,t+.09,392,.1,"triangle",v*.6)},
  check:(a,t,v)=>sTone(a,t,520,.14,"triangle",v*.7),promote:(a,t,v)=>{sTone(a,t,440,.1,"triangle",v*.6);sTone(a,t+.1,660,.14,"triangle",v*.6)}},
 soft:{move:(a,t,v)=>sTone(a,t,520,.12,"sine",v*.45,480),capture:(a,t,v)=>sTone(a,t,380,.16,"sine",v*.55,300),castle:(a,t,v)=>{sTone(a,t,520,.1,"sine",v*.4);sTone(a,t+.1,620,.12,"sine",v*.4)},
  check:(a,t,v)=>{sTone(a,t,700,.2,"sine",v*.5);sTone(a,t,1050,.2,"sine",v*.2)},promote:(a,t,v)=>{sTone(a,t,523,.12,"sine",v*.4);sTone(a,t+.1,784,.2,"sine",v*.4)}},
 arcade:{move:(a,t,v)=>sTone(a,t,600,.06,"square",v*.25,900),capture:(a,t,v)=>sTone(a,t,300,.14,"square",v*.3,90),castle:(a,t,v)=>{sTone(a,t,500,.06,"square",v*.25);sTone(a,t+.07,750,.08,"square",v*.25)},
  check:(a,t,v)=>{sTone(a,t,900,.07,"square",v*.3);sTone(a,t+.08,900,.07,"square",v*.3)},promote:(a,t,v)=>{[523,659,784,1047].forEach((f,i)=>sTone(a,t+i*.06,f,.07,"square",v*.25))}}};
function sfx(ev){if(typeof CF=="undefined"||!CF.snd)return;{const mk=ev=="promote"?"move":ev;if(msOn(mk)&&msPlay(mk))return}const a=actx();if(!a)return;const t=a.currentTime+.01,v=Math.max(.05,Math.min(1,(CF.vol==null?70:CF.vol)/100))*.9,P=SPK[CF.sp]||SPK.wood;
 try{if(P[ev])return P[ev](a,t,v);
  if(ev=="start")return[392,523].forEach((f,i)=>sTone(a,t+i*.1,f,.16,"sine",v*.35));
  if(ev=="win")return[523,659,784,1047].forEach((f,i)=>sTone(a,t+i*.11,f,.3,"triangle",v*.4));
  if(ev=="lose")return[523,440,349].forEach((f,i)=>sTone(a,t+i*.14,f,.32,"triangle",v*.4));
  if(ev=="draw")return[523,523].forEach((f,i)=>sTone(a,t+i*.18,f,.25,"triangle",v*.35));
  if(ev=="low")return sTone(a,t,1200,.08,"sine",v*.35);
  if(ev=="premove")return sTone(a,t,880,.05,"sine",v*.25);
  if(ev=="illegal")return sTone(a,t,160,.12,"sawtooth",v*.2);
  if(ev=="ok")return[660,880].forEach((f,i)=>sTone(a,t+i*.08,f,.12,"sine",v*.35));
  if(ev=="bad")return sTone(a,t,220,.2,"sawtooth",v*.2,160)}catch(e){}}
function sfxMove(r,g2){if(!r)return;if(g2&&g2.in_checkmate&&g2.in_checkmate()&&msOn("mate"))return;const san=r.san||"";sfx(san.indexOf("#")>=0||(g2&&g2.game_over&&g2.game_over())?"check":san.indexOf("+")>=0?"check":/^O-O/.test(san)?"castle":r.promotion?"promote":r.captured?"capture":"move")}

/* ---------- My sounds: the player's own audio files, stored only in this browser ---------- */
const MSE=[["start","Game start"],["move","Move"],["capture","Capture"],["castle","Castle"],["stalemate","Stalemate / draw"],["check","Check"],["mate","Checkmate"],["over","Game over"]];
let MS=lsGet("msnd",{});const MSB={};
function msSave(){try{localStorage.setItem("msnd",JSON.stringify(MS));return true}catch(e){return false}}
function msLead(ab){const d=ab.getChannelData(0);let pk=0;for(let i=0;i<d.length;i++)pk=Math.max(pk,Math.abs(d[i]));const th=pk*.03;for(let i=0;i<d.length;i++)if(Math.abs(d[i])>th)return Math.max(0,i/ab.sampleRate-.004);return 0}
async function msBuf(k){if(MSB[k])return MSB[k];const a=actx();if(!a||!MS[k])return null;const ab=await a.decodeAudioData(await(await fetch(MS[k])).arrayBuffer());MSB[k]={b:ab,o:msLead(ab)};return MSB[k]}
function msOn(k){return typeof CF!="undefined"&&CF.snd&&CF.ms!==0&&!!MS[k]}
function msPlay(k){const a=actx();if(!a||!MS[k])return false;msBuf(k).then(x=>{if(!x)return;const s=a.createBufferSource(),gn=a.createGain();gn.gain.value=Math.max(.05,Math.min(1,(CF.vol==null?70:CF.vol)/100));s.buffer=x.b;s.connect(gn);gn.connect(a.destination);s.start(0,x.o)}).catch(e=>console.warn("sound",k,e));return true}
function sfxEnd(kind,res){if(msOn(kind)&&msPlay(kind))return;sfx(res=="w"?"win":res=="l"?"lose":"draw")}
function wavURL(x,sr){const n=x.length,b=new ArrayBuffer(44+n*2),v=new DataView(b),w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
 w(0,"RIFF");v.setUint32(4,36+n*2,true);w(8,"WAVE");w(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,"data");v.setUint32(40,n*2,true);
 for(let i=0;i<n;i++){const s=Math.max(-1,Math.min(1,x[i]));v.setInt16(44+i*2,s*32767,true)}let bin="";const u8=new Uint8Array(b);for(let i=0;i<u8.length;i+=8192)bin+=String.fromCharCode.apply(null,u8.subarray(i,i+8192));return"data:audio/wav;base64,"+btoa(bin)}
/* split one recording into clips at the silent gaps; returns how many were assigned */
async function msSplit(file){const a=actx();const ab=await a.decodeAudioData(await file.arrayBuffer()),sr=ab.sampleRate,x=new Float32Array(ab.length);
 for(let c=0;c<ab.numberOfChannels;c++){const dd=ab.getChannelData(c);for(let i=0;i<dd.length;i++)x[i]+=dd[i]/ab.numberOfChannels}
 const W=Math.round(sr*.01),rms=[];for(let i=0;i<x.length;i+=W){let s=0;const e=Math.min(i+W,x.length);for(let j=i;j<e;j++)s+=x[j]*x[j];rms.push(Math.sqrt(s/W))}
 const pk=Math.max(...rms),th=pk*.02,seg=[];let on=-1,q=0;rms.forEach((r,k)=>{if(r>th){if(on<0)on=k;q=0}else if(on>=0&&++q>=25){seg.push([on,k-q+1]);on=-1;q=0}});if(on>=0)seg.push([on,rms.length]);
 let n=0;seg.slice(0,MSE.length).forEach(([s0,s1],i)=>{const a0=Math.max(0,s0*W-Math.round(sr*.01)),a1=Math.min(x.length,s1*W+Math.round(sr*.12)),c=x.slice(a0,a1);let m=0;for(const v of c)m=Math.max(m,Math.abs(v));if(m>0)for(let j=0;j<c.length;j++)c[j]*=.9/m;
  const fo=Math.min(c.length,Math.round(sr*.02));for(let j=0;j<fo;j++)c[c.length-1-j]*=j/fo;const k=MSE[i][0];MS[k]=wavURL(c,sr);delete MSB[k];n++});return{n,found:seg.length}}
/* ---------- Engine job scheduler (one engine, many users) ---------- */
const E={cur:null,q:[]};
function ejob(j){j.pri=j.pri||1;E.q=E.q.filter(x=>x.kind!=j.kind);E.q.push(j);const c=E.cur;
 if(c&&!c.stopSent){if(c.kind==j.kind){c.cancel=true;c.stopSent=true;send("stop")}else if(j.pri>c.pri){c.pre=true;c.stopSent=true;send("stop")}}
 epump();return j}
function ecancel(kind){E.q=E.q.filter(x=>x.kind!=kind);const c=E.cur;if(c&&c.kind==kind){c.cancel=true;if(!c.stopSent){c.stopSent=true;send("stop")}}}
function ebusy(kind){return(E.cur&&E.cur.kind==kind&&!E.cur.cancel)||E.q.some(x=>x.kind==kind)}
function epump(){if(E.cur||!engUp||!W||!E.q.length)return;E.q.sort((a,b)=>b.pri-a.pri);const j=E.q.shift(),o=j.opts||{};E.cur=j;j.lines={};j.stopSent=false;j.pre=false;
 if(!W.lite){send("setoption name UCI_Chess960 value "+(o.c960?"true":"false"))}
 send("setoption name MultiPV value "+(o.mpv||1));send("setoption name UCI_LimitStrength value "+(o.elo?"true":"false"));if(o.elo)send("setoption name UCI_Elo value "+o.elo);
 send("setoption name Skill Level value "+(o.skill==null?20:o.skill));if(o.ng)send("ucinewgame");
 let pf=j.fen;if(W.lite&&o.c960){const p=pf.split(" ");p[2]="-";pf=p.join(" ")}send("position fen "+pf);send("go "+(j.go||"depth 14"))}
function parseInfo(l){const m=l.match(/multipv (\d+)/),s=l.match(/score (cp|mate) (-?\d+)/);if(!s)return null;const d=l.match(/ depth (\d+)/),p=l.match(/ pv (.+)$/);
 return{k:m?+m[1]:1,cp:s[1]=="cp"?+s[2]:(+s[2]>0?1e4-+s[2]:-1e4-+s[2]),mate:s[1]=="mate"?+s[2]:null,d:d?+d[1]:0,pv:p?p[1].trim().split(" "):null}}
function eline(l){const j=E.cur;if(!j)return;
 if(l.startsWith("info")){if(j.cancel||j.pre)return;const x=parseInfo(l);if(!x||!x.pv)return;if(/ lowerbound| upperbound/.test(l)&&j.lines[x.k])return;j.lines[x.k]=x;if(j.onInfo)try{j.onInfo(j,x)}catch(e){console.error(e)}}
 else if(l.startsWith("bestmove")){E.cur=null;const bm=l.split(" ")[1];
  if(j.cancel){}else if(j.pre){if(!E.q.some(x=>x.kind==j.kind)){j.pre=false;j.stopSent=false;E.q.push(j)}}
  else if(j.onDone)try{j.onDone(bm&&bm!="(none)"?bm:null,j)}catch(e){console.error(e)}
  epump()}}
function eRestart(){const c=E.cur;E.cur=null;if(c&&!c.cancel&&!E.q.some(x=>x.kind==c.kind)){c.pre=false;c.stopSent=false;E.q.unshift(c)}}

/* ---------- Shared board drawing ---------- */
function coordHTML(r,f,R,F,sq){const m=typeof CF=="undefined"?1:CF.co;if(!m)return"";if(m==3)return'<i class="ca">'+sq+"</i>";
 return(f==0?'<i class="r">'+(8-R)+"</i>":"")+(r==7?'<i class="fl">'+FL[F]+"</i>":"")}
/* o: {B, flip, lm, sel, dots:[{to,cap}], pm:[sq], hl:{sq:color}, ck:sq, badge:{sq,bg,t}, hide:true, ht:[sq], hint:[sq]} */
function boardHTML(o){const B=o.B,fl=o.flip;let h="";const dots=o.dots||[],pm=o.pm||[],hl=o.hl||{},ht=o.ht||[];
 for(let r=0;r<8;r++)for(let f=0;f<8;f++){const R=fl?7-r:r,F=fl?7-f:f,sq=FL[F]+(8-R),p=B[R][F];let c="sq "+((R+F)%2?"d":"l");
  if(o.lm&&sq==o.lm.from)c+=" lmf";if(o.lm&&sq==o.lm.to)c+=" lm";if(o.sel==sq)c+=" sl";if(pm.includes(sq))c+=" pmq";if(ht.includes(sq))c+=" ht";if(o.ck==sq)c+=" ck";
  const dt=dots.find(m=>m.to==sq),cc=hl[sq];
  h+='<div class="'+c+'" data-s="'+sq+'">'+coordHTML(r,f,R,F,sq)+(cc?'<b class="hc" style="--hc:'+cc+'"></b>':"")+(dt?'<u class="'+(p?"x":"")+'"></u>':"")+(p&&!o.hide?pcs(p.color,p.type,"pc"):"")+(o.badge&&o.badge.sq==sq?'<em class="bdg" style="background:'+o.badge.bg+'">'+o.badge.t+"</em>":"")+"</div>"}
 return h}
function ckSq(ch){try{if(!ch.in_check())return null;const B=ch.board(),t=ch.turn();for(let r=0;r<8;r++)for(let f=0;f<8;f++){const x=B[r][f];if(x&&x.type=="k"&&x.color==t)return FL[f]+(8-r)}}catch(e){}return null}
/* arrows: [{u:"e2e4",c:"#hex",o:.85,w:.22}] */
function arrowSVG(L,flip){if(!L||!L.length)return"";const P=s=>{const f=FL.indexOf(s[0]),r=+s[1];return[(flip?7-f:f)+.5,(flip?r-1:8-r)+.5]};
 let h='<svg class="arw" viewBox="0 0 8 8">';
 L.forEach(a=>{if(!a.u||a.u.length<4)return;const[ax,ay]=P(a.u),[cx,cy]=P(a.u.slice(2,4)),dx=Math.round(Math.abs(cx-ax)),dy=Math.round(Math.abs(cy-ay));let pt=[[ax,ay],[cx,cy]];
  if(dx*dy==2)pt=[[ax,ay],Math.abs(cy-ay)>Math.abs(cx-ax)?[ax,cy]:[cx,ay],[cx,cy]];
  const e=pt[pt.length-1],q=pt[pt.length-2],n=Math.hypot(e[0]-q[0],e[1]-q[1]);if(!n)return;const x=(e[0]-q[0])/n,y=(e[1]-q[1])/n,w=a.w||.2,hx=e[0]-x*.36,hy=e[1]-y*.36;pt[pt.length-1]=[hx,hy];
  const op=a.o||.82;h+='<polyline points="'+pt.map(p=>p.join(",")).join(" ")+'" fill="none" stroke="'+a.c+'" stroke-width="'+w+'" stroke-opacity="'+op+'" stroke-linecap="round" stroke-linejoin="round"/><polygon points="'+e[0]+","+e[1]+" "+(hx-y*w*1.3)+","+(hy+x*w*1.3)+" "+(hx+y*w*1.3)+","+(hy-x*w*1.3)+'" fill="'+a.c+'" fill-opacity="'+op+'"/>'});
 return h+"</svg>"}
const DCOL=e=>e.shiftKey?"#4caf50":e.ctrlKey||e.metaKey?"#e04848":e.altKey?"#3d8bfd":"#ffaa00";
/* Pointer handling for any board: click-click, drag & drop, right-drag arrows/circles.
   H={click(sq), drop(from,to), canDrag(sq), draw:{a:[],c:{}} , redraw(), clearDraw()} */
function attachBoard(el,H){let ds=null,dg=null;
 el.addEventListener("contextmenu",e=>e.preventDefault());
 el.addEventListener("pointerdown",e=>{if(e.target.closest(".promo,[data-a],[data-pa],button"))return;const q=e.target.closest(".sq");if(!q)return;const s=q.dataset.s;
  if(e.button==2){ds={s,col:DCOL(e)};return}if(e.button!=0)return;
  if(H.draw&&(H.draw.a.length||Object.keys(H.draw.c).length)){H.draw.a=[];H.draw.c={};if(H.redraw)H.redraw()} // one left-click wipes the drawn arrows/circles, even when the click itself changes nothing else
  H.click(s);
  if(H.canDrag&&H.canDrag(s)){const pc=el.querySelector('[data-s="'+s+'"] .pc');if(!pc)return;const r=pc.getBoundingClientRect();
   dg={s,pc,x0:e.clientX,y0:e.clientY,cx:r.left+r.width/2,cy:r.top+r.height/2,on:false,hov:null};e.preventDefault()}});
 const mv=e=>{if(!dg)return;const dx=e.clientX-dg.x0,dy=e.clientY-dg.y0;if(!dg.on&&Math.hypot(dx,dy)<4)return;
  if(!dg.on){dg.on=true;dg.pc=el.querySelector('[data-s="'+dg.s+'"] .pc')||dg.pc;dg.pc.classList.add("drg")}
  dg.pc.style.transform="translate("+(e.clientX-dg.cx)+"px,"+(e.clientY-dg.cy)+"px) scale(1.08)";
  const t=document.elementFromPoint(e.clientX,e.clientY),q=t&&t.closest&&t.closest(".sq"),hs=q&&el.contains(q)?q:null;
  if(hs!==dg.hov){if(dg.hov)dg.hov.classList.remove("hov");if(hs)hs.classList.add("hov");dg.hov=hs}};
 const up=e=>{if(ds&&e.button==2){const t=document.elementFromPoint(e.clientX,e.clientY),q=t&&t.closest&&t.closest(".sq");const s=q&&el.contains(q)?q.dataset.s:null;
   if(s&&H.draw){const D=H.draw;if(s==ds.s){D.c[s]=D.c[s]==ds.col?undefined:ds.col;if(!D.c[s])delete D.c[s]}else{const k=ds.s+s,i=D.a.findIndex(x=>x.u==k);if(i>=0&&D.a[i].c==ds.col)D.a.splice(i,1);else{if(i>=0)D.a.splice(i,1);D.a.push({u:k,c:ds.col})}}H.redraw&&H.redraw()}
   ds=null;return}
  if(!dg)return;const d=dg;dg=null;if(d.hov)d.hov.classList.remove("hov");if(!d.on)return;
  const t=document.elementFromPoint(e.clientX,e.clientY),q=t&&t.closest&&t.closest(".sq"),s=q&&el.contains(q)?q.dataset.s:null;
  d.pc.classList.remove("drg");d.pc.style.transform="";
  if(s&&s!=d.s)H.drop(d.s,s);};
 addEventListener("pointermove",mv);addEventListener("pointerup",up);addEventListener("pointercancel",()=>{if(dg&&dg.pc){dg.pc.classList.remove("drg");dg.pc.style.transform=""}dg=null;ds=null})}
/* Polished promotion chooser anchored on the promotion file */
function promoPick(bd,to,color,flip,cb){const old=bd.querySelector(".promo");if(old)old.remove();const f=FL.indexOf(to[0]),x=flip?7-f:f,top=(to[1]=="8")!=flip;
 const o=document.createElement("div");o.className="promo";o.innerHTML='<div class="pcol" style="left:'+(x*12.5)+"%;"+(top?"top:0":"bottom:0;flex-direction:column-reverse")+'">'+["q","n","r","b"].map(t=>'<button data-pp="'+t+'" title="'+{q:"Queen",n:"Knight",r:"Rook",b:"Bishop"}[t]+'">'+pcs(color,t,"pc")+"</button>").join("")+'<button data-pp="x" class="px" title="Cancel">✕</button></div>';
 const done=v=>{o.remove();cb(v)};o.addEventListener("pointerdown",e=>{e.stopPropagation();const b=e.target.closest("[data-pp]");if(b){e.preventDefault();done(b.dataset.pp=="x"?null:b.dataset.pp)}else done(null)});bd.appendChild(o)}

/* ---------- Move list helper (handles games that start with Black to move) ---------- */
function mlist(items,startFen,cur,attr,deco){const p=(startFen||SFEN).split(" ");let n=+p[5]||1,bl=p[1]=="b",h="",i=0;
 const cell=(it,j)=>'<b '+attr+'="'+(j+1)+'" class="hb'+(cur==j+1?" hs":"")+'">'+(deco?deco(it,j):"")+esc(it.san)+"</b>";
 if(bl&&items.length){h+='<div class="row"><span>'+n+'.</span><b class="mu">…</b>'+cell(items[0],0)+"</div>";n++;i=1}
 for(;i<items.length;i+=2){h+='<div class="row"><span>'+n+".</span>"+cell(items[i],i)+(items[i+1]?cell(items[i+1],i+1):"<b></b>")+"</div>";n++}return h}
function scrollCur(box){const cu=box&&box.querySelector(".hs");if(!cu)return box&&(box.scrollTop=box.scrollHeight);const t=cu.offsetTop-box.offsetTop,b=t+cu.offsetHeight;
 if(t<box.scrollTop+8)box.scrollTo({top:Math.max(0,t-40),behavior:"smooth"});else if(b>box.scrollTop+box.clientHeight-8)box.scrollTo({top:b-box.clientHeight+40,behavior:"smooth"})}
const fmtEv=cp=>{if(cp==null)return"–";const a=Math.abs(cp);return a>=9000?(cp>0?"":"-")+"M"+Math.max(1,Math.round(1e4-a)):(cp>0?"+":"")+(cp/100).toFixed(1)};
function sanLine(fen,pv,n){try{const t=new Chess(fen),o=[];for(const u of(pv||[]).slice(0,n||8)){const m=t.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});if(!m)break;o.push(m.san)}return o}catch(e){return[]}}
function sanLineNum(fen,pv,n){const s=sanLine(fen,pv,n),p=fen.split(" ");let k=+p[5]||1,b=p[1]=="b";return s.map((x,i)=>{let t="";if(!b)t=k+". ";else if(i==0)t=k+"… ";if(b)k++;b=!b;return t+x}).join(" ")}

/* ---------- Attack helpers (motif detection & explanations) ---------- */
function withTurn(fen,c){const p=fen.split(" ");p[1]=c;p[3]="-";return p.join(" ")}
function attacksFrom(fen,sq){const t=new Chess(fen),pc=t.get(sq);if(!pc)return[];const t2=new Chess();if(!t2.load(withTurn(fen,pc.color)))return[];
 return t2.moves({square:sq,verbose:true}).filter(m=>m.captured).map(m=>({sq:m.to,type:m.captured}))}
function attackersOf(fen,sq,by){const t=new Chess();if(!t.load(withTurn(fen,by)))return[];return t.moves({verbose:true}).filter(m=>m.to==sq&&m.captured)}
function defendersOf(fen,sq){const t=new Chess(fen),p=t.get(sq);if(!p)return[];const o=p.color=="w"?"b":"w";t.remove(sq);t.put({type:p.type=="k"?"q":p.type,color:o},sq);const f=withTurn(t.fen(),p.color),t2=new Chess();if(!t2.load(f))return[];return t2.moves({verbose:true}).filter(m=>m.to==sq)}
function hangingAt(fen,sq){const t=new Chess(fen),p=t.get(sq);if(!p||p.type=="k")return false;const o=p.color=="w"?"b":"w",at=attackersOf(fen,sq,o);if(!at.length)return false;
 const v=VAL[p.type]||0;if(at.some(m=>(VAL[m.piece]||99)<v))return true;return!defendersOf(fen,sq).length}
const RAYS={b:[[1,1],[1,-1],[-1,1],[-1,-1]],r:[[1,0],[-1,0],[0,1],[0,-1]]};RAYS.q=RAYS.b.concat(RAYS.r);
function motifsOfMove(fenBefore,mv){const t=new Chess(fenBefore),r=t.move({from:mv.from,to:mv.to,promotion:mv.promotion});if(!r)return[];const out=[],fa=t.fen(),me=r.color,op=me=="w"?"b":"w",B=t.board(),V2=x=>x=="k"?100:VAL[x]||0;
 const at=attacksFrom(fa,r.to).filter(a=>a.type!="p"),pv=V2(r.piece);
 if(at.filter(a=>a.type=="k"||V2(a.type)>pv||!defendersOf(fa,a.sq).length).length>=2&&!hangingAt(fa,r.to))out.push("fork");
 const at2=(f,rk)=>B[8-rk]&&B[8-rk][f];
 const scan=(sq,dirs)=>{const f0=FL.indexOf(sq[0]),r0=+sq[1],res=[];for(const[df,dr]of dirs){let f=f0+df,rr=r0+dr,first=null;while(f>=0&&f<8&&rr>=1&&rr<=8){const x=at2(f,rr);if(x){if(!first){if(x.color!=op)break;first={x,sq:FL[f]+rr}}else{if(x.color==op)res.push([first,{x,sq:FL[f]+rr}]);break}}f+=df;rr+=dr}}return res};
 if(RAYS[r.piece]&&!hangingAt(fa,r.to))scan(r.to,RAYS[r.piece]).forEach(([a,b])=>{if(a.x.type!="k"&&V2(b.x.type)>V2(a.x.type)&&V2(b.x.type)>=5)out.push("pin");if((a.x.type=="k"||V2(a.x.type)>V2(b.x.type))&&V2(b.x.type)>=3&&V2(a.x.type)>=5)out.push("skewer")});
 for(let rr=1;rr<=8;rr++)for(let f=0;f<8;f++){const x=at2(f,rr),sq=FL[f]+rr;if(!x||x.color!=me||!RAYS[x.type]||sq==r.to)continue;
  for(const[df,dr]of RAYS[x.type]){let ff=f+df,r2=rr+dr,passed=false;while(ff>=0&&ff<8&&r2>=1&&r2<=8){const s2=FL[ff]+r2;if(s2==r.from)passed=true;const y=at2(ff,r2);if(y){if(passed&&y.color==op&&(y.type=="k"||V2(y.type)>=5||V2(y.type)>V2(x.type)))out.push("discovered");break}ff+=df;r2+=dr}}}
 return[...new Set(out)]}

/* ---------- Profile, flags & avatars ---------- */
const COUNTRIES="AR Argentina|AM Armenia|AU Australia|AT Austria|AZ Azerbaijan|BE Belgium|BR Brazil|BG Bulgaria|CA Canada|CL Chile|CN China|CO Colombia|HR Croatia|CU Cuba|CZ Czechia|DK Denmark|EG Egypt|EE Estonia|FI Finland|FR France|GE Georgia|DE Germany|GH Ghana|GR Greece|HU Hungary|IS Iceland|IN India|ID Indonesia|IR Iran|IE Ireland|IL Israel|IT Italy|JP Japan|KZ Kazakhstan|KE Kenya|LV Latvia|LT Lithuania|MY Malaysia|MX Mexico|MA Morocco|NL Netherlands|NZ New Zealand|NG Nigeria|NO Norway|PK Pakistan|PE Peru|PH Philippines|PL Poland|PT Portugal|RO Romania|RS Serbia|SG Singapore|SK Slovakia|SI Slovenia|ZA South Africa|KR South Korea|ES Spain|SE Sweden|CH Switzerland|TR Türkiye|UA Ukraine|AE United Arab Emirates|GB United Kingdom|US United States|UY Uruguay|UZ Uzbekistan|VN Vietnam".split("|").map(x=>[x.slice(0,2),x.slice(3)]);
let FLAGOK=null;function flagOk(){if(FLAGOK!=null)return FLAGOK;try{const c=document.createElement("canvas").getContext("2d");c.font="20px sans-serif";FLAGOK=c.measureText("\u{1F1EC}\u{1F1E7}").width<c.measureText("\u{1F1EC}").width*1.5}catch(e){FLAGOK=false}return FLAGOK}
function flagHTML(cc){if(!cc||typeof P=="undefined"||!P.flags)return"";const nm=(COUNTRIES.find(x=>x[0]==cc)||[cc,cc])[1];
 return flagOk()?'<span class="flg" title="'+esc(nm)+'">'+String.fromCodePoint(...[...cc].map(ch=>0x1F1E6+ch.charCodeAt(0)-65))+"</span>":'<span class="flg flt" title="'+esc(nm)+'">'+cc+"</span>"}
function avHTML(av,img,cls){return'<span class="av'+(cls?" "+cls:"")+'">'+(img?'<img src="'+esc(img)+'" alt="">':esc(av||"🙂"))+"</span>"}
const AVS=["🙂","😎","🤓","🦁","🐯","🐻","🐨","🐵","🦄","🐙","🦈","🐧","🦖","👑","♟","🧙","🥷","🤠","👩‍🚀","🧑‍🎓"];
let P=Object.assign({name:"You",av:"🙂",img:"",flag:"",rating:800,rg:0,flags:1},lsGet("prof",{}));
const psave=()=>lsSet("prof",P);
let GS=Object.assign({cre:"none",pers:"bal",tcm:7,tci:15,sp:"std",op:0,fen:"",n9:-1,hc:"none",hcs:"bot",hints:1,dots:1,tb:1,pre:1,blind:0,rated:1},lsGet("gset",{}));
const gsave=()=>lsSet("gset",GS);
