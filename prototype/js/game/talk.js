/* TALK: the one place that adds a line to a chat (docs/architecture-review.md 2.2).
 * A line is {id, who, text|pl+us, source, day, at, seenAt} plus the keys other code still reads (min, week, ladder, llm, offline, awaitingReply).
 * add() writes it, counts it as unread when the person wrote it, and emits line.added. a line is seen by the dwell rule below. No page, no real time. */
const TALK=(()=>{
const SOURCES=['player','ego','week','agenda','followup','reply.model','reply.bank','reply.fallback','trace','past'];
const made=new WeakSet();   // every line that passed through add(); the tests ask it, nothing else writes to it
const stamp=st=>({day:st.day??0,minute:st.minute??0});
// add(state, {chat, who='npc', source, text | pair:[pl,us], at, day, sort, ...keys kept on the line}) -> the line, or null when the chat does not exist.
// sort: a scheduled line that is older than the lines already there slides back to its place (lineKey, overmind.js); past lines live in state.past.
function add(state,o){
  const {chat,pair,source,sort,who='npc',...keys}=o;
  if(!SOURCES.includes(source))throw new Error('TALK.add: unknown source '+source);
  const past=source==='past',list=past?((state.past??={})[chat]??=[]):state.chats[chat];
  if(!list)return null;
  // Matter ids in older saves fall back to the row's position (m:<chat>:<index>).
  // A chronologically inserted row would shift those ids, so freeze each legacy
  // position as its string id before changing the array. Numeric ids deliberately
  // preserve the identity that EGO and saved replies already use.
  if(sort&&!past)for(let j=0;j<list.length;j++)if(list[j]&&!list[j].id)list[j].id=String(j);
  const n=state.talk=state.talk||{n:0};
  const m={id:keys.id??'l'+(++n.n),who,source,day:keys.day??state.day,...keys,seenAt:who==='it'||past?stamp(state):null};
  if(pair){m.pl=pair[0];m.us=pair[1]}
  let i=list.length;
  if(sort)while(i>0&&lineKey(list[i-1])>lineKey(m))i--;
  list.splice(i,0,m);
  made.add(m);
  if(who==='npc'&&!past)state.unread[chat]=(state.unread[chat]||0)+1;
  if(!past)BUS.emit(state,'line.added',{chat,id:m.id,who},source);
  return m;
}
/* Seen is an event (docs/game-model.md 14b item 11). A line is seen when its chat stood visible in a focused window for DWELL pulses of play
 * (the shell says it with window.visible; SESSION.onBeat counts the pulses), or at once when the player sends a line there. A script that opens
 * a window gets no shortcut: the dwell applies. A letter is seen when it is the open letter for the dwell. A line or letter with no seenAt key
 * (an old save, a line written by hand) counts as seen; add() gives a person's new line seenAt:null, a letter gets it at mail.received. */
const DWELL=2;
BUS.declare(['window.visible','window.focused','window.closed','window.minimized'],{log:false});
let view=null,beating=false;       // the window in front: {app, what}; what is the contact or the letter on screen
const since=new Map();             // a line or letter on screen -> the pulse it first was
const pulse=()=>SESSION.pulses;
const isSeen=m=>!m||m.seenAt!==null;
const mailSeen=m=>!m||m.seenAt!==null;
function wireBeat(){
  if(beating)return;
  beating=true;
  SESSION.onBeat((st,p)=>sweep(st,p));
}
// What the open window shows that is not seen yet: the lines of a chat, or the open letter.
function onScreen(st){
  if(!view)return [];
  if(view.app==='chat')return unseen(st,view.what).filter(m=>m.source!=='past');
  if(view.app==='mail'){const m=(st.mail||[]).find(x=>x.id===view.what);return m&&!mailSeen(m)?[m]:[]}
  return [];
}
function sweep(st,p){
  if(!view||!st)return;
  const ripe=[];
  for(const m of onScreen(st)){
    if(!since.has(m))since.set(m,p);
    else if(p-since.get(m)>=DWELL)ripe.push(m);
  }
  if(ripe.length)markSeen(st,view,ripe);
}
function markSeen(st,v,ms,at){
  const when=at||stamp(st);
  for(const m of ms){m.seenAt=when;since.delete(m)}
  if(v.app==='mail'){for(const m of ms)m.read=true;BUS.emit(st,'line.seen',{chat:null,mail:v.what,n:ms.length},'shell');return ms.length}
  const rest=unseen(st,v.what).filter(m=>m.who==='npc').length;
  st.unread[v.what]=rest;
  BUS.emit(st,'line.seen',{chat:v.what,n:ms.length},'shell');
  return ms.length;
}
BUS.on('window.visible',(e,st)=>{
  wireBeat();
  const d=e.data;
  if(!view||view.app!==d.app||view.what!==d.what){since.clear();view={app:d.app,what:d.what}}
  const p=pulse();
  for(const m of onScreen(st))if(!since.has(m))since.set(m,p);
});
BUS.on('window.focused',e=>{if(view&&view.app!==e.data.app){view=null;since.clear()}});
BUS.on('window.minimized',e=>{if(view&&view.app===e.data.app){view=null;since.clear()}});
BUS.on('window.closed',e=>{if(view&&view.app===e.data.app){view=null;since.clear()}});
// The player sends a line: that talk is read, at once.
BUS.on('line.added',(e,st)=>{
  if(e.data.who!=='it'||!st.chats||!st.chats[e.data.chat])return;
  const ms=unseen(st,e.data.chat);
  if(ms.length)markSeen(st,{app:'chat',what:e.data.chat},ms);
});
BUS.on('mail.received',(e,st)=>{const m=(st.mail||[]).find(x=>x.id===e.data.id);if(m&&m.seenAt===undefined&&m.folder==='inbox'&&!m.past)m.seenAt=null});
// pending(state): how many lines the window in front would still mark (a headless runner lets pulses pass while it is more than 0).
const pending=st=>onScreen(st).length;
const lines=(state,chat)=>state.chats[chat]||[];
const unseen=(state,chat)=>lines(state,chat).filter(m=>m.seenAt===null);
const last=(state,chat,who)=>[...lines(state,chat)].reverse().find(m=>!who||m.who===who)||null;
return {SOURCES,DWELL,add,isSeen,mailSeen,pending,unseen,lines,last,passed:m=>made.has(m)};
})();
