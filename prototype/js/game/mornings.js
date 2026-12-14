'use strict';
/* Mornings: a place to return to (docs/director-review.md section 7, rule 8). Every morning, after the boot, the state is saved as a snapshot,
   one per game day, in localStorage under 'ce-morning-<day>'. The reckoning (and EGO's "nie wygramy" line) offers "Wróć do poranka".
     MORNINGS.save(state)     the snapshot of this morning (called where the boot finishes; only in the first hour of the day, never after the end)
     MORNINGS.list()          [{day, minute, date}] by day, oldest first
     MORNINGS.restore(day)    loads that morning (later mornings are dropped, the player's settings stay) and redraws the desktop; true when done
     MORNINGS.open()          a dialog listing the mornings by date (drawn by the shell: shell/mornings-view.js; null without a page)
     MORNINGS.setView(draw, after)   the shell registers draw(items, restore) for the list and after(day) for what the page does when a morning came back
     MORNINGS.setStorage(s)   replace the storage (tests); a failing storage is ignored silently. */
const MORNINGS=(()=>{
  const PREFIX='ce-morning-',LAST_DAY=8;
  let store=null,custom=false;
  const box=()=>custom?store:STORAGE.box();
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
      if(r&&r.state)out.push({day:d,minute:r.minute,date:dateAt(d)});
    }
    return out;
  }
  function restore(day){
    const r=read(day);
    if(!r||!r.state)return false;
    const next=r.state;
    if(state)SETTINGS.restore(SETTINGS.CARRIED,SETTINGS.keep(SETTINGS.CARRIED),next,true);   // the player's settings stay
    next.over=false;next.ending=null;next.ui={booting:false,hold:0};
    state=next;
    BUS.emit(state,'session.reset',{cause:'restore',day},'shell');
    try{const s=box();for(let d=day+1;d<=LAST_DAY;d++)s&&s.removeItem(keyOf(d))}catch{}
    if(returned)returned(day);else save();
    return true;
  }
  // The shell draws the list and does the page's part of a return: it registers how (shell/mornings-view.js). Without a page, a return only saves.
  let screen=null,returned=null;
  const setView=(draw,after)=>{screen=draw;returned=after};
  const open=()=>screen?screen(list(),restore):null;
  return {save:snap,list,restore,open,setStorage,setView};
})();
if(typeof module!=='undefined'&&module.exports)module.exports={MORNINGS};
