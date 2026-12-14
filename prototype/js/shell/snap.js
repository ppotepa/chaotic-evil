'use strict';
globalThis.OS=globalThis.OS||{};
/* The page side of OS.capture (shell/os.js): the selection mode (a layer over the page that the player drags a frame on) and the layout walk,
 * which records what a region of the page shows: boxes and words painted in stacking order, and which chat lines fell inside the frame.
 * It knows nothing about the archive: the game turns the layout into a record (capture.js, OS.capture.sink). page.js gives these to the view. */
OS.snap=(()=>{
let snip=null;
const cut=(a,b)=>({left:Math.max(a.left,b.left),top:Math.max(a.top,b.top),right:Math.min(a.right,b.right),bottom:Math.min(a.bottom,b.bottom)});
const empty=c=>c.right-c.left<1||c.bottom-c.top<1;

const active=()=>!!snip;
function end(){if(!snip)return;snip.layer.remove();snip=null;queueTutorial()}
const rectOf=e=>({left:Math.min(snip.x,e.clientX),top:Math.min(snip.y,e.clientY),right:Math.max(snip.x,e.clientX),bottom:Math.max(snip.y,e.clientY)});
function draw(e){
  const r=rectOf(e),b=snip.layer.querySelector('.snip-box');
  b.classList.remove('hidden');
  Object.assign(b.style,{left:r.left+'px',top:r.top+'px',width:(r.right-r.left)+'px',height:(r.bottom-r.top)+'px'});
  snip.layer.querySelector('.snip-hint').textContent=Math.round(r.right-r.left)+' × '+Math.round(r.bottom-r.top);
}
// pick(done): the selection mode. done({layout}|{nothing:true}|null) is called when the player lets go of the button.
function pick(done){
  OS.start.hide();$('#timeMenu').classList.add('hidden');hideTutorial();
  const layer=document.createElement('div');
  layer.className='snip-layer';layer.tabIndex=-1;
  layer.innerHTML=`<div class="snip-hint">${esc(L('Kliknij okno, aby zapisać je całe. Możesz też przeciągnąć i zaznaczyć fragment ekranu. Esc anuluje.','Click a window to keep all of it. You can also drag to select part of the screen. Esc cancels.'))}</div><div class="snip-box hidden"></div>`;
  document.body.appendChild(layer);
  snip={layer,x:0,y:0,down:false};
  layer.addEventListener('pointerdown',e=>{if(e.button!==0){end();return}snip.down=true;snip.x=e.clientX;snip.y=e.clientY;layer.setPointerCapture(e.pointerId);layer.classList.add('dragging');draw(e)});
  layer.addEventListener('pointermove',e=>{if(snip&&snip.down)draw(e)});
  layer.addEventListener('pointerup',e=>{if(!snip||!snip.down)return;const r=rectOf(e);end();done(measure({region:r,at:{x:e.clientX,y:e.clientY}}))});
  layer.addEventListener('contextmenu',e=>{e.preventDefault();end()});
  layer.focus();
}

// measure({window:app}|{region:{left,top,right,bottom},at:{x,y}}) -> {layout} | {nothing:true} | null (too small, or no such window)
function measure(o){
  let r,fullWindow=!!o.window;
  if(o.window){
    const el=document.getElementById('win-'+o.window);
    if(!el||!state.started)return null;
    const b=el.getBoundingClientRect();
    if(b.width<4||b.height<4)return null;
    r={left:b.left,top:b.top,right:b.right,bottom:b.bottom};
  }else{
    r=o.region;
    if(r.right-r.left<6&&r.bottom-r.top<6){   // a click: the window under the pointer
      const w=document.elementFromPoint(o.at.x,o.at.y)?.closest('.win');
      if(!w)return {nothing:true};
      fullWindow=true;
      const b=w.getBoundingClientRect();
      r={left:b.left,top:b.top,right:b.right,bottom:b.bottom};
    }
  }
  const layout=walk(r);
  layout.fullWindow=fullWindow;
  if(!layout)return null;
  const flash=document.createElement('div');flash.className='snip-flash';document.body.appendChild(flash);setTimeout(()=>flash.remove(),400);
  return {layout};
}

function walk(r){
  const root=$('.frame');
  r=cut(r,root.getBoundingClientRect());
  const W=Math.round(r.right-r.left),H=Math.round(r.bottom-r.top);
  if(W<4||H<4)return null;
  const items=[],fonts=[],rng=document.createRange();
  const fill=cs=>{let c=cs.backgroundColor;if(c&&c!=='transparent'&&!/,\s*0\)$/.test(c))return c;if(/gradient/.test(cs.backgroundImage)){let g=cs.backgroundImage.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}\b/i);if(g)return g[0]}return ''};
  const font=cs=>{let f=(cs.fontStyle==='italic'?'italic ':'')+(Number(cs.fontWeight)>=600||cs.fontWeight==='bold'?'bold ':'')+cs.fontSize+' '+cs.fontFamily,i=fonts.indexOf(f);if(i<0){fonts.push(f);i=fonts.length-1}return i};
  const box=(v,c)=>{if(!empty(v))items.push({k:'b',x:v.left-r.left,y:v.top-r.top,w:v.right-v.left,h:v.bottom-v.top,c})};
  const word=(t,b,cs,clip)=>{let cx=(b.left+b.right)/2,cy=(b.top+b.bottom)/2;if(cx<clip.left||cx>clip.right||cy<clip.top||cy>clip.bottom)return;if(cs.textTransform==='uppercase')t=t.toUpperCase();items.push({k:'t',x:b.left-r.left,y:cy-r.top,w:b.right-b.left,t,f:font(cs),c:cs.color})};
  const zi=n=>{if(n.nodeType!==1)return 0;let cs=getComputedStyle(n);return cs.position==='static'?0:parseInt(cs.zIndex)||0};
  const visit=(el,clip)=>{if(items.length>6000||/^(tutorialLayer|ego|toast)$/.test(el.id)||/^(SCRIPT|STYLE|svg|SELECT)$/.test(el.tagName))return;let cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden'||cs.opacity==='0')return;
    let b=el.getBoundingClientRect(),v=cut(cut(b,clip),r);
    if(!empty(v)){let c=fill(cs);if(c)box(v,c);for(const[side,rect]of[['Top',{left:b.left,top:b.top,right:b.right,bottom:b.top+parseFloat(cs.borderTopWidth)}],['Bottom',{left:b.left,top:b.bottom-parseFloat(cs.borderBottomWidth),right:b.right,bottom:b.bottom}],['Left',{left:b.left,top:b.top,right:b.left+parseFloat(cs.borderLeftWidth),bottom:b.bottom}],['Right',{left:b.right-parseFloat(cs.borderRightWidth),top:b.top,right:b.right,bottom:b.bottom}]])if(cs['border'+side+'Style']!=='none'&&parseFloat(cs['border'+side+'Width'])>0)box(cut(rect,v),cs['border'+side+'Color']);
     if((el.tagName==='INPUT'&&!/^(checkbox|radio|range|button|submit|hidden)$/.test(el.type)||el.tagName==='TEXTAREA')&&el.value){let x=b.left+parseFloat(cs.paddingLeft)+parseFloat(cs.borderLeftWidth),top=b.top+parseFloat(cs.paddingTop)+parseFloat(cs.borderTopWidth),lh=parseFloat(cs.fontSize)*1.25;el.value.split('\n').slice(0,8).forEach((line,i)=>{if(line)word(line,{left:x,right:x+line.length*parseFloat(cs.fontSize)*.55,top:top+i*lh,bottom:top+(i+1)*lh},cs,cut(cut(b,clip),r))});return}}
    if(el.tagName==='TEXTAREA')return;
    let inner=cs.overflowX!=='visible'||cs.overflowY!=='visible'?cut(clip,b):clip;if(empty(cut(inner,r))&&inner!==clip)return;
    let kids=[...el.childNodes].map((n,i)=>[n,zi(n),i]).sort((a,b)=>a[1]-b[1]||a[2]-b[2]);
    for(const[n]of kids){if(n.nodeType===1)visit(n,inner);else if(n.nodeType===3&&n.data.trim()){rng.selectNodeContents(n);if(empty(cut(cut(rng.getBoundingClientRect(),inner),r)))continue;let area=cut(inner,r);for(const m of n.data.matchAll(/\S+/g)){rng.setStart(n,m.index);rng.setEnd(n,m.index+m[0].length);let q=rng.getClientRects()[0];if(q)word(m[0],q,cs,area)}}}};
  const desk=getComputedStyle($('#desktop')).backgroundColor;
  items.push({k:'b',x:0,y:0,w:W,h:H,c:desk&&!/,\s*0\)$/.test(desk)?desk:'#3a6ea5'});
  visit(root,{left:-1e6,top:-1e6,right:1e6,bottom:1e6});
  // the chat lines that fall inside the frame: whole (the point of the line is under the frame) or cut in half
  const chat=$('#win-chat');let lines=null;
  if(chat&&!chat.classList.contains('minimized')){
    const pane=chat.querySelector('.messages');lines=[];
    chat.querySelectorAll('.msg[data-msg]').forEach(m=>{
      const b=m.getBoundingClientRect(),v=cut(cut(b,pane.getBoundingClientRect()),r);
      if(empty(v))return;
      const hit=document.elementFromPoint((v.left+v.right)/2,(v.top+v.bottom)/2);
      if(!hit||!m.contains(hit))return;
      lines.push({i:Number(m.dataset.msg),cut:(v.right-v.left)*(v.bottom-v.top)<b.width*b.height*.9});
    });
  }
  const top=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2)?.closest('.win');
  return {W,H,items,fonts,lines,key:top?.dataset.key||null,title:top?.querySelector('.titletext')?.textContent||''};
}

return {active,cancel:end,pick,measure};
})();
