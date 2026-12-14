'use strict';
/* Mornings: a place to return to (docs/director-review.md section 7, rule 8). Every morning, after the boot, the state is saved as a snapshot,
   one per game day, in localStorage under 'ce-morning-<day>'. The reckoning (and EGO's "nie wygramy" line) offers "Wróć do poranka".
     MORNINGS.save(state)     the snapshot of this morning (called where the boot finishes; only in the first hour of the day, never after the end)
     MORNINGS.list()          [{day, minute, date}] by day, oldest first
     MORNINGS.restore(day)    loads that morning (later mornings are dropped, the player's settings stay) and redraws the desktop; true when done
     MORNINGS.open()          a dialog listing the mornings by date
     MORNINGS.setStorage(s)   replace the storage (tests); a failing storage is ignored silently. */
const MORNINGS=(()=>{
  const PREFIX='ce-morning-',LAST_DAY=8,KEEP=['region','sound','volumes','fx','egoFx','textSize','replySpeed','playerName','intro'];
  let store=null,custom=false;
  const box=()=>{if(custom)return store;try{return typeof localStorage!=='undefined'?localStorage:null}catch{return null}};
  const setStorage=s=>{store=s;custom=true};
  const keyOf=d=>PREFIX+d;
  function snap(st){
    try{
      const s=box();
      if(!s||!st||st.over||!st.started||(st.minute||0)>(15*60+60))return false;   // mornings only: the day opens at 15:00
      const copy=JSON.parse(JSON.stringify(st));delete copy.ui;
      const raw=JSON.stringify({day:st.day,minute:st.minute,state:copy});
      try{s.setItem(keyOf(st.day),raw)}
      catch{   // full: drop the oldest mornings, one at a time, then try again
        for(const d of list().map(x=>x.day)){
          if(d===st.day)continue;
          try{s.removeItem(keyOf(d));s.setItem(keyOf(st.day),raw);return true}catch{}
        }
        return false;
      }
      return true;
    }catch{return false}
  }
  function read(day){
    try{const s=box(),raw=s&&s.getItem(keyOf(day));return raw?JSON.parse(raw):null}catch{return null}
  }
  function list(){
    const out=[];
    for(let d=0;d<=LAST_DAY;d++){
      const r=read(d);
      if(r&&r.state)out.push({day:d,minute:r.minute,date:typeof dateAt==='function'?dateAt(d):String(d)});
    }
    return out;
  }
  function restore(day){
    const r=read(day);
    if(!r||!r.state)return false;
    const next=r.state,prefs={};
    for(const k of KEEP)if(state&&k in state)prefs[k]=state[k];
    Object.assign(next,prefs);
    next.over=false;next.ending=null;next.ui={booting:false,hold:0};
    state=next;
    BUS.emit(state,'session.reset',{cause:'restore',day},'shell');
    try{const s=box();for(let d=day+1;d<=LAST_DAY;d++)s&&s.removeItem(keyOf(d))}catch{}
    if(typeof sessionToken==='number')sessionToken++;
    if(typeof resetRuntime==='function')try{resetRuntime()}catch{}
    if(typeof document!=='undefined'){
      document.querySelector('#ending')?.remove();document.querySelector('#mornings')?.remove();
      if(typeof save==='function')save();
      if(typeof freshDesktop==='function')freshDesktop();
      if(typeof endBooting==='function')try{endBooting()}catch{}
      if(typeof showToast==='function')showToast(L('Wróciłeś do poranka: ','You are back at the morning of ')+dateAt(day));
    }else if(typeof save==='function')save();
    return true;
  }
  function open(){
    if(typeof document==='undefined')return null;
    const host=document.querySelector('#windows')||document.body,items=list();
    document.querySelector('#mornings')?.remove();
    const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
    const el=document.createElement('section');
    el.className='end-win morn-win';el.id='mornings';el.setAttribute('role','dialog');el.setAttribute('aria-label',L('Poranki','Mornings'));
    el.style.zIndex=960;
    el.innerHTML=`<div class="end-title">${esc(L('Wróć do poranka','Return to a morning'))}</div><div class="end-body">`+
      (items.length?`<ul class="morn-list">${items.map(x=>`<li><button class="classic" data-morning="${x.day}">${esc(x.date)}</button></li>`).join('')}</ul>`:`<p>${esc(L('Nie ma jeszcze zapisanych poranków.','No mornings are saved yet.'))}</p>`)+
      `<div class="end-actions"><button class="classic" data-morning="close">${esc(L('Zamknij','Close'))}</button></div></div>`;
    host.append(el);
    el.addEventListener('click',e=>{
      const b=e.target.closest&&e.target.closest('[data-morning]');if(!b)return;
      e.stopPropagation();
      if(b.dataset.morning==='close')el.remove();else restore(+b.dataset.morning);
    });
    const f=el.querySelector('button');if(f)f.focus();
    return el;
  }
  return {save:snap,list,restore,open,setStorage};
})();
if(typeof module!=='undefined'&&module.exports)module.exports={MORNINGS};
