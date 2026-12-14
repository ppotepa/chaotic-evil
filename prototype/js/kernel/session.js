/* SESSION: the game's time, driven by beats (docs/architecture-review.md 2.1 and 2.4). Headless: no page, no real timer, no wall clock.
 * The beat is the smallest step of game time and keeps today's pace: one beat stands for one second of play, a game minute is 3 beats
 * (CLOCK.MIN_MS 3000), and presence works on every beat. A real timer is only in adapters/driver.js, which calls beat(); a test calls
 * advance(). What a beat did is returned, never shown here.
 *
 * Order inside one beat (fixed):
 *   1. the hold rule: while any reason holds, nothing happens and the beat is not counted;
 *   2. the beat counter (state.beats) goes up;
 *   3. on every 3rd beat, the minute: CLOCK.tick (delivers the due lines, mails and statuses, strikes the hour, may reach the finale);
 *      at the window end (01:00) it does not tick, it reports windowEnd so the page can put the player to bed;
 *   4. presence: PRESENCE.tick (statuses of the buddy list), then PRESENCE.pump (noticing, typing, delivering the answers),
 *      measured in beats: a person who needs 9 s to notice a message needs 9 beats.
 *
 * Hold reasons (SESSION.held(state) lists them; the time buttons read the same list):
 *   not-started  state.started is false                       (derived)
 *   reckoning    state.over: the week is finished              (derived)
 *   boot         state.ui.booting without ui.hold: shutdown, boot, diary (set and released by OS.power, shell/power.js)
 *   night        closeDay ... morning: the day change runs     (set by SESSION.closeDay, released by SESSION.morning)
 *   <dialog id>  one reason per open dialog, set on open and released on close by OS.dialog (shell/dialogs.js): goalCard, daySummary
 *                (the diary), ending, mornings, and the screens menu, intro, login, settings, setup, name
 *   guide        a guided step of EGO waits for the player's act (set and released by game/ego/guide.js)
 *   reply        the clock waits for the words of a due reply (a model is on: PRESENCE.owedNow). Set by SESSION.wait when CLOCK.wait stops
 *                on 'reply-due', and by beat when the due minute would pass during ordinary beats; released by beat once nothing is owed.
 *                Unlike every other reason, a beat under it alone still runs PRESENCE.tick and PRESENCE.pump (and returns their typing and
 *                answered lists), but it is not counted toward a minute and delivers nothing else. After REPLY_BEATS beats without the words
 *                the reply is answered by the offline voice (CLOCK.answerDue), so the game never hangs.
 * Day change in steps, each returning what happened so the page can play its animation between them:
 *   closeDay -> night -> morning (events day.closing, night.ran, morning.reached).
 * fresh(prefs, seed) builds the state of a new game (shell/start.js calls it).
 */
const SESSION=(()=>{
const BEAT_MS=1000;                         // the length of a beat in the pace of play (a unit, not a timer)
const BEATS_PER_MINUTE=CLOCK.MIN_MS/BEAT_MS; // 3
const held_=new WeakMap();                  // state -> Set of reasons set by their owners
let cur=null;                               // the day change in progress: {start, mail, out}
const watchers=[];                          // fn(state, pulse): called on every pulse, held or not (onBeat)
let pulses=0;

const set=st=>{let s=held_.get(st);if(!s){s=new Set();held_.set(st,s)}return s};
function hold(st,reason){set(st).add(String(reason));return held(st)}
function release(st,reason){set(st).delete(String(reason));return held(st)}
function held(st){
  const out=[];
  if(!st.started)out.push('not-started');
  if(st.over)out.push('reckoning');
  if(st.ui&&st.ui.booting&&!st.ui.hold)out.push('boot');
  for(const r of set(st))out.push(r);
  return out;
}

// The reply of a person to the player's line (the game part of what the page shows afterwards). Resolves when the line is in the chat.
async function reply(st,id,e,result,opts){
  PIPE.turn(st,'reply',id,e.text,{...opts,answer:result});
  for(const m of st.chats[id])delete m.awaitingReply;
  return id;
}

// onBeat(fn): fn(state,pulse) runs at the start of every beat, also of a beat the holds refuse (a pulse is one second of play, held or not).
// A part that lives on the clock of play (EGO's balloon: how long it stays, the autopilot's pause) counts pulses instead of using a timer.
function onBeat(fn){watchers.push(fn);return fn}
function offBeat(fn){const i=watchers.indexOf(fn);if(i>=0)watchers.splice(i,1)}

const presenceStep=(st,r,now)=>{
  PRESENCE.tick(st);
  PRESENCE.pump(st,now,{
    typing:(id,on)=>{r.typing.push({id,on})},
    reply:(id,e,result,opts)=>{r.answered.push({id,done:reply(st,id,e,result,opts)})}
  });
};
// The 'reply' hold: set with its beat count at 0 (state -> beats waited).
const REPLY_BEATS=20,SKIP_BEATS=6;
const waited=new WeakMap();
function holdReply(st,limit=REPLY_BEATS){
  waited.set(st,limit);
  for(const id of PRESENCE.owedNow(st))PRESENCE.prime(st,id);
  return hold(st,'reply');
}
// A beat under the 'reply' hold alone: presence only, no minute. Releases the hold when nothing is owed; after REPLY_BEATS beats the
// offline voice answers who is still owed (r.delivered), and the hold is released.
function replyBeat(st){
  const r={held:['reply'],waiting:true,beat:0,minute:false,windowEnd:false,over:false,delivered:[],typing:[],answered:[]};
  const left=(waited.get(st)??REPLY_BEATS)-1;waited.set(st,left);
  if(LLMHOOK.enabled?.()===false)r.delivered=CLOCK.answerDue(st,Object.keys(PRESENCE.ensure(st).queue));
  presenceStep(st,r,(st.beats||0)*BEAT_MS);
  let owed=PRESENCE.owedNow(st);
  if(owed.length&&left<=0){
    r.delivered=CLOCK.answerDue(st,owed);
    for(const id of owed)r.typing.push({id,on:false});
    owed=PRESENCE.owedNow(st);
  }
  if(!owed.length){release(st,'reply');waited.delete(st);r.held=[]}
  return r;
}

// One beat. Returns {held, beat, minute, windowEnd, over, delivered, typing:[{id,on}], answered:[{id,done:Promise}]}; a beat under the
// 'reply' hold alone also has waiting:true (and held is [] when that beat released it).
function beat(st){
  pulses++;
  for(const w of watchers.slice()){try{w(st,pulses)}catch(e){globalThis.console?.error?.('SESSION.onBeat handler failed: '+(e&&e.message||e))}}
  const why=held(st);
  if(why.length===1&&why[0]==='reply')return replyBeat(st);
  if(why.length)return {held:why,beat:0,minute:false,windowEnd:false,over:false,delivered:[],typing:[],answered:[]};
  // The minute would pass a reply that is due and not yet written: the clock waits for its words instead.
  if(((st.beats||0)+1)%BEATS_PER_MINUTE===0&&PRESENCE.owedNow(st).length){holdReply(st);return replyBeat(st)}
  const n=st.beats=(st.beats||0)+1;
  const r={held:[],beat:n,minute:false,windowEnd:false,over:false,delivered:[],typing:[],answered:[]};
  if(n%BEATS_PER_MINUTE===0){
    r.minute=true;
    if(st.minute>=CLOCK.END){r.windowEnd=true;return r}
    r.delivered=CLOCK.tick(st);
    if(st.over){r.over=true;return r}
  }
  presenceStep(st,r,n*BEAT_MS);
  return r;
}

// advance(state, {minutes} | {beats}): beats until that many game minutes (or beats) have passed. Stops at a hold, at the window end
// (01:00: the day must be closed) and at the finale. Returns the totals and everything the beats returned.
function advance(st,o={}){
  if(o.minutes===undefined&&o.beats===undefined)throw new Error('SESSION.advance: minutes or beats');
  const res={beats:0,minutes:0,delivered:[],typing:[],answered:[],held:[],windowEnd:false,over:false};
  while((o.minutes===undefined||res.minutes<o.minutes)&&(o.beats===undefined||res.beats<o.beats)){
    const r=beat(st);
    if(r.waiting){   // the 'reply' hold: what the pump did is kept and it stops here, also on the beat that released it (the answer's line
      // is written when its promise resolves: a caller awaits res.answered, then advances again, so the line keeps the due minute)
      res.delivered.push(...r.delivered);res.typing.push(...r.typing);res.answered.push(...r.answered);
      res.held=r.held;break;
    }
    if(r.held.length){res.held=r.held;break}
    res.beats++;
    res.delivered.push(...r.delivered);res.typing.push(...r.typing);res.answered.push(...r.answered);
    if(r.windowEnd){res.windowEnd=true;break}
    if(r.minute)res.minutes++;
    if(r.over){res.over=true;break}
  }
  return res;
}

// "Czekaj": the ticks run fast to the next interrupt, at most `max` game minutes (2 hours). Refused while held.
function wait(st,max=120){
  const why=held(st);
  if(why.length)return {minutes:0,interrupt:{kind:'held',reasons:why},delivered:[],held:why};
  const r=CLOCK.wait(st,max);
  if(r.interrupt&&r.interrupt.kind==='reply-due')holdReply(st,SKIP_BEATS);
  return r;
}

/* ---- the day change in three steps ---- */
// 1. closeDay: the rest of the window runs offstage to 01:00. Holds the clock ('night') until morning().
function closeDay(st){
  if(st.over)return {day:st.day,delivered:[],over:true};
  cur={start:st.day,mail:st.mail.length,out:[]};
  hold(st,'night');
  const r=CLOCK.closeDay(st);
  cur.out.push(...r.out);
  return {day:st.day,delivered:r.out,over:!!st.over};
}
// 2. night: the next day opens and the night's events arrive, up to 15:00. Nothing happens when the week ended in closeDay.
function night(st){
  if(st.over)return {day:st.day,delivered:[],over:true};
  const r=CLOCK.overnight(st);
  if(cur)cur.out.push(...r.out);
  return {day:st.day,delivered:r.out,over:false};
}
// 3. morning: the world's day work (the rules, or the model's director when it is on: then a Promise), the town's day close, the
// buddy list, the finale when due. o.work replaces the day work; o.mode 'sync' | 'async' forces the path.
// Returns {start, day, delivered (the whole night), over, mailArrived, chatArrived, peer} or a Promise of it.
function morning(st,o={}){
  const start=cur?cur.start:st.day,mail=cur?cur.mail:st.mail.length,out=cur?cur.out:[];
  const finish=()=>{
    cur=null;release(st,'night');
    return {start,day:st.day,delivered:out,over:!!st.over,
      mailArrived:st.mail.length>mail,
      chatArrived:out.some(e=>e.kind==='chat'&&e.shown),
      peer:st.events.some(e=>e.channel==='peer'&&e.day>start)};
  };
  if(st.over)return finish();
  const asyncPath=o.work?true:o.mode?o.mode==='async':CLOCK.modelOn();
  if(!asyncPath){CLOCK.dayWork(st);CLOCK.morning(st);return finish()}
  const work=o.work||(s=>Promise.resolve().then(()=>PIPE.dayAsync(s)).catch(()=>CLOCK.dayWork(s)));
  return Promise.resolve().then(()=>work(st)).then(()=>{CLOCK.morning(st);return finish()},e=>{cur=null;release(st,'night');throw e});
}
// The three steps at once (a Promise when the model's director is on). Refused while held.
function sleep(st,o={}){
  const why=held(st);
  if(why.length)return {held:why};
  closeDay(st);night(st);
  return morning(st,o);
}
// Sleeps day after day until `target` (at most the last day); a target past the last day also sleeps through the finale.
function advanceTo(st,target){
  const last=Math.min(MAX_DAY,target),day=()=>{closeDay(st);night(st);morning(st,{mode:'sync'})};
  while(!st.over&&st.day<last)day();
  if(target>MAX_DAY&&!st.over)day();
}
// The same, awaiting the director each day (a model client or the mock model of the tests).
async function advanceToAsync(st,target){
  const last=Math.min(MAX_DAY,target),day=async()=>{closeDay(st);night(st);await morning(st,{work:s=>PIPE.dayAsync(s)})};
  while(!st.over&&st.day<last)await day();
  if(target>MAX_DAY&&!st.over)await day();
}

// A new game: a clean state that carries the player's choices (prefs from SETTINGS.keep), the past of the town seeded and the week's chance
// seeded with `seed` (the page picks one). The state becomes the live one; the caller redraws.
function fresh(prefs,seed){
  state={...initial(),started:true};
  SETTINGS.restore(SETTINGS.CARRIED,prefs,state);
  seedPast(state);
  WORLD.ensure(state).seed=seed;
  return state;
}

return {BEAT_MS,BEATS_PER_MINUTE,fresh,beat,onBeat,offBeat,get pulses(){return pulses},advance,wait,sleep,closeDay,night,morning,advanceTo,advanceToAsync,reply,hold,release,held};
})();
