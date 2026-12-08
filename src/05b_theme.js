const PS=[["g","MateIQ"],["f","Standard"],["e","Classic"],["d","Layered"],["a","Neo"],["b","Staunton"],["c","Minimal"]],PM=[["matte","Matte"],["cartoon","Cartoon"],["plastic","Plastic"],["gloss","Ceramic"],["wood","Wood"],["metal","Metal"],["marble","Marble"],["glass","Glass"],["neon","Neon"],["stone","Stone"]];
const PC=[["Classic","#f0f0f0","#474747"],["Ivory & Ebony","#f4ead2","#2a231e"],["Cream & Walnut","#f1e2c4","#6a4128"],["Gold & Silver","#e2b53f","#c9ced6"],["Rose & Navy","#f4c6d0","#1f3158"],["Mint & Forest","#cdeedd","#1f5a3f"],["Sky & Indigo","#bfe0ff","#2f2a7a"],["Coral & Teal","#ffb199","#116466"],["Amber & Plum","#ffd27a","#5a2a6d"],["Lime & Graphite","#d6ff7a","#2b3036"],["Ruby & Sapphire","#e0394f","#2d63d8"],["Bone & Crimson","#ece6d8","#8c1c2b"],["Lavender & Slate","#dccdf5","#3e4a5c"],["Sand & Cocoa","#ecd9b0","#4b3426"]];
const BC=[["Green","#eeeed2","#769656"],["Brown","#f0d9b5","#b58863"],["Blue","#dee3e6","#8ca2ad"],["Ice","#e6f0f4","#6a9bb4"],["Slate","#a3abb5","#555e6b"],["Coral","#f9e0d3","#d97b66"],["Purple","#e8dff5","#8a6bbd"],["Rose","#fbe4ea","#d98aa0"],["Sand","#f2e6c9","#c2a36b"],["Mint","#e3f5ec","#6fbf9b"],["Sunset","#ffe3b3","#e0703c"],["Midnight","#6c7a95","#2a3350"],["Cherry","#f6dcdc","#a33a3a"],["Forest","#dfe8d2","#4f7a4a"],["Ocean","#d6ecf5","#2f7ea8"],["Lavender","#ece8fb","#8d84d6"],["Graphite","#c9c9c9","#4a4a4a"],["Gold","#f6e7b4","#c79a2c"],["Teal","#d9f0ee","#2f8f8a"],["Crimson","#efe0e0","#8c1c2b"],["Walnut","#d8b98f","#6b4425"],["Ash","#e7e3dc","#9c958a"],["Neon","#2a2f45","#141728"],["Candy","#ffe6f1","#7fd1ff"],["Mono","#ffffff","#222222"]];
const nz=(ty,fx,fy,o,r,g,b,ka,kb,sd)=>'url("data:image/svg+xml,'+encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='400' height='400'><filter id='f' x='0' y='0' width='100%' height='100%'><feTurbulence type='"+ty+"' baseFrequency='"+fx+" "+fy+"' numOctaves='"+o+"' seed='"+sd+"'/><feColorMatrix values='0 0 0 0 "+r+" 0 0 0 0 "+g+" 0 0 0 0 "+b+" 0 0 0 "+ka+" "+kb+"'/></filter><rect width='400' height='400' filter='url(#f)'/></svg>")+'")';
const veins='url("data:image/svg+xml,'+encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='400' height='400'><filter id='f' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.016 .022' numOctaves='6' seed='11'/><feColorMatrix values='0 0 0 0 .3 0 0 0 0 .32 0 0 0 0 .38 1 0 0 0 0'/><feComponentTransfer><feFuncA type='table' tableValues='0 0 0 0 0 .5 0 0 0 0 0'/></feComponentTransfer></filter><rect width='400' height='400' filter='url(#f)'/></svg>")+'")';
const BO=[["flat","Flat","none","multiply","none"],["wood","Wood",nz("fractalNoise",.006,.1,4,.25,.12,.03,-2,1.15,4),"multiply","none"],
["metal","Brushed metal","linear-gradient(115deg,rgba(255,255,255,.55),rgba(255,255,255,0) 35%,rgba(0,0,0,.22) 62%,rgba(255,255,255,.3)),"+nz("fractalNoise",.002,.9,2,.5,.5,.5,-1.8,1.1,3),"overlay","none"],
["marble","Marble","linear-gradient(135deg,rgba(255,255,255,.35),rgba(255,255,255,0) 55%),"+veins,"multiply","none"],
["plastic","Glossy plastic","linear-gradient(160deg,rgba(255,255,255,.5),rgba(255,255,255,0) 38%,rgba(0,0,0,.14))","normal","none"],
["felt","Felt",nz("fractalNoise",.85,.85,2,0,0,0,-1.6,1,2),"multiply","none"],["stone","Stone",nz("fractalNoise",.05,.05,5,.2,.2,.2,-2.2,1.25,6),"multiply","none"],
["glass","Glass","linear-gradient(135deg,rgba(255,255,255,.55),rgba(255,255,255,.05) 45%,rgba(255,255,255,.25))","normal","inset 0 0 0 1px rgba(255,255,255,.35)"],
["carbon","Carbon fibre","repeating-linear-gradient(45deg,rgba(0,0,0,.4) 0 3px,rgba(255,255,255,.08) 3px 6px),repeating-linear-gradient(-45deg,rgba(0,0,0,.28) 0 3px,rgba(255,255,255,.06) 3px 6px)","multiply","none"],
["paper","Parchment",nz("fractalNoise",.03,.03,4,.5,.35,.15,-2,1.2,8),"multiply","none"]];
const DEF={ps:"g",pzp:1,pm:"matte",pc:0,cw:"#f0f0f0",cb:"#474747",ol:1.4,bm:"flat",bc:0,cl:"#eeeed2",cd:"#769656",an:280,co:1,cs:"std",snd:1,sp:"wood",vol:70,rd:"std",v2:5};
BC.push(["Tournament","#e9e9e9","#4f7fb3"],["Emerald","#e6f2e1","#2e8b57"],["Coffee","#e8d3b9","#7b5536"],["Arctic","#f3f7fa","#9fb8cc"],["Plum","#f0e2ee","#7d4b74"],["Olive","#efedd5","#8a8d4c"]);
let CF={...DEF};try{CF={...DEF,...JSON.parse(localStorage.getItem("cset")||"{}")}}catch(e){}
if(!(CF.v2>=4)){if(CF.v2!==2&&CF.v2!==3){CF.pm="matte";CF.ol=1.4;CF.an=280}CF.ps="f";CF.v2=4}
if(CF.v2<5){CF.ps="g";CF.sp="wood";CF.v2=5}
const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mx=(a,b,k)=>"#"+hx(a).map((v,i)=>Math.round(v+(hx(b)[i]-v)*k).toString(16).padStart(2,"0")).join(""),li=(c,k)=>mx(c,"#ffffff",k),dk=(c,k)=>mx(c,"#000000",k),lum=c=>{const[r,g,b]=hx(c);return(.299*r+.587*g+.114*b)/255};
function grad(id,c,m){let x2=1,y2=0,s;
 if(m=="matte")s=[[0,c],[1,c]];else if(m=="cartoon")s=[[0,c],[.62,c],[.62,dk(c,.2)],[1,dk(c,.2)]];
 else if(m=="plastic"){x2=.3;y2=1;s=[[0,li(c,.35)],[.45,c],[1,dk(c,.25)]]}
 else if(m=="gloss"){x2=.2;y2=1;s=[[0,li(c,.55)],[.3,li(c,.15)],[.31,c],[1,dk(c,.3)]]}
 else if(m=="metal")s=[[0,dk(c,.4)],[.2,li(c,.6)],[.45,c],[.7,dk(c,.35)],[1,li(c,.35)]];
 else if(m=="glass"){x2=.5;y2=1;s=[[0,li(c,.7),.75],[.5,c,.4],[1,li(c,.3),.65]]}
 else if(m=="neon")s=[[0,dk(c,.82)],[1,dk(c,.7)]];else s=[[0,li(c,.12)],[1,dk(c,.12)]];
 return'<linearGradient id="'+id+'" x1="0" y1="0" x2="'+x2+'" y2="'+y2+'">'+s.map(a=>'<stop offset="'+a[0]+'" stop-color="'+a[1]+'"'+(a[2]?' stop-opacity="'+a[2]+'"':"")+"/>").join("")+"</linearGradient>"}
function applyTheme(){
 const A=document.documentElement.style,P=CF.pc<0?["",CF.cw,CF.cb]:PC[CF.pc],B=CF.bc<0?["",CF.cl,CF.cd]:BC[CF.bc],m=CF.pm,bo=BO.find(x=>x[0]==CF.bm)||BO[0];
 $("gdefs").innerHTML=grad("gw",P[1],m)+grad("gb",P[2],m);
 const fl={wood:"url(#fWood) ",marble:"url(#fMarble) ",stone:"url(#fStone) "}[m]||"";
 [["w",P[1]],["b",P[2]]].forEach(([k,c])=>{const L=lum(c)>.5&&m!="neon";A.setProperty("--k"+k,m=="neon"?li(c,.2):m=="glass"?li(c,.6):dk(c,L?.72:.78));A.setProperty("--d"+k,L?dk(c,.45):li(c,.5));A.setProperty("--e"+k,L?dk(c,.8):li(c,.92));A.setProperty("--pf"+k,m=="neon"?"drop-shadow(0 0 3px "+c+") drop-shadow(0 0 1px "+c+")":fl+"drop-shadow(0 1.5px 1px rgba(0,0,0,.28))")});
 A.setProperty("--sw",CF.ol);A.setProperty("--lt",B[1]);A.setProperty("--dk",B[2]);A.setProperty("--bo",bo[2]);A.setProperty("--bm",bo[3]);A.setProperty("--sqs",bo[4]);
 const dc=document.documentElement.classList;["co0","co1","co2","co3"].forEach(c=>dc.remove(c));dc.add("co"+(CF.co||0));["std","bold","subtle","mono"].forEach(c=>dc.remove("cs-"+c));dc.add("cs-"+(CF.cs||"std"));
}
const save=()=>{try{localStorage.setItem("cset",JSON.stringify(CF))}catch(e){}};
function applyAll(){applyTheme();render();save()}
const sqXY=s=>{const f="abcdefgh".indexOf(s[0]),r=+s[1];return[bc=="b"?7-f:f,bc=="b"?r-1:8-r]};
const mvAnim=r=>{if(r.swap)return[{f:r.from,t:r.to},{f:r.to,t:r.from}];if(r.c9){const c=r.c9;return[{f:r.from,t:c.kts},{f:sqn(c.rf,c.row),t:sqn(c.rt,c.row)}]}const a=[{f:r.from,t:r.to}];if(r.captured)a.push({ghost:1,sq:r.flags&&r.flags.indexOf("e")>=0?r.to[0]+r.from[1]:r.to,c:r.color=="w"?"b":"w",t:r.captured});if(/^O-O/.test(r.san||"")){const q=r.san.startsWith("O-O-O"),k=r.color=="w"?"1":"8";a.push({f:(q?"a":"h")+k,t:(q?"d":"f")+k})}return a};
function doAnim(A,cid,fl){
 if(A===undefined){A=anim;anim=null}if(!A||!CF.an||document.hidden)return;cid=cid||"bd";if(fl===undefined)fl=bc=="b";
 const bd=$(cid);if(!bd)return;const z=bd.clientWidth/8;if(!z)return;const D=CF.an,xy=q=>{const f="abcdefgh".indexOf(q[0]),r=+q[1];return[fl?7-f:f,fl?r-1:8-r]};
 A.forEach(a=>{
  if(a.ghost){const sq=bd.querySelector('[data-s="'+a.sq+'"]');if(!sq)return;const gh=document.createElement("span");gh.className="ghost";gh.innerHTML=pcs(a.c,a.t,"pc");sq.appendChild(gh);
   gh.animate([{opacity:1,transform:"scale(1) rotate(0)"},{opacity:1,transform:"scale(1) rotate(0)",offset:.55},{opacity:0,transform:"scale(.4) rotate(-14deg)"}],{duration:D*1.4,easing:"cubic-bezier(.4,0,.2,1)",fill:"forwards"}).onfinish=()=>gh.remove();
   const bu=document.createElement("span");bu.className="burst";sq.appendChild(bu);bu.animate([{opacity:0,transform:"scale(.3)"},{opacity:0,transform:"scale(.3)",offset:.5},{opacity:.85,transform:"scale(.8)",offset:.62},{opacity:0,transform:"scale(1.25)"}],{duration:D*1.6,easing:"ease-out",fill:"forwards"}).onfinish=()=>bu.remove();return}
  const e=bd.querySelector('[data-s="'+a.t+'"] .pc');if(!e||a.f==a.t)return;const f=xy(a.f),q=xy(a.t),dx=(f[0]-q[0])*z,dy=(f[1]-q[1])*z,dist=Math.hypot(f[0]-q[0],f[1]-q[1]),dur=Math.round(D*(.75+Math.min(.5,dist*.07)));
  e.style.zIndex=7;
  e.animate([{transform:"translate("+dx+"px,"+dy+"px) scale(1.06)"},{transform:"translate("+dx*.1+"px,"+dy*.1+"px) scale(1.06)",offset:.82},{transform:"translate(0,0) scale(1)"}],{duration:dur,easing:"cubic-bezier(.25,.8,.3,1)"}).onfinish=()=>{e.style.zIndex=""};
 })}
const chips=(k,a)=>'<div class="chips">'+a.map(([v,l])=>'<button data-k="'+k+'" data-v="'+v+'" class="'+(String(CF[k])==String(v)?"on":"")+'">'+l+"</button>").join("")+"</div>";
const sws=(k,a)=>'<div class="sws">'+a.map((p,i)=>'<button data-k="'+k+'" data-v="'+i+'" title="'+p[0]+'" style="--a:'+p[1]+";--b:"+p[2]+'" class="'+(CF[k]==i?"on":"")+'"></button>').join("")+"</div>";
const cust=(a,b,l)=>'<div class="cust">'+l+' <input type="color" id="'+a+'" value="'+CF[a]+'"><input type="color" id="'+b+'" value="'+CF[b]+'"></div>';
