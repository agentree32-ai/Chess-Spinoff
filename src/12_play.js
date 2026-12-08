/* ===================== PLAY HUB =====================
   One place to start any game: Solo (bots), Online (real people) and Special game modes.
   Progressive screens: pick a category first, settings come on the next screen. */
const PL={step:"root"};
const PLAYV=["play","bots","online"];
// Special modes. `solo`/`online` say where a mode can be played today; anything not ready is
// shown as "Coming soon" and cannot be started — no fake modes.
const PL_MODES=[
 {id:"960",ic:"🎲",t:"Chess960",solo:true,online:false,
  d:"The back-rank pieces start in one of 960 shuffled positions — the same for both sides, mirrored. Opening theory is useless, so you have to think from move one.",
  r:["Bishops start on opposite colours and the king sits between the rooks.","Castling still exists: the king and rook end up on the same squares as in normal chess (g/c-file)."]},
 {id:"koth",ic:"⛰",t:"King of the Hill",solo:false,online:false,
  d:"Normal chess with one extra way to win: be the first to bring your king safely onto one of the four centre squares (d4, e4, d5, e5).",r:[]},
 {id:"zh",ic:"🔁",t:"Crazyhouse",solo:false,online:false,
  d:"Pieces you capture change sides and join your reserve. On your turn you may drop one of them onto any empty square instead of moving.",r:[]},
 {id:"surv",ic:"🔥",t:"Survival Chess",solo:false,online:false,
  d:"The board changes as the game goes on: blocked squares, shrinking edges and other challenges. The normal rules apply unless a challenge says otherwise.",r:[]},
 {id:"fog",ic:"🌫",t:"Fog of War",solo:false,online:false,
  d:"You only see the squares your own pieces can see or move to. Enemy pieces outside that area stay hidden — even from your browser.",r:[]},
 {id:"4p",ic:"✚",t:"Four-Player Chess",solo:false,online:false,
  d:"Four players, four colours and a cross-shaped board. Turns go clockwise; checkmate an opponent to knock them out.",r:[]}];
function playOpen(){PL.step="root";playRender()}
function playRender(){const el=$("playv");if(!el)return;el.innerHTML=PL.step=="special"?playSpecialHTML():playRootHTML()}
function playRootHTML(){
 const bot=typeof inProgress=="function"&&inProgress(),live=typeof mpLive=="function"&&mpLive(),wait=typeof MP!="undefined"&&MP.g&&MP.g.status=="waiting";
 const card=(k,ic,t,d,pts,badge)=>'<button class="fc plc" data-pl="'+k+'"><span class="ic">'+ic+"</span><b>"+t+"</b><small>"+d+"</small>"+
  '<ul class="plpts">'+pts.map(x=>"<li>"+x+"</li>").join("")+"</ul>"+(badge?'<span class="plbdg">'+badge+"</span>":"")+'<span class="plgo">Choose →</span></button>';
 return'<div class="plh"><h1>Play</h1><p class="sub">Choose how you want to play — the settings come on the next screen.</p>'+(typeof STF!="undefined"&&STF.set.featured&&STF.set.featured.text?'<p class="plfeat">⭐ '+esc(STF.set.featured.text)+"</p>":"")+'</div><div class="plg">'+
  card("solo","🤖","Solo play","Play against one of eleven bots, from beginner Martin to full-strength Stockfish.",["Pick the difficulty, colour and time control","Standard, opening, custom or Chess960 start","Optional horror creature: none, random or your pick"],bot?"● Game in progress":"")+
  card("online","🌐","Online play","Play a real person in real time. Every move is checked by the server.",["Create a private room and share the code","Join a friend’s room with their code","Clocks, draw offers and rematches"],live?"● Your game is live":wait?"● Waiting for your opponent":"")+
  card("watch","👀","Watch live games","Follow other players’ online games as they happen, move by move.",["See every live game except your own","Clocks, captured pieces and piece counts","Step back through the moves at any time"],"")+
  card("special","✨","Special game modes","Chess with unusual rules — variants, challenges and new ways to win.",["Chess960 — ready to play","King of the Hill, Crazyhouse, Fog of War…","Four-player chess (coming soon)"],"")+
  "</div>"}
function playSpecialHTML(){
 const ok='<span class="plav on">✓ Solo</span>',no=t=>'<span class="plav">'+t+" · coming soon</span>";
 return'<div class="plh"><button class="lnk plback" data-pl="root">← All game modes</button><h1>✨ Special game modes</h1><p class="sub">Pick a mode to read its rules. Modes marked “coming soon” are being built and can’t be started yet.</p></div><div class="plm">'+
  PL_MODES.map(m=>{if(m.id=="960"&&typeof stFeat=="function"){m.solo=stFeat("chess960")}const ready=m.solo||m.online;
   return'<div class="plmc'+(ready?"":" soon")+'"><div class="plmh"><span class="ic">'+m.ic+"</span><div><b>"+m.t+'</b><div class="plavs">'+(m.solo?ok:no("Solo"))+(m.online?'<span class="plav on">✓ Online</span>':no("Online"))+"</div></div></div>"+
    "<p>"+m.d+"</p>"+(m.r.length?'<ul class="plpts">'+m.r.map(x=>"<li>"+x+"</li>").join("")+"</ul>":"")+
    (m.solo?'<button class="btn" data-plm="'+m.id+'">Play '+m.t+" vs a bot</button>":'<button class="btn btn2" disabled>Coming soon</button>')+"</div>"}).join("")+"</div>"}
$("playv").addEventListener("click",e=>{const b=e.target.closest("[data-pl],[data-plm]");if(!b)return;
 const k=b.dataset.pl;
 if(k=="solo")return show("bots");
 if(k=="online")return show("online");
 if(k=="watch")return show("watch");
 if(k=="special"||k=="root"){PL.step=k;playRender();return scrollTo(0,0)}
 const m=b.dataset.plm;
 if(m=="960"){GS.sp="960";SETOPEN=true;gsave();if(typeof inProgress=="function"&&inProgress()){toast("Finish or resign your current bot game first — Chess960 is selected for the next one");}show("bots")}});
