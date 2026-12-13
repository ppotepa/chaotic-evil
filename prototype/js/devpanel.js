'use strict';
/* Overmind dev panel: the game frame moves to the left and the rest of the screen shows what the engine and the model do.
   Off by default (docs/CONTEXT.md, AGENTS.md: dev diagnostics stay separate). On with ?dev in the URL (./ruin.ps1 -Dev opens it so).
   Reads only: LLM.traces()/status(), PIPE.record, WORLD state, and /api/dev/trace from the local server (RUIN_DEV=1).
   Nothing here is saved or shown to the player. */
const DEVPANEL=(()=>{
const on=/[?&]dev\b/.test(location.search);
if(!on)return {on:false};
document.body.classList.add('devmode');
if(typeof PIPE!=='undefined'&&!PIPE.record)PIPE.record=[];
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const short=(o,n=140)=>{let s=typeof o==='string'?o:JSON.stringify(o);return s&&s.length>n?s.slice(0,n)+'…':s||''};
const hhmm=t=>new Date(t).toTimeString().slice(0,8);
const open=new Set();   // keys of <details> the user opened; kept across re-renders
let tab='live',server={seq:0,items:[],state:'…',provider:null,model:null,calls:null},sig='';

const el=document.createElement('aside');
el.id='devPanel';
el.innerHTML=`<header><b>OVERMIND</b><span id="dvHead"></span><button data-dv="close" title="Hide until reload">×</button></header>
<nav>${['live','model','engine','world','presence','overmind','server'].map(t=>`<button data-dv-tab="${t}">${t}</button>`).join('')}</nav><main id="dvBody"></main><div id="dvLive"></div>`;
document.body.appendChild(el);
el.addEventListener('click',e=>{
  const t=e.target.closest('[data-dv-tab]');if(t){tab=t.dataset.dvTab;sig='';paint()}
  if(e.target.closest('[data-dv="close"]')){el.remove();if(typeof DebugPanels!=='undefined')DebugPanels.off();document.body.classList.remove('devmode');resizeFrame()}
  if(e.target.closest('[data-dv="fast"]')){PRESENCE.speed=20;sig=''}
  if(e.target.closest('[data-dv="slow"]')){PRESENCE.speed=1;sig=''}
  if(e.target.closest('[data-dv="model-on"]'))LLM.enable(true).then(()=>{sig='';paint()});
  if(e.target.closest('[data-dv="model-off"]'))LLM.enable(false).then(()=>{sig='';paint()});
});
el.addEventListener('toggle',e=>{const k=e.target.dataset&&e.target.dataset.k;if(k)e.target.open?open.add(k):open.delete(k)},true);
const det=(k,summary,body)=>`<details data-k="${esc(k)}"${open.has(k)?' open':''}><summary>${summary}</summary>${body}</details>`;
const pre=(label,text)=>text?`<div class="dvl">${label}</div><pre>${esc(text)}</pre>`:'';

async function poll(){
  if(location.protocol==='file:'){server.state='file:// (no server; start ./ruin.ps1 -Dev)';return}
  {
    const r=await LLM.devTrace(server.seq);
    if(r.status===404){server.state='server trace off (start with ./ruin.ps1 -Dev)';return}
    if(!r.body){server.state='server unreachable';return}
    const j=r.body;
    server.state='ok';server.provider=j.provider;server.model=j.model;server.calls=j.calls;
    if(j.items.length){server.items.push(...j.items);server.items=server.items.slice(-60);server.seq=j.seq}
  }
}

function head(){
  const st=typeof LLM!=='undefined'?LLM.status():{};
  const model=st.enabled?`<i class="ok">model on</i> <button data-dv="model-off">off</button>`:`<i class="no">model off</i> <button data-dv="model-on">on</button>`;
  return `day ${state.day} ${typeof clock==='function'?clock():''} · ${esc(server.provider||'?')}${server.model?'/'+esc(server.model):''} · ${model}
    · calls ${st.calls??0} · fallback ${st.fallbacks??0}${st.lastError?` · <i class="no">${esc(st.lastError)}</i>`:''}${st.busy||(typeof LLM!=='undefined'&&LLM.busy)?' · <i class="ok">thinking…</i>':''}`;
}

// Model tab: one row per call. Browser side (WCL sent, raw answer, what the validator kept and why it dropped lines),
// joined with the server side (the prompt the provider saw and its unfiltered answer) by order and task.
function model(){
  const web=(typeof LLM!=='undefined'&&LLM.traces?LLM.traces():[]).slice().reverse();
  const srv=server.items.filter(i=>i.endpoint!=='/api/npc-dialogue'||true).slice().reverse();
  if(!web.length&&!srv.length)return `<p class="dvn">No model calls yet. Turn the model on (header) and write to someone in the chat.</p>`;
  const rows=web.map((t,i)=>{
    const s=srv.find(x=>!x.used&&(x.endpoint||'').endsWith(t.task==='director'?'director':t.task==='classify'?'classify':'reply')&&Math.abs(Date.parse(x.ts)-(t.started+t.ms))<20000);
    if(s)s.used=true;
    const status=t.error?`<i class="no">${esc(t.error)}</i>`:`<i class="ok">${esc(t.accepted.join(' '))}</i>`;
    return det('w'+t.started,`${hhmm(t.started)} <b>${t.task}</b> ${esc(t.npc||'')} · ${t.ms} ms · ${status}${t.rejected.length?` · <i class="no">−${t.rejected.length}</i>`:''}`,
      pre('WCL in (game → server)',t.wcl)+(s&&s.prompt?pre('prompt · system',s.prompt.system)+pre('prompt · user',s.prompt.user):'')+
      (s?pre('model answer (raw)',s.answer):'')+pre('after server filter',t.raw)+
      (t.rejected.length?`<div class="dvl">rejected by WCL.validate</div><pre>${esc(t.rejected.map(r=>r.reason+'  '+(r.raw||'')).join('\n'))}</pre>`:''));
  });
  for(const s of srv)if(!s.used)rows.push(det('s'+s.seq,`${hhmm(s.ts)} <b>${esc(s.endpoint)}</b> · ${s.ms} ms · ${s.outcome==='ok'?'<i class="ok">ok</i>':`<i class="no">${esc(s.outcome)}</i>`} <span class="dvn">(server only)</span>`,
    pre('WCL in',s.wclIn)+(s.prompt?pre('prompt · system',s.prompt.system)+pre('prompt · user',s.prompt.user):'')+pre('model answer (raw)',s.answer)+pre('kept',s.wclOut)));
  for(const s of srv)delete s.used;
  return rows.join('');
}

// Engine tab: every op that went through PIPE.apply (model or offline), newest first, and the world log.
function engine(){
  const rec=(typeof PIPE!=='undefined'&&PIPE.record)||[];
  if(rec.length>400)rec.splice(0,rec.length-400);
  const ops=rec.slice(-120).reverse().map(r=>`<tr class="${r.ok?'':'dvx'}"><td>${r.day}</td><td>${esc(r.task||'')}</td><td><b>${r.op}</b></td><td>${r.ok?'✔':'✖ '+esc(r.reason||'')}</td><td>${esc(short(r.data,110))}</td></tr>`).join('');
  const log=WORLD.ensure(state).log.slice(-60).reverse().map(e=>`<tr><td>${e.day??''}</td><td><b>${esc(e.type)}</b></td><td>${esc(e.npc||e.subject||'')}</td><td>${esc(short(Object.fromEntries(Object.entries(e).filter(([k])=>!['day','type','npc'].includes(k))),120))}</td></tr>`).join('');
  return `<h4>ops applied (${rec.length})</h4><table>${ops||'<tr><td class="dvn">none yet</td></tr>'}</table><h4>world log</h4><table>${log||'<tr><td class="dvn">empty</td></tr>'}</table>`;
}

// World tab: the hidden state per person. Never shown to the player.
function world(){
  const w=WORLD.ensure(state),ids=CATALOG_DATA.NPC_IDS;
  const dims=['trust','clean_hands','usefulness','closeness'];
  const rows=ids.map(id=>{
    const about=w.beliefs.filter(b=>b.subject===id),dom=Object.entries(w.domains[id]||{}).filter(([,v])=>v).map(([d,v])=>d+':'+v).join(' ');
    const img=w.img[id]||{};
    return `<tr class="${w.departed[id]?'dvx':''}"><td><b>${esc(typeof name==='function'?name(id):id)}</b>${w.departed[id]?' (left)':''}</td><td>${dims.map(d=>img[d]??'').join('/')}</td><td>${w.suspect[id]??0}</td><td>${esc(dom)}</td><td>${about.length}</td><td>${esc((w.mem[id]||[]).slice?.(-1)[0]?.text||short(w.mem[id],60)||'')}</td></tr>`;
  }).join('');
  const bel=w.beliefs.slice().sort((a,b)=>b.c-a.c).slice(0,60).map(b=>`<tr><td>${esc(b.holder)}</td><td>→ ${esc(b.subject)}</td><td><b>${esc(b.pred)}</b></td><td>${(+b.c).toFixed?.(2)??b.c}</td><td>${esc((b.via||[]).join('←'))}</td></tr>`).join('');
  return `<h4>people <span class="dvn">image trust/clean/useful/close · suspect · life domains · beliefs about · last memory</span></h4>
  <table><tr class="dvh"><td></td><td>image</td><td>susp</td><td>domains</td><td>bel</td><td>mem</td></tr>${rows}</table>
  <h4>beliefs (${w.beliefs.length}) <span class="dvn">holder → subject · predicate · confidence · via</span></h4><table>${bel||'<tr><td class="dvn">nobody believes anything yet</td></tr>'}</table>`;
}

// Presence tab: true status vs what It sees, the routine of today, and the reply queue (docs/messenger-presence.md).
function presence(){
  if(typeof PRESENCE==='undefined')return '';
  const q=PRESENCE.ensure(state).queue,wd=new Date(BASE+DAY*state.day).getUTCDay(),we=wd===0||wd===6;
  const hm=m=>{m=Math.max(m,1095);return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
  const rows=CATALOG_DATA.NPC_IDS.map(id=>{
    const r=PRESENCE.ROUTINE[id],e=q[id],slots=we?r.we:(r.shift&&Math.floor(state.day/7)%2===0?r.shift:r.wd);
    const st=PRESENCE.status(state,id),sh=PRESENCE.shown(state,id);
    return `<tr><td><b>${esc(name(id))}</b></td><td>${st}${st!==sh?` <span class="dvn">(shown ${sh})</span>`:''}${PRESENCE.typing(id)?' <i class="ok">typing</i>':''}</td><td>${e?`<i class="no">${e.n} waiting · ${PRESENCE.lateMinutes(state,e)} min</i>`:''}</td><td class="dvn">${esc(slots.map(([m,s])=>hm(m)+' '+s).join(' → '))}</td></tr>`;
  }).join('');
  return `<p>replies speed ×${PRESENCE.speed} <button data-dv="fast">×20</button> <button data-dv="slow">×1</button></p><table><tr class="dvh"><td></td><td>status</td><td>queue</td><td>routine today (±10 min)</td></tr>${rows}</table>`;
}
// Overmind tab: what the lab (rules and net) would decide for each message the player sent. Observation only; play is unchanged.
function overmind(){
  if(typeof OVERMIND_BRIDGE==='undefined'||typeof POLICY_LAB==='undefined')return `<p class="dvn">The lab is not loaded.</p>`;
  const wOk=typeof OVERMIND_WEIGHTS!=='undefined'&&OVERMIND_WEIGHTS&&OVERMIND_WEIGHTS.schema===POLICY_LAB.SCHEMA;
  const hd=`<p>weights schema ${esc(typeof OVERMIND_WEIGHTS!=='undefined'?OVERMIND_WEIGHTS.schema:'none')} vs lab ${esc(POLICY_LAB.SCHEMA)} ${wOk?'<i class="ok">match</i>':'<i class="no">mismatch (the net falls back to the rules)</i>'}</p>`;
  const F=['reaction','believe','reveal','suspicion','warn','voice','act','when','close_thread','verify'];
  const rows=OVERMIND_BRIDGE.log.slice().reverse().map(o=>{
    if(o.error)return `<p><i class="no">${esc(o.npc)}: ${esc(o.error)}</i></p>`;
    const tp=Object.entries(o.recognised.tacticProbs).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' '+Math.round(v*100)+'%').join(' · ');
    const r=o.rules.plan,n=o.net&&o.net.plan;
    const tr=F.map(f=>{const diff=n&&String(n[f])!==String(r[f]);return `<tr><td class="dvn">${f}</td><td>${esc(r[f])}</td><td${diff?' class="no"':''}>${n?esc(n[f]):'-'}</td></tr>`}).join('')+
      `<tr><td class="dvn">effects</td><td>${esc((r.effects||[]).join(' '))}</td><td>${n?esc((n.effects||[]).join(' ')):'-'}</td></tr>`;
    const why=(o.rules.why||[]).map(w=>w.f+(w.d!=null?' '+w.d:'')).join(', ');
    const diffs=n?F.filter(f=>String(n[f])!==String(r[f])).length:0;
    return det('o'+o.at,`${esc(o.clock)} <b>${esc(o.npc)}</b> “${esc(short(o.text,50))}” · ${esc(tp)}${diffs?` · <i class="no">${diffs} differ</i>`:''}`,
      `<table><tr class="dvh"><td></td><td>rules</td><td>net</td></tr>${tr}</table><div class="dvl">why</div><pre>${esc(why)}</pre>${pre('situation',JSON.stringify(o.situation))}`);
  }).join('');
  return hd+(rows||'<p class="dvn">Nothing observed yet. Write to someone in the chat.</p>');
}
function serverTab(){
  return `<p>trace: ${esc(server.state)}</p><p>provider: ${esc(server.provider||'?')} · model: ${esc(server.model||'-')}</p>
  <pre>${esc(JSON.stringify(server.calls,null,1)||'')}</pre><pre>${esc(JSON.stringify(typeof LLM!=='undefined'?LLM.status():{},null,1))}</pre>`;
}

function paint(){
  const st=typeof LLM!=='undefined'?LLM.status():{};
  const s=[tab,state.day,state.minute,tab==='presence'?Math.floor(Date.now()/2000):0,JSON.stringify(state.presence||{}),st.calls,st.busy,st.enabled,server.seq,server.state,(PIPE.record||[]).length,WORLD.ensure(state).log.length,(LLM.traces?LLM.traces().length:0),typeof OVERMIND_BRIDGE!=='undefined'?OVERMIND_BRIDGE.log.length:0].join('|');
  el.querySelector('#dvHead').innerHTML=head();
  el.querySelectorAll('[data-dv-tab]').forEach(b=>b.classList.toggle('on',b.dataset.dvTab===tab));
  const lv=el.querySelector('#dvLive'),isLive=tab==='live';
  lv.hidden=!isLive;el.querySelector('#dvBody').hidden=isLive;
  if(isLive){if(typeof DebugPanels!=='undefined')DebugPanels.mountRight(lv);return}
  if(s===sig)return;
  sig=s;
  const body=el.querySelector('#dvBody'),y=body.scrollTop;
  try{body.innerHTML=({model,engine,world,presence,overmind,server:serverTab})[tab]()}catch(e){body.innerHTML=`<pre>${esc(e.stack||e)}</pre>`}
  body.scrollTop=y;
}
setInterval(()=>{poll().then(paint)},1500);
setInterval(paint,700);
resizeFrame();poll().then(paint);
return {on:true,paint};
})();
