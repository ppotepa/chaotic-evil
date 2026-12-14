'use strict';
/* Aktowka (Briefcase): It's map of the town (docs/briefcase.md), last part: the window (map and tables), the file card and the click handlers. model(state, opts) is pure: it builds {nodes, edges, items, hints} from what It knows only: its own claims (world.log), captures it owns, chats, and entries added with Briefcase.learn (state.briefcase.known). It never reads the town's real beliefs unless opts.truth is set (dev mode, the reckoning later). */
const Briefcase=(()=>{
const {D,GRAPH,STALE_DAYS,circleOf,lang,predLabel,facts,model,hints,learn,T,sw,cw,srcw,CIRCLE_WORD,REL_WORD,playerName,nm,itemName,hintText,edgeTip,isDev}=BRIEFCASE_KIT;
/* ------------------------------------------------------------------ window */
const ui={view:'map',sel:null,note:false,truth:false};
const COLOR={sure:'#1f7a3a',likely:'#c07a00',rumour:'#6a7fa0'},DASH={sure:'',likely:'6 3',rumour:'1.5 3'},TRUTH='#8a2be2';
const CIRCLE_FILL={it:'#f4ae22',club:'#cfe7c8',work:'#c8d9f0',family:'#f0d4c8',town:'#e3dfcf'};
function layout(nodes){
  const ring=nodes.filter(n=>n.id!=='it'),pos={it:[260,190]};
  ring.forEach((n,i)=>{const a=-Math.PI/2+i*2*Math.PI/Math.max(1,ring.length);pos[n.id]=[260+Math.cos(a)*205,190+Math.sin(a)*140]});
  return pos;
}
function curve(p,q,bend,r1,r2){
  const dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len;
  const a=[p[0]+ux*r1,p[1]+uy*r1],b=[q[0]-ux*(r2+3),q[1]-uy*(r2+3)];
  const c=[(a[0]+b[0])/2-uy*bend,(a[1]+b[1])/2+ux*bend];
  return {d:`M${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`,mid:[(a[0]+2*c[0]+b[0])/4,(a[1]+2*c[1]+b[1])/4]};
}
function mapSvg(m){
  const pos=layout(m.nodes),R=n=>n.id==='it'?20:14,nodeBy=Object.fromEntries(m.nodes.map(n=>[n.id,n]));
  let s=`<svg class="bc-svg" viewBox="0 0 520 380" role="img" aria-label="${esc(T('Mapa powiązań','Link map'))}"><defs>${Object.keys(COLOR).map(k=>`<marker id="bcA-${k}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="${COLOR[k]}"/></marker>`).join('')}<marker id="bcA-truth" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="${TRUTH}"/></marker></defs>`;
  for(const r of m.relations){const p=pos[r.a],q=pos[r.b];s+=`<line class="bc-rel" x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" data-tip="${esc(nm(r.a)+' — '+nm(r.b)+': '+REL_WORD[r.kind][lang()])}"/>`}
  for(const n of m.nodes)if(n.id!=='it')s+=`<line class="bc-spoke" x1="260" y1="190" x2="${pos[n.id][0]}" y2="${pos[n.id][1]}"/>`;
  if(ui.truth&&m.truth)for(const e of m.truth.edges){const c=curve(pos[e.from]||pos.it,pos[e.to]||pos.it,-26,14,14);
    s+=`<path d="${c.d}" class="bc-truth" stroke="${TRUTH}" marker-end="url(#bcA-truth)" data-tip="${esc('['+T('prawda','truth')+'] '+nm(e.from)+' → '+nm(e.to)+': '+predLabel(e.pred)+' ('+cw(e.word)+')')}"/>`}
  for(const e of m.edges){
    if(!pos[e.from]||!pos[e.to])continue;
    const c=curve(pos[e.from],pos[e.to],22,R(nodeBy[e.from]),R(nodeBy[e.to])),sel=ui.sel&&(e.from===ui.sel||e.to===ui.sel);
    const wrong=ui.truth&&m.truth&&e.preds.some(p=>m.truth.wrong.includes(e.from+'|'+e.to+'|'+p.pred));
    s+=`<g class="bc-edge${e.state!=='current'?' old':''}${sel?' sel':''}${wrong?' wrong':''}" data-tip="${esc(edgeTip(e))}"><path d="${c.d}" fill="none" stroke="${COLOR[e.word]}" stroke-dasharray="${DASH[e.word]}" marker-end="url(#bcA-${e.word})"/><path d="${c.d}" class="hit"/><text x="${c.mid[0].toFixed(1)}" y="${c.mid[1].toFixed(1)}">${esc(predLabel(e.preds[0].pred)+(e.preds.length>1?' +'+(e.preds.length-1):''))}</text></g>`;
  }
  for(const n of m.nodes){
    const p=pos[n.id],r=R(n);
    s+=`<g class="bc-node${ui.sel===n.id?' sel':''}${n.departed?' gone':''}" data-bc="node" data-id="${n.id}" tabindex="0"><circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="${CIRCLE_FILL[n.circle]}"/>${n.departed?`<path d="M${p[0]-6} ${p[1]-6}l12 12m0-12l-12 12"/>`:`<text class="ini" x="${p[0]}" y="${p[1]+4}">${esc(nm(n.id)[0])}</text>`}<text class="nm" x="${p[0]}" y="${p[1]+r+11}">${esc(nm(n.id))}</text></g>`;
  }
  const nuP=new Set(m.items.filter(i=>(ui.nu||new Set()).has(i.id)).map(i=>i.person));
  for(const n of m.nodes)if(nuP.has(n.id)&&pos[n.id])s+=`<text class="bc-newmark" x="${pos[n.id][0]+(n.id==='it'?22:16)}" y="${pos[n.id][1]-10}" font-size="9" fill="#b04a00" font-weight="bold">${esc(T('nowe','new'))}</text>`;
  return s+'</svg>';
}
/* "nowe": what changed since the briefcase was last open (illustration only). A signature per item (id, day, state, confidence word);
   the baseline is the saved set of the previous visit, refreshed when the window was not rendered for a few seconds. */
const sigOf=it=>it.id+'@'+it.day+'/'+it.state+'/'+(it.word||'');
function fresh(m){
  const now=Date.now();
  state.briefcase=state.briefcase||{known:[]};
  if(!ui.baseline||now-(ui.last||0)>3000){ui.baseline=state.briefcase.seen?new Set(state.briefcase.seen):null;state.briefcase.seen=m.items.map(sigOf)}
  ui.last=now;
  const out=new Set();
  if(ui.baseline)for(const it of m.items)if(!ui.baseline.has(sigOf(it)))out.add(it.id);
  return out;
}
const NEW_TAG=()=>`<small class="bc-new" style="color:#b04a00;font-weight:bold"> ${esc(T('nowe','new'))}</small>`;
function listHtml(m){
  const nu=ui.nu||new Set();
  const rows=m.items.map(it=>`<tr class="${it.state}"><td>${esc(itemName(it))}${nu.has(it.id)?NEW_TAG():''}</td><td>${esc(nm(it.person))}</td><td>${esc(srcw(it.src))}${it.kind==='fact'?' ('+esc(cw(it.word))+')':''}</td><td>${esc(sw(it.state))}</td><td>${esc(dateText(it.day))}</td></tr>`).join('');
  return `<div class="bc-list"><table><thead><tr><th>${T('Nazwa','Name')}</th><th>${T('Osoba','Person')}</th><th>${T('Źródło','Source')}</th><th>${T('Stan','State')}</th><th>${T('Data','Date')}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
/* ------------------------------------------------------------------ the file card (Teczka, director-review 6.4) */
const FEM=['marta','ania','kasia','ewa'];
const fem=id=>FEM.includes(id);
const PF=PEOPLE_FILE;
const pick=p=>Array.isArray(p)?p[lang()]:String(p||'');
// "knowsIt" is written about the player in the third person; the card speaks to him.
function toYou(s){
  return lang()?s.replace(/\bit\b/g,'you'):s.replace(/ z nim\b/g,' z tobą').replace(/\b(Poznała|Zna) go\b/g,'$1 cię').replace(/\bmu kiedyś\b/g,'ci kiedyś').replace(/\bPożyczył mu\b/g,'Pożyczył ci');
}
const joinList=a=>a.join(', ');
function imageWords(state,id){
  const im=state.world&&state.world.img&&state.world.img[id];
  if(!im)return T('Dopiero cię poznaje; nic jeszcze o tobie nie sądzi.','Still getting to know you; no opinion of you yet.');
  const he=fem(id);
  const trust=im.trust>=65?T('Ufa ci.','Trusts you.'):im.trust>=45?T('Ufa ci ostrożnie.','Trusts you carefully.'):T('Nie ufa ci.','Does not trust you.');
  const close=im.closeness>=65?T('Czuje się z tobą blisko.','Feels close to you.'):im.closeness>=40?T('Zna cię z rozmów.','Knows you from talking.'):T('Trzyma dystans.','Keeps a distance.');
  const use=im.usefulness>=65?T('Widzi w tobie pomoc.','Sees you as a help.'):im.usefulness<35?T('Nie widzi z ciebie pożytku.','Sees no use in you.'):'';
  const clean=im.clean_hands>=70?T('Uważa cię za uczciwego.','Thinks you are honest.'):im.clean_hands<45?T('Ma wątpliwości co do ciebie.','Has doubts about you.'):'';
  return [trust,close,use,clean].filter(Boolean).join(' ');
}
function holdsLines(state,id,m){
  const w=state.world||{},he=fem(id),out=[];
  const caps=Object.values(w.caps||{}).filter(c=>c.npc===id&&(c.owners||[]).includes('it')).length;
  if(caps)out.push(T(`Zrzuty rozmów: ${caps}`,`Chat captures: ${caps}`));
  const told=(m?m.items:model(state).items).filter(i=>i.kind==='fact'&&i.about===id&&i.src==='told');
  if(told.length){
    const by={};for(const i of told)(by[i.pred]=by[i.pred]||[]).push(nm(i.person));
    out.push(T('Co o '+(he?'niej':'nim')+' powiedziałeś: ','What you told about '+(he?'her':'him')+': ')+Object.entries(by).map(([p,who])=>predLabel(p)+' ('+joinList(who)+')').join('; '));
  }
  return out;
}
// The fields of a person's file: [{k,label,lines}]; empty ones are left out. Pure and read-only; no numbers of hidden stats.
function fileFields(state,id,m){
  const out=[],add=(k,label,lines)=>{lines=(Array.isArray(lines)?lines:[lines]).filter(x=>x&&String(x).trim());if(lines.length)out.push({k,label,lines})};
  const w=state.world||{};
  if(id==='it'){
    const prof=IT_PROFILE,said=(Array.isArray(w.legend)?w.legend:[]).filter(e=>e&&e.from==='it');
    add('who',T('Kim jesteś','Who you are'),playerName());
    add('legend',T('Twoja legenda','Your legend'),prof?pick(prof.about):'');
    const told={};for(const e of said)if(e.to&&typeof e.value==='string'&&e.value&&!/\d/.test(e.value))(told[e.to]=told[e.to]||new Set()).add(e.value);
    const lines=Object.entries(told).map(([to,v])=>nm(to)+': '+joinList([...v]));
    add('told',T('Komu co opowiedziałeś','Who you told what'),lines.length?lines:T('Jeszcze nikomu nie opowiadałeś o sobie.','You have not told anyone about yourself yet.'));
    return out;
  }
  const P=PEOPLE[id],f=PF[id]||{},side=D&&D.SIDE.find(x=>x.id===id),he=fem(id);
  if(P){
    const who=[];
    if(P.age)who.push(T(P.age+' lat','age '+P.age)+(P.home?', '+pick(P.home):''));
    if(P.work)who.push(T('Praca: ','Work: ')+pick(P.work));
    if(P.interests&&P.interests.length)who.push(T('Lubi: ','Likes: ')+P.interests.map(pick).join(', '));
    if(P.about)who.push((lang()?'“':'„')+pick(P.about)+'”');
    if(!who.length&&P.role)who.push(pick(P.role));
    add('who',T('Kim jest','Who they are'),who);
    add('knows',T('Skąd się znacie','How you know each other'),P.knowsIt?toYou(pick(P.knowsIt)):'');
  }else if(side){
    add('who',T('Kim jest','Who they are'),nm(id));
  }
  add('want',T('Czego chce','What they want'),f.want?pick(f.want):'');
  const circle=circleOf(id),know=(GRAPH[id]||[]).filter(x=>x!==id&&x!=='it').map(nm);
  add('circle',T('Z kim trzyma','Who they hold with'),[T('Krąg: ','Circle: ')+CIRCLE_WORD[circle][lang()],know.length?T('Zna: ','Knows: ')+joinList(know):'']);
  add('when',T('Kiedy bywa','When they are around'),f.routine?pick(f.routine):'');
  add('style',T('Jak pisze','How they write'),f.style?pick(f.style):'');
  const hold=holdsLines(state,id,m);
  add('holds',T('Co '+(he?'na nią':'na niego')+' masz','What you have on '+(he?'her':'him')),hold.length?hold:T('Na razie nic.','Nothing yet.'));
  add('image',T('Co o tobie myśli','What they think of you'),imageWords(state,id));
  return out;
}
function fileHtml(state,id,m){
  const fields=fileFields(state,id,m),title=id==='it'?T('Twoja teczka: legenda','Your file: the legend'):T('Teczka: ','File: ')+nm(id);
  const items=(m?m.items:[]).filter(i=>i.person===id||i.about===id).filter(i=>(ui.nu||new Set()).has(i.id));
  return `<h4>${esc(title)}</h4><div class="bc-file" data-file="${esc(id)}">${fields.map(x=>`<div class="bc-field" data-field="${x.k}"><b>${esc(x.label)}</b>${x.lines.map(l=>`<p>${esc(l)}</p>`).join('')}</div>`).join('')}${items.length?`<div class="bc-field"><b>${T('Nowe','New')}</b>${items.map(i=>`<p>${esc(itemName(i))}${NEW_TAG()}</p>`).join('')}</div>`:''}</div>`;
}
const dateText=d=>dateAt(d);
function sideHtml(m){
  const sel=ui.sel&&m.nodes.find(n=>n.id===ui.sel);
  let s='';
  // "Gdzie uderzyć" only when there is something to act on
  if(m.hints.length)s+=`<h4>${T('Gdzie uderzyć','Where to strike')}</h4><ul class="bc-hints">${m.hints.map(h=>`<li class="${h.kind}" data-bc="node" data-id="${h.ids[0]}">${esc(hintText(h))}</li>`).join('')}</ul>`;
  s+=sel?fileHtml(state,sel.id,m):`<h4>${T('Teczki','Files')}</h4><p class="bc-dim">${T('Kliknij osobę na mapie, by otworzyć jej teczkę.','Click a person on the map to open their file.')}</p>`;
  return s;
}
// A true count with a true label: how many files (people) and how many chat captures you hold.
function countText(m){
  const people=m.nodes.filter(n=>n.kind==='npc').length,caps=m.items.filter(i=>i.kind==='capture').length;
  return T('Teczki: ','Files: ')+people+T(' · zrzuty: ',' · captures: ')+caps;
}
function html(){
  const m=model(state,isDev()&&ui.truth?{truth:true}:{}),dev=isDev();
  ui.nu=fresh(m);
  const legend=['club','work','family','town'].map(c=>`<i style="background:${CIRCLE_FILL[c]}"></i>${CIRCLE_WORD[c][lang()]}`).join(' ');
  const keys=`<span class="bc-key"><b class="k-sure"></b>${cw('sure')} <b class="k-likely"></b>${cw('likely')} <b class="k-rumour"></b>${cw('rumour')}</span>`;
  return `<div class="bc"><div class="bc-bar"><button data-bc="view" data-v="map" class="${ui.view==='map'?'on':''}">${T('Mapa','Map')}</button><button data-bc="view" data-v="list" class="${ui.view==='list'?'on':''}">${T('Lista','List')}</button><span class="bc-gap"></span>${dev?`<label class="bc-dev"><input type="checkbox" data-bc="truth" ${ui.truth?'checked':''}> ${T('Pokaż prawdę (debug)','Show truth (debug)')}</label>`:''}<span class="bc-count">${esc(countText(m))}</span></div><div class="bc-main"><div class="bc-view">${ui.view==='map'?mapSvg(m):listHtml(m)}</div><aside class="bc-side">${sideHtml(m)}</aside></div><div class="bc-foot"><span id="bcTip" class="bc-tip">${T('Najedź na linię, aby zobaczyć, co o niej wiesz.','Hover a line to see what you know about it.')}</span><span class="bc-legend">${legend} ${keys}</span></div></div>`;
}
function open(focus){
  if(focus!=null)ui.sel=focus;
  OS.open('briefcase');
}
function rerender(){OS.refresh('briefcase')}
if(typeof document!=='undefined'){   // browser only: a headless game has no page to listen on
  document.addEventListener('click',e=>{
    const b=e.target.closest&&e.target.closest('[data-bc]');if(!b||!b.closest('#win-briefcase'))return;
    switch(b.dataset.bc){case 'view':ui.view=b.dataset.v;break;case 'node':ui.sel=ui.sel===b.dataset.id?null:b.dataset.id;break;case 'truth':ui.truth=!!b.checked;break;}
    rerender();
  });
  document.addEventListener('mouseover',e=>{
    const t=e.target.closest&&e.target.closest('#win-briefcase [data-tip]'),tip=document.getElementById('bcTip');
    if(t&&tip)tip.textContent=t.dataset.tip;
  });
}
return {model,learn,open,html,predLabel,hintText,facts,ui,STALE_DAYS,fileFields,fileHtml,countText};
})();
function briefcaseHtml(){return Briefcase.html()}
