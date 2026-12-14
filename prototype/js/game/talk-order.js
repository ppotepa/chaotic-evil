'use strict';
/* TALK_ORDER: the one place that decides when a person's line may appear in the chat (docs/architecture-review.md 2.2,
 * docs/game-model.md 14b items 9 and 17). The clock's delivery (clock.js) and the engine's say (world.js pushSay) both ask it.
 * mayDeliver(state, line) answers true or the reason to wait: 'reply' | 'spacing' | 'draft' | 'closing' | 'order', or 'moot' (drop it).
 *   - after the player's message to a person the next line from that person is the reply; a scheduled line waits for it and then for SPACING
 *   - between two lines of one person there are SPACING game minutes unless the second is the reply
 *   - nothing arrives from a person while the player has a non-empty draft to that person, for up to DRAFT_MAX game minutes
 *   - a follow-up for being ignored is dropped once the player has written to that person
 *   - an unread earlier line holds nothing: the week, the agenda and a follow-up all arrive on time. Reading is the player's pace, not the game's; a person whose lines pile up
 *     is the ignored person the follow-up is for, and holding by what is read would make stepping, waiting and sleeping give different worlds.
 *     (docs/game-model.md 14b item 11 ties EGO's offers to what is read, not the arrival of lines; tests/talk-order pin this.)
 *   - the engine's day-close lines (ladder traces) wait for the morning
 *   - a held line keeps its queue order (a later line of the same person never passes it)
 *   - a person who owes the player a reply says nothing else before it: agenda lines, rows of the week, follow-ups and traces wait for it, also in the night (the reply is due at a game minute, presence.js)
 *   - a line more than HOLD_MAX minutes overdue no longer waits for the morning or a draft (never past the spacing); a reply stuck HOLD_MAX past its due holds nothing
 * form(state, row) picks the text of a scripted row by the talk: row.forms = {open, covered, about}, each {pl,en}.
 * Headless: no page, no timer. The draft is read from the shell (OS.input.field('chat.box')) or the chat's own draft table. */
const TALK_ORDER=(()=>{
const DAY_MIN=1440,SPACING=8,DRAFT_MAX=10,HOLD_MAX=90;
BUS.declare('line.held',{log:false});
const abs=st=>st.day*DAY_MIN+st.minute;
const quiet=f=>{try{return f()}catch{return undefined}};
const pad=n=>String(n).padStart(2,'0');
const hhmm=m=>pad(Math.floor(m/60)%24)+':'+pad(m%60);
const book=st=>{const b=st.talkOrder??={};b.draft??={};b.pending??=[];b.n??=0;return b};

// Absolute minute of a chat line (null when unknown): its own min, else its HH:MM (before 10:00 is after midnight of the day's night).
function lineAt(st,m){
  const day=m.day??st.day;
  if(Number.isFinite(m.min))return day*DAY_MIN+m.min;
  const r=/^(\d\d):(\d\d)$/.exec(m.at||'');if(!r)return null;
  let x=+r[1]*60+ +r[2];if(x<10*60)x+=DAY_MIN;
  return day*DAY_MIN+x;
}
// The player wrote and the person has not answered yet (the reply is due).
function waiting(st,id){
  if(st.presence&&st.presence.queue&&st.presence.queue[id])return true;
  const msgs=st.chats&&st.chats[id];if(!msgs)return false;
  let i=msgs.length-1;while(i>=0&&msgs[i].who!=='it')i--;
  return i>=0&&!!msgs[i].awaitingReply&&msgs[i].day===st.day;
}
// A reply that is more than HOLD_MAX minutes past its due minute holds nothing back any more (the real-time pump of a model that never answered).
function replyStuck(st,id,t,late){
  const e=st.presence&&st.presence.queue&&st.presence.queue[id];
  if(e)return Number.isFinite(e.due)&&t-e.due>HOLD_MAX;
  return late;
}
const lastNpc=(st,id)=>{const msgs=(st.chats&&st.chats[id])||[];for(let i=msgs.length-1;i>=0;i--)if(msgs[i].who==='npc')return msgs[i];return null};
// What the player has typed to this person and not sent: the shell's box of the open chat, the chat's draft table, or state.drafts.
function draftOf(st,id){
  let d=quiet(()=>st.drafts[id])||quiet(()=>chatDrafts[id])||'';
  if(!d&&st.activeNpc===id)d=quiet(()=>OS.input.field('chat.box').value)||'';
  return String(d).trim();
}
const isFollowup=l=>l.source==='followup'||/^ig\d/.test(l.id||'');

// line: {from, id, source, channel:'clock'|'say', offstage, due (absolute minute), reply}. Returns true or a reason.
function mayDeliver(st,line){
  const id=line.from,b=book(st),t=abs(st);
  if(isFollowup(line)&&(quiet(()=>WORLD.wroteSince(st,id))||!quiet(()=>WORLD.followupFits(st,id))))return 'moot';   // the player wrote, or the reason is gone
  const late=line.due!=null&&t-line.due>HOLD_MAX;   // overdue: the waits for the morning and a draft end; the spacing between two lines never does
  // A person who owes the player a reply says nothing else first (an agenda line, a row of the week, a follow-up, a trace of the day, in the night too):
  // the reply has a due game minute (presence.js) and comes at it. Only a reply that is itself stuck (the model path, HOLD_MAX past its due) lets them by.
  const owes=!line.reply&&waiting(st,id)&&!replyStuck(st,id,t,late);
  if(line.offstage&&!owes){   // the night is never held, except that a line stays SPACING behind a reply that came in the night
    const r=lastNpc(st,id),ra=r&&/^reply/.test(r.source||'')?lineAt(st,r):null;
    return ra!=null&&t>=ra&&t-ra<SPACING?'spacing':true;
  }
  if(line.reply||(line.channel==='say'&&line.source!=='trace'&&waiting(st,id)))return true;   // the answer to the player's message (a trace of the day is never that)
  if(!late&&line.channel==='say'&&b.closing)return 'closing';
  if(owes)return 'reply';
  const last=lastNpc(st,id),la=last&&lineAt(st,last);
  if(la!=null&&t>=la&&t-la<SPACING)return 'spacing';
  if(late)return true;
  if(draftOf(st,id)){
    const since=b.draft[id]??=t;
    if(t-since<DRAFT_MAX)return 'draft';
  }else delete b.draft[id];
  return true;
}
// line.held is announced once for each reason of a waiting line (rec keeps heldWhy).
function note(st,rec,id,reason){
  if(rec.heldWhy===reason)return;
  rec.heldWhy=reason;
  BUS.emit(st,'line.held',{id,reason},'talk-order');
}

// A scripted row's text: the form for news the chat already covered, the form for an open talk (both have written today), or the row itself.
function form(st,row){
  const f=row&&row.forms,id=row&&row.from;
  if(f){
    if(f.when&&f.plain&&!quiet(()=>WEEK.conditions[f.when](st)))return f.plain;   // the row takes something for granted that did not happen: its plain form
    const msgs=(st.chats&&st.chats[id])||[],today=m=>(m.day??st.day)===st.day;
    if(f.covered&&f.about){
      const bel=quiet(()=>WORLD.ensure(st).beliefs)||[];
      if(bel.some(x=>x.holder===id&&x.subject===f.about&&(x.via||[]).length===1&&x.via[0]==='it'))return f.covered;   // only what Artur told this person himself
    }
    if(f.open&&msgs.some(m=>m.who==='it'&&today(m))&&msgs.some(m=>m.who==='npc'&&today(m)))return f.open;
  }
  return {pl:row.pl,en:row.en};
}

/* ---- the engine's own lines (world.js pushSay) ---- */
// The tags of lines that answer the player's own line (a closing remark, a slip noticed) keep their tag for the ladder but are replies; the others are traces of the day.
const REPLY_TAGS=['rude','busted'];
const sourceOf=o=>o.pair?(o.tag&&!REPLY_TAGS.includes(o.tag)?'trace':o.sayAs||'reply.bank'):(o.sayAs||'reply.model');
function put(st,r){
  const base={chat:r.npc,at:hhmm(st.minute),min:st.minute,day:r.day,source:r.source};
  if(r.pair)TALK.add(st,{...base,pair:r.pair,...(r.tag?{ladder:r.tag}:{})});
  else TALK.add(st,{...base,text:r.text,llm:true});
  quiet(()=>WORLD.setContactStatus(st,r.npc,'online','line'));
  if(r.mood)quiet(()=>{WORLD.ensure(st).moods[r.npc]={mood:r.mood,day:r.day}});
}
// say(state, {npc, text|pair, mood, day, tag, sayAs}): the line now, or held (state.talkOrder.pending, saved) until it may appear.
function say(st,o){
  const b=book(st),r={npc:o.npc,text:o.text,pair:o.pair,mood:o.mood,day:o.day,tag:o.tag,source:sourceOf(o),id:'say'+(++b.n)};
  // What answers the player (the pipeline names its source, or an untagged line outside the day close) is a reply; ladder traces and the day close are not.
  const reply=o.sayAs!==undefined||((!o.tag||REPLY_TAGS.includes(o.tag))&&!b.closing);
  const v=mayDeliver(st,{from:r.npc,id:r.id,source:r.source,channel:'say',reply});
  const behind=!reply&&b.pending.some(p=>p.npc===r.npc);
  if(v===true&&!behind){put(st,r);return true}
  note(st,r,r.id,v===true?'order':v);
  b.pending.push(r);
  return false;
}
// flush(state): puts every held line that may appear now, in order; a person's later line never passes their earlier one.
function flush(st){
  const b=book(st),list=b.pending,blocked=new Set();
  if(!list.length)return 0;
  b.pending=[];
  let n=0;
  for(const r of list){
    const v=blocked.has(r.npc)?'order':mayDeliver(st,{from:r.npc,id:r.id,source:r.source,channel:'say'});
    if(v===true){put(st,r);n++}
    else{note(st,r,r.id,v);blocked.add(r.npc);b.pending.push(r)}
  }
  return n;
}
// The day close: the engine's lines wait for the morning. Nothing is written to a save that has no held line.
BUS.on('day.closing',(e,st)=>{book(st).closing=true});
const release=st=>{if(!st.talkOrder)return;delete st.talkOrder.closing;flush(st);if(!st.talkOrder.pending.length&&!Object.keys(st.talkOrder.draft).length&&!st.talkOrder.n)delete st.talkOrder};
BUS.on('morning.reached',(e,st)=>release(st));
BUS.on('minute.ticked',(e,st)=>release(st));

return {SPACING,DRAFT_MAX,HOLD_MAX,mayDeliver,form,say,flush,note,draftOf,waiting,pending:st=>book(st).pending};
})();
