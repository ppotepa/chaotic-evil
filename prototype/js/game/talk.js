/* TALK: the one place that adds a line to a chat (docs/architecture-review.md 2.2).
 * A line is {id, who, text|pl+us, source, day, at, seenAt} plus the keys other code still reads (min, week, ladder, llm, offline, awaitingReply).
 * add() writes it, counts it as unread when the person wrote it, and emits line.added. seen() is what the shell calls when the player has
 * the chat open: it stamps the lines and zeroes the unread count. No page, no real time. */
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
// seen(state, chat, at): the chat is on screen in an open window. Stamps the lines not yet seen, zeroes the unread count, emits line.seen.
function seen(state,chat,at){
  const when=at||stamp(state);let n=0;
  for(const m of state.chats[chat]||[])if(!m.seenAt){m.seenAt=when;n++}
  state.unread[chat]=0;
  if(n)BUS.emit(state,'line.seen',{chat,n},'shell');
  return n;
}
const lines=(state,chat)=>state.chats[chat]||[];
const unseen=(state,chat)=>lines(state,chat).filter(m=>!m.seenAt);
const last=(state,chat,who)=>[...lines(state,chat)].reverse().find(m=>!who||m.who===who)||null;
return {SOURCES,add,seen,unseen,lines,last,passed:m=>made.has(m)};
})();
