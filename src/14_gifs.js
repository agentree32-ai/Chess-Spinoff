/* ===================== GIFs IN CHAT (live chat + game chat) =====================
   A GIF is sent as an ordinary chat message whose text is "gif:<url>". Only URLs from GIPHY's
   and Tenor's media servers are shown as images; anything else stays plain text, so nobody can
   make other players' browsers load images from arbitrary sites.
   Search needs a free GIPHY API key (developers.giphy.com → Create an API key → "API"). Paste it
   below. Without a key the GIF button still works for pasted GIPHY/Tenor links.
   GIPHY keys are meant to be used in the browser, so it's fine for this one to be public. */
const GIPHY_KEY="5WSKoWLOiKtkRnhLdiG7O6ULlkKvpqCB";
const GIF_RX=/^gif:(https:\/\/(?:media\d?\.giphy\.com\/media\/[A-Za-z0-9]{6,40}\/giphy\.gif|media\.tenor\.com\/[A-Za-z0-9_-]{6,40}\/[A-Za-z0-9_.-]{1,80}\.gif))$/;
const gifUrl=body=>{const m=GIF_RX.exec(String(body||""));return m?m[1]:null};
// turn whatever someone pasted into an allowed GIF URL (or null)
function gifFromLink(s){s=String(s||"").trim();let m;
 if((m=/^https?:\/\/(?:www\.)?giphy\.com\/(?:gifs|stickers)\/(?:[^\/?#]*-)?([A-Za-z0-9]{6,40})(?:[\/?#]|$)/.exec(s)))return"https://media.giphy.com/media/"+m[1]+"/giphy.gif";
 if((m=/^https?:\/\/(?:media\d?|i)\.giphy\.com\/media\/(?:v1\.[^\/]+\/)?([A-Za-z0-9]{6,40})\//.exec(s)))return"https://media.giphy.com/media/"+m[1]+"/giphy.gif";
 if((m=/^https:\/\/media\d?\.tenor\.com\/([A-Za-z0-9_-]{6,40})\/([A-Za-z0-9_.-]{1,80}\.gif)(?:\?|$)/.exec(s)))return"https://media.tenor.com/"+m[1]+"/"+m[2];
 return null}
function gifImg(url){return'<img class="cgif" src="'+esc(url)+'" alt="GIF" loading="lazy" referrerpolicy="no-referrer" decoding="async">'}
function gifPickerHTML(){const tab=(k,t)=>'<button type="button" role="tab" data-giftab="'+k+'">'+t+"</button>";
 return'<div class="gifp" hidden data-tab="'+(GIPHY_KEY?"trend":"link")+'"><div class="giftabs" role="tablist">'+(GIPHY_KEY?tab("trend","🔥 Trending")+tab("search","🔍 Search"):"")+tab("link","🔗 Paste link")+'<button type="button" class="gifx" data-gifopen aria-label="Close">✕</button></div>'+
 (GIPHY_KEY?'<input class="inp gifq" placeholder="Search GIFs…" aria-label="Search GIFs" maxlength="60"><div class="gifr" aria-live="polite"></div><small class="gifby">Powered by GIPHY</small>':"")+
 '<form class="gifl"><input class="inp" placeholder="Paste a GIPHY or Tenor GIF link" aria-label="GIF link"><button class="sbtn" type="submit">Send GIF</button></form>'+
 '<small class="mu gifhl">Tip: on Tenor, right-click the GIF and copy the image address.</small></div>'}
function gifTab(box,k){const p=box.querySelector(".gifp");if(!p)return;p.dataset.tab=k;p.querySelectorAll("[data-giftab]").forEach(b=>b.setAttribute("aria-selected",b.dataset.giftab==k));
 if(k=="trend"){p.dataset.q="";gifSearch(box,"")}
 if(k=="search"){const q=p.querySelector(".gifq");q.focus();const r=p.querySelector(".gifr");if(!q.value.trim())r.innerHTML='<p class="mu">Type to search millions of GIFs.</p>';else gifSearch(box,q.value.trim())}
 if(k=="link")p.querySelector(".gifl input").focus()}
const GIFQ={t:null,n:0};
async function gifSearch(box,q){const r=box.querySelector(".gifr");if(!r||!GIPHY_KEY)return;const n=++GIFQ.n;r.innerHTML='<p class="mu">Loading…</p>';
 const u="https://api.giphy.com/v1/gifs/"+(q?"search":"trending")+"?api_key="+encodeURIComponent(GIPHY_KEY)+"&limit=24&rating=pg-13"+(q?"&q="+encodeURIComponent(q):"");
 try{const j=await(await fetch(u)).json();if(n!=GIFQ.n)return;const d=(j.data||[]).filter(x=>/^[A-Za-z0-9]{6,40}$/.test(x.id));
  r.innerHTML=d.length?d.map(x=>{const pv=(x.images&&(x.images.fixed_height_small||x.images.fixed_height)||{}).url||"";
   return/^https:\/\/media\d?\.giphy\.com\//.test(pv)?'<button type="button" data-gif="'+x.id+'" title="'+esc(x.title||"GIF")+'">'+gifImg(pv)+"</button>":""}).join(""):'<p class="mu">No GIFs found.</p>'}
 catch(e){if(n==GIFQ.n)r.innerHTML='<p class="mu">Couldn’t reach GIPHY.</p>'}}
function gifClose(box){const p=box&&box.querySelector(".gifp");if(p){p.hidden=true;box.querySelector(".gifb").classList.remove("on")}}
document.addEventListener("click",e=>{const t=e.target;
 const op=t.closest("[data-gifopen]");if(op){const box=op.closest(".chat"),p=box.querySelector(".gifp");p.hidden=!p.hidden;box.querySelector(".gifb").classList.toggle("on",!p.hidden);
  if(!p.hidden)gifTab(box,p.dataset.tab);return}
 const tb=t.closest("[data-giftab]");if(tb)return gifTab(tb.closest(".chat"),tb.dataset.giftab);
 const pick=t.closest("[data-gif]");if(pick){const box=pick.closest(".chat");gifClose(box);soSend(box.querySelector(".chf"),"gif:https://media.giphy.com/media/"+pick.dataset.gif+"/giphy.gif")}});
document.addEventListener("input",e=>{const q=e.target.closest(".gifq");if(!q)return;const box=q.closest(".chat");clearTimeout(GIFQ.t);GIFQ.t=setTimeout(()=>gifSearch(box,q.value.trim()),350)});
document.addEventListener("submit",e=>{const f=e.target.closest(".gifl");if(!f)return;e.preventDefault();const box=f.closest(".chat"),inp=f.querySelector("input"),u=gifFromLink(inp.value),err=box.querySelector(".cherr");
 if(!u){err.textContent="That isn’t a GIPHY or Tenor GIF link.";return}err.textContent="";inp.value="";gifClose(box);soSend(box.querySelector(".chf"),"gif:"+u)});
document.addEventListener("keydown",e=>{if(e.key=="Escape"){const p=e.target.closest&&e.target.closest(".gifp");if(p)p.hidden=true}});
