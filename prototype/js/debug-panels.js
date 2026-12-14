'use strict';
/* Debug side panels (dev only, ?dev). Left: It's Pip-Boy (read-only view of the world). Right: Overmind at work (live view mounted
   into the dev panel: plan, neural flow, belief network). Nothing here writes to the game state or is shown to the player.
   See docs/debug-panels.md. */
const DebugPanels=(()=>{
const on=/[?&]dev\b/.test(location.search);
if(!on)return {on:false,mountRight(){},off(){}};
const LEFT=300,RIGHT=360;
const $q=(r,s)=>r.querySelector(s);
const tx=L;   // the one two-language helper (state.js)
const nm=id=>{try{return name(id)}catch{return id}};
const world=()=>WORLD.ensure(state);

// ---- layout: three columns (300 | game | 360). boot.js resizeFrame keeps its own math; ours runs after it. ----
function layout(){
  if(!document.body.classList.contains('devmode'))return;
  const right=document.getElementById('devPanel')?RIGHT:0,left=document.getElementById('pipBoy')?LEFT:0;
  const w=innerWidth-left-right,h=innerHeight,s=Math.max(.22,Math.min((w-24)/960,(h-24)/720,1.7));
  scaleFactor=s;
  const r=document.documentElement.style;
  r.setProperty('--scale',s);
  r.setProperty('--dbg-left',Math.round(left+(w-960*s)/2)+'px');
  r.setProperty('--dbg-top',Math.max(0,Math.round((h-720*s)/2))+'px');
  document.querySelectorAll('.win:not(.max)').forEach(x=>{try{fit(x)}catch{}});
}
onResizeFrame(layout);
window.addEventListener('resize',layout);

// ================= LEFT: Pip-Boy =================
const PIP_TABS=[['stat','STAT','STAT'],['img','OBRAZ','IMAGE'],['files','AKTA','FILES'],['time','CZAS','TIME']];
let pipTab='stat',pipSig='',pip=null;
const DIMS=[['trust','Trust','trust'],['clean_hands','Clean hands','clean_hands'],['usefulness','Usefulness','usefulness'],['closeness','Closeness','closeness']];
const bar=(v,max=100,cls='')=>{const p=Math.max(0,Math.min(100,v/max*100));return `<span class="pbar ${cls}"><i style="width:${p.toFixed(0)}%"></i></span>`};
const row=(k,v)=>`<div class="prow"><span>${escPlain(k)}</span><b>${v}</b></div>`;
const ids=()=>CATALOG_DATA.NPC_IDS.filter(id=>state.contacts&&state.contacts[id]);

function pipStat(){
  const w=world(),n=ids(),avg=d=>n.length?n.reduce((a,id)=>a+((w.img[id]||{})[d]??50),0)/n.length:0;
  const susp=n.map(id=>w.suspect[id]||0),sMax=Math.max(0,...susp);
  const left=n.filter(id=>w.departed[id]).length;
  return `<div class="pcap">${tx('Stan It','It status')}</div>
  <div class="pgrid"><div>${tx('Dzień','Day')}<b>${state.day}</b></div><div>${tx('Godzina','Time')}<b>${escPlain(clock())}</b></div><div>${tx('Podejrz.','Suspect')}<b>${sMax}/10</b></div><div>${tx('Odeszli','Left')}<b>${left}</b></div></div>
  <div class="pcap">${tx('Obraz u miasta (średnia)','Image in town (avg)')}</div>
  ${DIMS.map(([d,pl,en])=>`<div class="pdim"><span>${tx(pl,en)}</span>${bar(avg(d))}<b>${avg(d).toFixed(0)}</b></div>`).join('')}
  <div class="pcap">${tx('Podejrzenia wobec It','Suspicion of It')}</div>
  ${n.map(id=>`<div class="pdim"><span>${escPlain(nm(id))}</span>${bar(w.suspect[id]||0,10,(w.suspect[id]||0)>=6?'hot':'')}<b>${w.suspect[id]||0}</b></div>`).join('')}
  <div class="pcap">${tx('Zasoby','Stock')}</div>
  ${row(tx('Przechwycenia','Captures'),(state.archives||[]).length)}${row(tx('Przekonania w mieście','Beliefs in town'),w.beliefs.length)}${row('EGO',(w.egoDone||[]).length)}${row(tx('Zdarzenia','Events'),w.log.length)}`;
}
function pipImg(){
  const w=world();
  return `<div class="pcap">${tx('Obraz It vs prawda, osoba po osobie','It picture vs truth, per person')}</div>`+ids().map(id=>{
    const im=w.img[id]||{},aw=(state.contacts[id].params||[])[3],about=w.beliefs.filter(b=>b.holder===id&&b.subject==='it');
    return `<div class="pperson${w.departed[id]?' gone':''}"><h5>${escPlain(nm(id))}${w.departed[id]?' ('+tx('odszedł','left')+')':''}</h5>
    ${DIMS.map(([d,pl,en])=>`<div class="pdim s"><span>${tx(pl,en)}</span>${bar(im[d]??0)}<b>${im[d]??'-'}</b></div>`).join('')}
    <div class="pdim s"><span>${tx('Czujność','Awareness')}</span>${bar(aw??0)}<b>${aw??'-'}</b></div>
    <div class="pnote">${tx('Wie o It','Believes of It')}: ${about.length?about.map(b=>escPlain(b.pred)+' '+Math.round(b.c)).join(', '):'-'}</div></div>`;
  }).join('');
}
function pipFiles(){
  const w=world(),arch=(state.archives||[]).slice(-8).reverse(),mine=w.beliefs.filter(b=>b.holder==='it').sort((a,b)=>b.c-a.c).slice(0,12);
  const caps=arch.map(a=>{const c=w.caps[a.id]||{};return `<div class="pline">${escPlain(a.filename||a.id)} <span>${escPlain(nm(a.npc||'it'))} · ${tx('pokazano','shown')} ${c.shown??'?'}${c.omitted?' · '+tx('pominięto','cut')+' '+c.omitted:''}</span></div>`}).join('');
  const topics=ids().map(id=>{const d=Object.entries(w.domains[id]||{}).filter(([,v])=>v);return d.length?`<div class="pline">${escPlain(nm(id))} <span>${d.map(([k,v])=>escPlain(k)+':'+v).join(' ')}</span></div>`:''}).join('');
  return `<div class="pcap">${tx('Ostatnie przechwycenia','Last captures')}</div>${caps||`<div class="pnote">${tx('brak','none')}</div>`}
  <div class="pcap">${tx('Tematy, które It zna','Topics It knows')}</div>${topics||`<div class="pnote">${tx('brak','none')}</div>`}
  <div class="pcap">${tx('Co It wie (przekonania)','What It believes')}</div>${mine.map(b=>`<div class="pline">${escPlain(nm(b.subject))} <span>${escPlain(b.pred)} · ${Math.round(b.c)}</span></div>`).join('')||`<div class="pnote">${tx('brak','none')}</div>`}`;
}
function pipTime(){
  const w=world(),ev=w.log.slice(-60).reverse();
  return `<div class="pcap">${tx('Dziennik działań It','Log of It\'s actions')}</div>`+(ev.map(e=>{
    const rest=Object.entries(e).filter(([k])=>!['type','day','npc'].includes(k)).map(([k,v])=>k+'='+(typeof v==='object'?JSON.stringify(v):v)).join(' ');
    return `<div class="pline"><u>d${e.day??'-'}</u> <b>${escPlain(e.type)}</b> ${escPlain(nm(e.npc||e.subject||''))}<span>${escPlain(rest.slice(0,70))}</span></div>`;
  }).join('')||`<div class="pnote">${tx('pusto','empty')}</div>`);
}
function paintPip(force){
  if(!pip)return;
  try{
    const w=world(),sig=[pipTab,state.day,state.minute,w.log.length,w.beliefs.length,(state.archives||[]).length,JSON.stringify(w.img),JSON.stringify(w.suspect),innerWidth].join('|');
    if(!force&&sig===pipSig)return;pipSig=sig;
    pip.querySelectorAll('[data-pt]').forEach(b=>b.classList.toggle('on',b.dataset.pt===pipTab));
    const m=$q(pip,'.pmain'),y=m.scrollTop;
    m.innerHTML=({stat:pipStat,img:pipImg,files:pipFiles,time:pipTime})[pipTab]();m.scrollTop=y;
    $q(pip,'.pclock').textContent=`${tx('D','D')}${state.day} ${clock()}`;
  }catch(e){const m=$q(pip,'.pmain');if(m)m.innerHTML=`<pre>${escPlain(e.stack||e)}</pre>`}
}
function buildPip(){
  if(pip||!document.body)return;
  pip=document.createElement('aside');pip.id='pipBoy';
  pip.innerHTML=`<header><b>IT-BOY 2000</b><span class="pclock"></span></header>
  <nav>${PIP_TABS.map(([k,pl,en])=>`<button data-pt="${k}">${tx(pl,en)}</button>`).join('')}</nav>
  <div class="pmain"></div><footer><i></i> ${tx('tylko do debugowania','debug only')}</footer>`;
  document.body.appendChild(pip);
  pip.addEventListener('click',e=>{const b=e.target.closest('[data-pt]');if(b){pipTab=b.dataset.pt;paintPip(true)}});
  paintPip(true);layout();
}

// ================= RIGHT: Overmind at work =================
const FLOW_K=6,ANIM_MS=600;
let live=null,flow=null,bel=null,lastSeen=0,lastBeliefKeys=null,flashes=new Map(),liveSig='';
const famOf=n=>{const i=n.indexOf(':');return i>0?n.slice(0,i):(/^(F|T|I|A|R|Af)$/.test(n)?'param':n.split('_')[0])};
const HUE={param:200,type:160,style:160,family:30,intent:280,topic:110,privacy:330,img:50,last:0,need:300,mood:340,status:180};
const hueOf=f=>{let h=0;for(const c of f)h=(h*31+c.charCodeAt(0))%360;return HUE[f]??h};

function fitCanvas(c){
  const r=c.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);
  if(!r.width)return false;
  const w=Math.round(r.width*d),h=Math.round(r.height*d);
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);return {g,w:r.width,h:r.height};
}
// Flow layout: node positions per column; input nodes grouped by feature family with small gaps.
function flowGeometry(names,W,H){
  const colX=[14,W*.22,W*.4,W*.58],top=14,bot=H-14,cols=[];
  const groups=[];let prev=null;
  names.forEach((n,i)=>{const f=famOf(n);if(f!==prev){groups.push([]);prev=f}groups[groups.length-1].push(i)});
  const gap=4,span=bot-top-gap*(groups.length-1),step=span/names.length,inp=new Array(names.length);
  let y=top;groups.forEach(g=>{g.forEach(i=>{inp[i]=[colX[0],y+step/2];y+=step});y+=gap});
  cols.push(inp);
  for(let l=1;l<=2;l++){const n=96,s=(bot-top)/n;cols.push(Array.from({length:n},(_,i)=>[colX[l],top+s*(i+.5)]))}
  const heads=Object.keys(VOCAB.HEADS),s=(bot-top)/heads.length;
  cols.push(heads.map((_,i)=>[colX[3],top+s*(i+.5)]));
  return {cols,heads,groups};
}
function drawFlow(t){
  const f=fitCanvas(flow.canvas);if(!f||!flow.act)return;
  const {g,w,h}=f,A=flow.act,geo=flow.geo&&flow.geo.w===w&&flow.geo.h===h?flow.geo:(flow.geo=Object.assign(flowGeometry(A.names,w,h),{w,h}));
  g.clearRect(0,0,w,h);
  const p=Math.max(0,Math.min(1,t)),rev=l=>Math.max(0,Math.min(1,p*4-l)); // layer l lights up during its quarter of the animation
  // edges first (under the nodes); only the top-k contributions per node
  const edgeSets=[flow.e1,flow.e2];
  for(let l=1;l<=2;l++){
    const a=rev(l);if(a<=0)continue;
    const mx=Math.max(1e-9,...edgeSets[l-1].flat().map(e=>Math.abs(e.v)));
    for(const list of edgeSets[l-1])for(const e of list){
      const [x1,y1]=geo.cols[l-1][e.from],[x2,y2]=geo.cols[l][e.to],s=Math.abs(e.v)/mx;
      g.strokeStyle=e.v>0?`hsla(165,100%,60%,${(.08+.5*s)*a})`:`hsla(25,100%,60%,${(.08+.5*s)*a})`;
      g.lineWidth=.4+s*.9;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();
    }
  }
  const ha=rev(3);
  if(ha>0)geo.heads.forEach((n,i)=>{
    const [x2,y2]=geo.cols[3][i];
    const list=flow.eh[n]||[],mx=Math.max(1e-9,...list.map(e=>Math.abs(e.v)));
    for(const e of list){const [x1,y1]=geo.cols[2][e.from],s=Math.abs(e.v)/mx;
      g.strokeStyle=e.v>0?`hsla(165,100%,65%,${(.12+.6*s)*ha})`:`hsla(25,100%,60%,${(.12+.6*s)*ha})`;g.lineWidth=.5+s;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke()}
  });
  // nodes: brightness = activation (normalised per layer)
  for(let l=0;l<=2;l++){
    const v=A.layers[l],mx=Math.max(1e-9,...v),a=l===0?Math.min(1,p*4+.35):rev(l),r=l===0?1.3:2;
    v.forEach((val,i)=>{
      const [x,y]=geo.cols[l][i],b=val/mx;
      if(l===0){g.fillStyle=`hsla(${hueOf(famOf(A.names[i]))},90%,${30+50*b}%,${(.25+.75*b)*a})`}
      else g.fillStyle=`hsla(170,100%,${25+60*b}%,${(.2+.8*b)*a})`;
      g.beginPath();g.arc(x,y,r,0,6.283);g.fill();
    });
  }
  g.font='9px Consolas,monospace';g.textBaseline='middle';
  geo.heads.forEach((n,i)=>{
    const [x,y]=geo.cols[3][i],hd=A.heads[n],pr=hd.probs[hd.argmax],a=ha;
    g.fillStyle=`rgba(255,200,80,${.15+.85*a})`;g.shadowColor='#ffb02e';g.shadowBlur=a*pr*10;
    g.beginPath();g.arc(x,y,2+3*pr*a,0,6.283);g.fill();g.shadowBlur=0;
    g.fillStyle=`rgba(255,226,160,${a})`;g.textAlign='left';g.fillText(`${n}: ${hd.label}`,x+9,y);
  });
  g.fillStyle='#5b6b73';g.textAlign='left';g.textBaseline='top';
  ['input','h1 96','h2 96','heads'].forEach((s,i)=>{const x=i===0?4:geo.cols[i][0][0]-12;g.fillText(i===0?`${A.names.length} in`:s,x,0)});
}
function startFlow(o){
  if(typeof OVERMIND_BRIDGE==='undefined')return;   // optional: the Overmind lab loads only with ?dev
  const A=OVERMIND_BRIDGE.activations(o.situation);
  if(!A){flow.act=null;flow.msg=tx('Wagi nie pasują do schematu; decyzje podejmują reguły.','Weights do not match the lab schema; the rules decide.');return}
  flow.msg='';flow.act=A;
  flow.e1=OVERMIND_BRIDGE.topEdges(A,null,1,FLOW_K);flow.e2=OVERMIND_BRIDGE.topEdges(A,null,2,FLOW_K);flow.eh=OVERMIND_BRIDGE.headEdges(A,null,FLOW_K);
  flow.t0=performance.now();flow.o=o;
  const tops=A.names.map((n,i)=>[n,A.layers[0][i]]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,10);
  flow.text=`<div class="lv-k">${tx('najsilniejsze cechy','top features')}</div><div class="lv-chips">${tops.map(([n,v])=>`<span>${escPlain(n)} <b>${v.toFixed(2)}</b></span>`).join('')}</div>
  <div class="lv-k">${tx('głowice (wybór, pewność)','heads (choice, confidence)')}</div><div class="lv-chips">${Object.entries(A.heads).map(([n,h])=>`<span>${escPlain(n)} <b>${escPlain(h.label)}</b> ${Math.round(h.probs[h.argmax]*100)}%</span>`).join('')}</div>`;
  tick();
}
function tick(){
  if(!flow||!flow.act)return;
  const t=(performance.now()-flow.t0)/ANIM_MS;
  drawFlow(Math.min(1,t));
  if(t<1&&!flow.raf)flow.raf=requestAnimationFrame(()=>{flow.raf=0;tick()});
}

function planHtml(o){
  if(!o)return `<p class="lv-n">${tx('Czekam na wiadomość do kogoś w czacie.','Waiting for a message to someone in the chat.')}</p>`;
  if(o.error)return `<p class="lv-bad">${escPlain(o.npc)}: ${escPlain(o.error)}</p>`;
  const F=['reaction','believe','reveal','suspicion','warn','voice','act','when','close_thread','verify'],r=o.rules.plan,n=o.net&&o.net.plan;
  const tp=Object.entries(o.recognised.tacticProbs).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${escPlain(k)} ${Math.round(v*100)}%`).join(' · ');
  return `<div class="lv-msg"><b>${escPlain(o.npc)}</b> <span>${escPlain(o.clock)}</span> &ldquo;${escPlain(o.text.slice(0,60))}&rdquo;</div><div class="lv-n">${tp}</div>
  <table class="lv-t"><tr><th></th><th>${tx('reguły','rules')}</th><th>${tx('sieć','net')}</th></tr>${F.map(f=>{const d=n&&String(n[f])!==String(r[f]);return `<tr><td>${f}</td><td>${escPlain(r[f])}</td><td class="${d?'d':''}">${n?escPlain(n[f]):'-'}</td></tr>`}).join('')}</table>`;
}

// Belief network: ring layout, holder -> subject. New edges flash.
function beliefPairs(){
  const m=new Map();
  for(const b of world().beliefs){const k=b.holder+'>'+b.subject,e=m.get(k)||{h:b.holder,s:b.subject,n:0,c:0};e.n++;e.c=Math.max(e.c,+b.c||0);m.set(k,e)}
  return m;
}
function drawBel(now){
  const f=fitCanvas(bel.canvas);if(!f)return false;
  const {g,w,h}=f,pairs=beliefPairs(),set=new Set(ids());set.add('it');
  for(const e of pairs.values()){set.add(e.h);set.add(e.s)}
  const nodes=[...set],cx=w/2,cy=h/2,R=Math.min(w,h)/2-24,pos={};
  nodes.forEach((id,i)=>{const a=-Math.PI/2+i/nodes.length*Math.PI*2;pos[id]=[cx+Math.cos(a)*R,cy+Math.sin(a)*R,a]});
  g.clearRect(0,0,w,h);
  g.strokeStyle='rgba(80,120,140,.18)';g.lineWidth=1;g.beginPath();g.arc(cx,cy,R,0,6.283);g.stroke();
  let live=false;
  for(const [k,e] of pairs){
    if(!pos[e.h]||!pos[e.s]||e.h===e.s)continue;
    const [x1,y1]=pos[e.h],[x2,y2]=pos[e.s],fl=flashes.get(k),age=fl?(now-fl)/900:1,flash=age<1?1-age:0;
    if(flash>0)live=true;
    const mx=(x1+x2)/2+(cx-(x1+x2)/2)*.45,my=(y1+y2)/2+(cy-(y1+y2)/2)*.45,c=Math.max(.15,Math.min(1,e.c/100));
    g.strokeStyle=flash>0?`rgba(255,${200+55*flash|0},${120+100*flash|0},${.5+.5*flash})`:`rgba(60,220,170,${.12+.45*c})`;
    g.lineWidth=.6+c*1.2+flash*2.2;g.beginPath();g.moveTo(x1,y1);g.quadraticCurveTo(mx,my,x2,y2);g.stroke();
    const ang=Math.atan2(y2-my,x2-mx);g.fillStyle=g.strokeStyle;g.beginPath();g.moveTo(x2,y2);g.lineTo(x2-7*Math.cos(ang-.4),y2-7*Math.sin(ang-.4));g.lineTo(x2-7*Math.cos(ang+.4),y2-7*Math.sin(ang+.4));g.fill();
  }
  g.font='9px Consolas,monospace';g.textAlign='center';g.textBaseline='middle';
  for(const id of nodes){
    const [x,y,a]=pos[id],isIt=id==='it';
    g.fillStyle=isIt?'#ff6b5a':'#7fe8c4';g.shadowColor=g.fillStyle;g.shadowBlur=isIt?10:4;
    g.beginPath();g.arc(x,y,isIt?5:3.5,0,6.283);g.fill();g.shadowBlur=0;
    g.fillStyle='#b7c7cf';const lx=x+Math.cos(a)*14,ly=y+Math.sin(a)*12;g.fillText(isIt?'It':nm(id).slice(0,7),lx,ly);
  }
  return live;
}
function belTick(){
  if(!bel)return;
  const live=drawBel(performance.now());
  if(live&&!bel.raf)bel.raf=requestAnimationFrame(()=>{bel.raf=0;belTick()});
}
function updateBel(){
  const pairs=beliefPairs(),keys=new Set(pairs.keys());
  if(lastBeliefKeys){for(const k of keys)if(!lastBeliefKeys.has(k))flashes.set(k,performance.now())}
  lastBeliefKeys=keys;
  const nb=world().beliefs.length;
  bel.info.textContent=`${nb} ${tx('przekonań','beliefs')} · ${pairs.size} ${tx('łączy','links')}`;
  belTick();
}

function liveRefresh(){
  if(!live||!document.body.contains(live))return;
  const B=typeof OVERMIND_BRIDGE!=='undefined'?OVERMIND_BRIDGE:null,lg=B?B.log:[];   // optional: the Overmind lab loads only with ?dev
  const o=lg.length?lg[lg.length-1]:null;
  if(o&&o.at!==lastSeen){
    lastSeen=o.at;
    $q(live,'#lvPlan').innerHTML=planHtml(o);
    if(o.situation)startFlow(o);else if(o.error)flow.msg=o.error;
    $q(live,'#lvFlowText').innerHTML=flow.msg?`<p class="lv-bad">${escPlain(flow.msg)}</p>`:flow.text||'';
  }
  if(flow.act&&!flow.raf)drawFlow(Math.min(1,(performance.now()-flow.t0)/ANIM_MS));
  updateBel();
}
function mountRight(host){
  if(live&&host.contains(live))return;
  live=document.createElement('div');live.className='lv';
  live.innerHTML=`<section><h4><i></i>${tx('PLAN','PLAN')} <span>${tx('ostatnia wiadomość','last message')}</span></h4><div id="lvPlan">${planHtml(null)}</div></section>
  <section><h4><i></i>${tx('PRZEPŁYW NEURONÓW','NEURAL FLOW')} <span>122 &rarr; 96 &rarr; 96 &rarr; 10</span></h4><canvas id="lvFlow" height="300"></canvas><div id="lvFlowText"></div></section>
  <section><h4><i></i>${tx('SIEĆ PRZEKONAŃ','BELIEF NETWORK')} <span id="lvBelInfo"></span></h4><canvas id="lvBel" height="250"></canvas></section>`;
  host.appendChild(live);
  flow={canvas:$q(live,'#lvFlow'),act:null,msg:'',text:''};bel={canvas:$q(live,'#lvBel'),info:$q(live,'#lvBelInfo')};
  lastSeen=0;lastBeliefKeys=null;
  const o=typeof OVERMIND_BRIDGE!=='undefined'&&OVERMIND_BRIDGE.log.length?OVERMIND_BRIDGE.log.at(-1):null;   // optional: the Overmind lab loads only with ?dev
  if(o&&o.at)lastSeen=0;
  liveRefresh();
}

// ---- timers ----
function boot(){buildPip();layout()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
setInterval(()=>{paintPip(false);liveRefresh()},1000);
// a new message is a game event: refresh at once instead of waiting for the timer
setInterval(()=>{if(typeof OVERMIND_BRIDGE!=='undefined'){const o=OVERMIND_BRIDGE.log.at(-1);if(o&&o.at!==lastSeen)liveRefresh()}},200);   // optional: the Overmind lab loads only with ?dev
window.addEventListener('resize',()=>{if(flow&&flow.act){flow.geo=null;drawFlow(1)}if(bel)belTick()});

function off(){if(pip){pip.remove();pip=null}layout()}
return {on:true,mountRight,off,layout,paintPip};
})();
