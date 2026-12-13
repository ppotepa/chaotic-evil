'use strict';
let snip=null;const snapCache=new Map();
function capture(){if(snip||!state.started||!$('#overlay').classList.contains('hidden'))return;$('#startMenu').classList.add('hidden');$('#timeMenu').classList.add('hidden');$('#toast').classList.add('hidden');hideTutorial();let layer=document.createElement('div');layer.className='snip-layer';layer.tabIndex=-1;layer.innerHTML=`<div class="snip-hint">${esc(L('Przeciągnij, aby zaznaczyć fragment ekranu. Kliknij okno, aby zapisać je całe. Esc anuluje.','Drag to select part of the screen. Click a window to keep all of it. Esc cancels.'))}</div><div class="snip-box hidden"></div>`;document.body.appendChild(layer);snip={layer,x:0,y:0,down:false};
layer.addEventListener('pointerdown',e=>{if(e.button!==0){endSnip();return}snip.down=true;snip.x=e.clientX;snip.y=e.clientY;layer.setPointerCapture(e.pointerId);layer.classList.add('dragging');drawSnip(e)});
layer.addEventListener('pointermove',e=>{if(snip?.down)drawSnip(e)});
layer.addEventListener('pointerup',e=>{if(!snip?.down)return;let r=snipRect(e);endSnip();takeSnip(r,e.clientX,e.clientY)});
layer.addEventListener('contextmenu',e=>{e.preventDefault();endSnip()});layer.focus()}
function snipRect(e){return {left:Math.min(snip.x,e.clientX),top:Math.min(snip.y,e.clientY),right:Math.max(snip.x,e.clientX),bottom:Math.max(snip.y,e.clientY)}}
function drawSnip(e){let r=snipRect(e),b=snip.layer.querySelector('.snip-box');b.classList.remove('hidden');Object.assign(b.style,{left:r.left+'px',top:r.top+'px',width:(r.right-r.left)+'px',height:(r.bottom-r.top)+'px'});snip.layer.querySelector('.snip-hint').textContent=Math.round(r.right-r.left)+' × '+Math.round(r.bottom-r.top)}
function endSnip(){if(!snip)return;snip.layer.remove();snip=null;queueTutorial()}
// Records what the selection shows: boxes and words painted in stacking order, plus which chat lines fell inside or outside the frame.
function takeSnip(r,px,py){if(r.right-r.left<6&&r.bottom-r.top<6){let w=document.elementFromPoint(px,py)?.closest('.win');if(!w){showToast(L('Nic nie zaznaczono.','Nothing selected.'));return}let b=w.getBoundingClientRect();r={left:b.left,top:b.top,right:b.right,bottom:b.bottom}}
const cut=(a,b)=>({left:Math.max(a.left,b.left),top:Math.max(a.top,b.top),right:Math.min(a.right,b.right),bottom:Math.min(a.bottom,b.bottom)}),empty=c=>c.right-c.left<1||c.bottom-c.top<1;
let root=$('.frame');r=cut(r,root.getBoundingClientRect());let W=Math.round(r.right-r.left),H=Math.round(r.bottom-r.top);if(W<4||H<4)return;
let items=[],fonts=[],rng=document.createRange();
const fill=cs=>{let c=cs.backgroundColor;if(c&&c!=='transparent'&&!/,\s*0\)$/.test(c))return c;if(/gradient/.test(cs.backgroundImage)){let g=cs.backgroundImage.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}\b/i);if(g)return g[0]}return ''};
const font=cs=>{let f=(cs.fontStyle==='italic'?'italic ':'')+(Number(cs.fontWeight)>=600||cs.fontWeight==='bold'?'bold ':'')+cs.fontSize+' '+cs.fontFamily,i=fonts.indexOf(f);if(i<0){fonts.push(f);i=fonts.length-1}return i};
const box=(v,c)=>{if(!empty(v))items.push({k:'b',x:v.left-r.left,y:v.top-r.top,w:v.right-v.left,h:v.bottom-v.top,c})};
const word=(t,b,cs,clip)=>{let cx=(b.left+b.right)/2,cy=(b.top+b.bottom)/2;if(cx<clip.left||cx>clip.right||cy<clip.top||cy>clip.bottom)return;if(cs.textTransform==='uppercase')t=t.toUpperCase();items.push({k:'t',x:b.left-r.left,y:cy-r.top,w:b.right-b.left,t,f:font(cs),c:cs.color})};
const zi=n=>{if(n.nodeType!==1)return 0;let cs=getComputedStyle(n);return cs.position==='static'?0:parseInt(cs.zIndex)||0};
const walk=(el,clip)=>{if(items.length>6000||/^(tutorialLayer|ego|toast)$/.test(el.id)||/^(SCRIPT|STYLE|svg|SELECT)$/.test(el.tagName))return;let cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden'||cs.opacity==='0')return;
 let b=el.getBoundingClientRect(),v=cut(cut(b,clip),r);
 if(!empty(v)){let c=fill(cs);if(c)box(v,c);for(const[side,rect]of[['Top',{left:b.left,top:b.top,right:b.right,bottom:b.top+parseFloat(cs.borderTopWidth)}],['Bottom',{left:b.left,top:b.bottom-parseFloat(cs.borderBottomWidth),right:b.right,bottom:b.bottom}],['Left',{left:b.left,top:b.top,right:b.left+parseFloat(cs.borderLeftWidth),bottom:b.bottom}],['Right',{left:b.right-parseFloat(cs.borderRightWidth),top:b.top,right:b.right,bottom:b.bottom}]])if(cs['border'+side+'Style']!=='none'&&parseFloat(cs['border'+side+'Width'])>0)box(cut(rect,v),cs['border'+side+'Color']);
  if((el.tagName==='INPUT'&&!/^(checkbox|radio|range|button|submit|hidden)$/.test(el.type)||el.tagName==='TEXTAREA')&&el.value){let x=b.left+parseFloat(cs.paddingLeft)+parseFloat(cs.borderLeftWidth),top=b.top+parseFloat(cs.paddingTop)+parseFloat(cs.borderTopWidth),lh=parseFloat(cs.fontSize)*1.25;el.value.split('\n').slice(0,8).forEach((line,i)=>{if(line)word(line,{left:x,right:x+line.length*parseFloat(cs.fontSize)*.55,top:top+i*lh,bottom:top+(i+1)*lh},cs,cut(cut(b,clip),r))});return}}
 if(el.tagName==='TEXTAREA')return;
 let inner=cs.overflowX!=='visible'||cs.overflowY!=='visible'?cut(clip,b):clip;if(empty(cut(inner,r))&&inner!==clip)return;
 let kids=[...el.childNodes].map((n,i)=>[n,zi(n),i]).sort((a,b)=>a[1]-b[1]||a[2]-b[2]);
 for(const[n]of kids){if(n.nodeType===1)walk(n,inner);else if(n.nodeType===3&&n.data.trim()){rng.selectNodeContents(n);if(empty(cut(cut(rng.getBoundingClientRect(),inner),r)))continue;let area=cut(inner,r);for(const m of n.data.matchAll(/\S+/g)){rng.setStart(n,m.index);rng.setEnd(n,m.index+m[0].length);let q=rng.getClientRects()[0];if(q)word(m[0],q,cs,area)}}}};
let desk=getComputedStyle($('#desktop')).backgroundColor;items.push({k:'b',x:0,y:0,w:W,h:H,c:desk&&!/,\s*0\)$/.test(desk)?desk:'#3a6ea5'});
walk(root,{left:-1e6,top:-1e6,right:1e6,bottom:1e6});
let chat=$('#win-chat'),npc=null,messages=[],omitted=0,partial=0;
if(chat&&!chat.classList.contains('minimized')){let id=state.activeNpc,all=state.chats[id],idx=[],pane=chat.querySelector('.messages');chat.querySelectorAll('.msg[data-msg]').forEach(m=>{let b=m.getBoundingClientRect(),v=cut(cut(b,pane.getBoundingClientRect()),r);if(empty(v))return;let hit=document.elementFromPoint((v.left+v.right)/2,(v.top+v.bottom)/2);if(!hit||!m.contains(hit))return;let i=Number(m.dataset.msg);if(!all[i])return;idx.push(i);if((v.right-v.left)*(v.bottom-v.top)<b.width*b.height*.9)partial++});
 if(idx.length){npc=id;messages=idx.map(i=>{let m=all[i];return {i,who:m.who,at:m.at,text:msgtext(m),day:m.day??0}});let days=new Set(messages.map(m=>m.day));omitted=all.filter((m,i)=>days.has(m.day??0)&&!idx.includes(i)).length}}
let top=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2)?.closest('.win'),key=top?.dataset.key;
let a=makeSnipArchive({npc,appKey:key,displayName:npc?name(npc):top?.querySelector('.titletext')?.textContent||L('Pulpit','Desktop'),app:key&&configs[key]?configs[key].title():'',w:W,h:H,fonts,items:items.map(it=>({...it,x:Math.round(it.x),y:Math.round(it.y),w:Math.round(it.w),...(it.h!==undefined?{h:Math.round(it.h)}:{})})),messages,omitted,partial});
let flash=document.createElement('div');flash.className='snip-flash';document.body.appendChild(flash);setTimeout(()=>flash.remove(),400);soundscape.cue('capture');
if(!storeSnip(a)){tutorialDid(3);showToast(L('Ten zrzut jest już w dokumentach.','This capture is already in My Documents.'));return}
selectedArchive=a.id;save();if(!storageOK)showToast(L('Brak miejsca na zapis. Usuń stare zrzuty.','Storage is full. Delete old captures.'));renderApp('archive');{let st=a.npc&&(a.messages||[]).some(m=>m.who!=='it')?WORLD.holdStamp(state,a.npc):null;if(st)ego(st)};tutorialDid(3);if(storageOK)showToast(L('Zapisano w Moje dokumenty / Obrazy.','Saved to My Documents / Pictures.')+' '+a.filename)}
// The archive record of a capture (docs/world-model.md). takeSnip passes what it painted (items, fonts, size); the headless helpers pass only messages.
function makeSnipArchive(o){const npc=o.npc||null,messages=o.messages||[],id=o.id||'a'+Date.now();
 return {id,kind:'snip',npc,appKey:o.appKey||'desktop',owners:npc?[npc,'it']:['it'],shown:messages.length,displayName:o.displayName||(npc?name(npc):L('Pulpit','Desktop')),app:o.app||'',created:date()+' '+clock(),day:state.day,minute:state.minute||0,year:year(),filename:o.filename||'capture_'+String(state.day).padStart(4,'0')+'_'+String(o.id||Date.now()).slice(-8)+'.png',w:o.w||320,h:o.h||200,fonts:o.fonts||[],items:o.items||[],messages,omitted:o.omitted||0,partial:o.partial||0,region:state.region}}
// Files a capture in My Documents and in the world (provenance). Null when the same picture is already there.
function storeSnip(a){if(state.archives.some(x=>x.kind==='snip'&&x.day===a.day&&x.w===a.w&&x.h===a.h&&JSON.stringify(x.items)===JSON.stringify(a.items)&&(a.items.length||x.id===a.id)))return null;state.archives.unshift(a);WORLD.registerCapture(state,a);return a}
// Headless "select these chat lines" (no DOM): keeps the lines of state.chats[npc] at the given indexes, counts the other lines of those days as omitted
// and a frame that cut a line in half as partial. Returns the stored archive.
function snipChatFrame(npc,idx,o={}){const all=state.chats[npc]||[],keep=idx.filter(i=>all[i]);
 const messages=keep.map(i=>({i,who:all[i].who,at:all[i].at,text:msgtext(all[i]),day:all[i].day??0})),days=new Set(messages.map(m=>m.day));
 const omitted=all.filter((m,i)=>days.has(m.day??0)&&!keep.includes(i)).length;
 return storeSnip(makeSnipArchive({npc,appKey:'chat',app:profile('chat'),id:o.id,messages,omitted,partial:o.partial||0,items:[{k:'chat',n:npc,i:keep}]}))}
function snipImage(a){if(snapCache.has(a.id))return snapCache.get(a.id);let c=document.createElement('canvas'),x=c.getContext('2d');c.width=a.w;c.height=a.h;x.textBaseline='middle';for(const it of a.items){if(it.k==='b'){x.fillStyle=it.c;x.fillRect(it.x,it.y,it.w,it.h)}else{x.font=a.fonts[it.f];x.fillStyle=it.c;x.fillText(it.t,it.x,it.y,it.w+2)}}let u=c.toDataURL('image/png');snapCache.set(a.id,u);return u}
// Captures a whole window the way a click in snip mode does (EGO's "Zrób to"): the same record, the same archive. Returns false when it could not.
function captureWindow(el){if(!el||!state.started||typeof document==='undefined')return false;const b=el.getBoundingClientRect();if(b.width<4||b.height<4)return false;takeSnip({left:b.left,top:b.top,right:b.right,bottom:b.bottom},(b.left+b.right)/2,(b.top+b.bottom)/2);return true}
