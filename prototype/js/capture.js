'use strict';
// Captures (docs/world-model.md). The page side (the selection mode and the walk over what is painted) is OS.capture (shell/os.js,
// shell/snap.js); this file is the game's: what a layout becomes (an archive record, the notices, the stamp) and how it is filed.
const snapCache=new Map();
// The player's PrtSc or the capture button: the shell shows its selection mode; the layout comes back to keepSnip.
function capture(){if(!state.started||OS.dialog.onOverlay())return;OS.capture({pick:true})}
// What the shell measured (layout: size, boxes and words painted, the chat lines inside the frame, the window under it) becomes the record
// of an archive. null = nothing was selected. Returns the archive, or null when it was not filed.
function keepSnip(l){
  if(!l){OS.notify({text:L('Nic nie zaznaczono.','Nothing selected.'),kind:'info',rank:4});return null}
  let npc=null,messages=[],omitted=0,partial=0;
  if(l.lines){
    const id=state.activeNpc,all=state.chats[id],idx=[];
    for(const ln of l.lines){if(!all[ln.i])continue;idx.push(ln.i);if(ln.cut)partial++}
    if(idx.length){npc=id;messages=idx.map(i=>{const m=all[i];return {i,who:m.who,at:m.at,text:msgtext(m),day:m.day??0}});const days=new Set(messages.map(m=>m.day));omitted=all.filter((m,i)=>days.has(m.day??0)&&!idx.includes(i)).length}
  }
  const a=makeSnipArchive({npc,appKey:l.key,displayName:npc?name(npc):l.title||L('Pulpit','Desktop'),app:l.key&&configs[l.key]?configs[l.key].title():'',w:l.W,h:l.H,fonts:l.fonts,items:l.items.map(it=>({...it,x:Math.round(it.x),y:Math.round(it.y),w:Math.round(it.w),...(it.h!==undefined?{h:Math.round(it.h)}:{})})),messages,omitted,partial});
  // Whole window and full conversation are different at large text sizes. Keep the real omissions.
  if(typeof l.fullWindow==='boolean')a.fullWindow=l.fullWindow;
  for(const m of a.messages)if(l.lines?.some(x=>x.i===m.i&&x.cut))m.cut=true;
  soundscape.cue('capture');
  if(!storeSnip(a)){tutorialDid(3);OS.notify({text:L('Ten zrzut jest już w Moje dokumenty.','This capture is already in My Documents.'),kind:'info',rank:4});return null}
  selectedArchive=a.id;save();if(!storageOK)OS.notify({text:L('Brak miejsca na zapis. Usuń stare zrzuty.','Storage is full. Delete old captures.'),kind:'info',rank:4});OS.refresh('archive');
  const retry=HINTS.guideHint(state)?.id.startsWith('guide:capture:');
  if(!retry&&a.npc&&(a.messages||[]).some(m=>m.who!=='it')){
    const stamp=WORLD.holdStamp(state,a.npc);if(stamp)OS.stamp(stamp);
  }
  tutorialDid(3);
  if(storageOK&&!retry)OS.notify({text:L('Zrzut w folderze „Moje dokumenty” — ','Saved in My Documents — ')+capName(a),kind:'info',rank:4,tag:'saved-capture'});
  return a;
}
// The archive record of a capture (docs/world-model.md). takeSnip passes what it painted (items, fonts, size); the headless helpers pass only messages.
function makeSnipArchive(o){const npc=o.npc||null,messages=o.messages||[],id=o.id||'a'+Date.now();
 return {id,kind:'snip',npc,appKey:o.appKey||'desktop',owners:npc?[npc,'it']:['it'],shown:messages.length,displayName:o.displayName||(npc?name(npc):L('Pulpit','Desktop')),app:o.app||'',created:date()+' '+clock(),day:state.day,minute:state.minute||0,year:year(),filename:o.filename||captureFileName({displayName:o.displayName||(npc?name(npc):L('Pulpit','Desktop')),day:state.day,minute:state.minute||0}),w:o.w||320,h:o.h||200,fonts:o.fonts||[],items:o.items||[],messages,omitted:o.omitted||0,partial:o.partial||0,region:SETTINGS.get('region')}}
// Files a capture in My Documents and in the world (provenance). Null when the same picture is already there.
function storeSnip(a){if(state.archives.some(x=>x.kind==='snip'&&x.day===a.day&&x.w===a.w&&x.h===a.h&&JSON.stringify(x.items)===JSON.stringify(a.items)&&(a.items.length||x.id===a.id)))return null;state.archives.unshift(a);WORLD.registerCapture(state,a);BUS.emit(state,'capture.taken',{id:a.id,npc:a.npc,shown:a.shown,omitted:a.omitted||0},'shell');return a}
// Headless "select these chat lines" (no DOM): keeps the lines of state.chats[npc] at the given indexes, counts the other lines of those days as omitted
// and a frame that cut a line in half as partial. Returns the stored archive.
function snipChatFrame(npc,idx,o={}){const all=state.chats[npc]||[],keep=idx.filter(i=>all[i]);
 const messages=keep.map(i=>({i,who:all[i].who,at:all[i].at,text:msgtext(all[i]),day:all[i].day??0})),days=new Set(messages.map(m=>m.day));
 const omitted=all.filter((m,i)=>days.has(m.day??0)&&!keep.includes(i)).length;
 return storeSnip(makeSnipArchive({npc,appKey:'chat',app:profile('chat'),id:o.id,messages,omitted,partial:o.partial||0,items:[{k:'chat',n:npc,i:keep}]}))}
function snipImage(a){if(snapCache.has(a.id))return snapCache.get(a.id);let c=document.createElement('canvas'),x=c.getContext('2d');c.width=a.w;c.height=a.h;x.textBaseline='middle';for(const it of a.items){if(it.k==='b'){x.fillStyle=it.c;x.fillRect(it.x,it.y,it.w,it.h)}else{x.font=a.fonts[it.f];x.fillStyle=it.c;x.fillText(it.t,it.x,it.y,it.w+2)}}let u=c.toDataURL('image/png');snapCache.set(a.id,u);return u}
