'use strict';
/* The Overmind in play (docs/game-model.md 10): each game hour the town acts on its own, so the world moves without the player.
   OVERMIND_PLAY.hour runs on the bus event hour.struck, during play, "Czekaj" and the night offstage alike (clock.js emits it on
   every full hour of every tick), so waiting and stepping give the same world.
   Each hour at most two agenda acts, chosen per person from their state (suspicion of It, trust, beliefs they hold, Marek's
   domains, a talk they ended today, mood, need, the hour and their presence), seeded by the world seed (no Math.random):
     gossip   one belief hop to a circle mate (WORLD.spread; only what It planted, never a new claim)
     verify   a person who doubts It asks a friend to confirm a story It told (the SUSPECT op: heard elsewhere -1; It told the
              friend too, or the friend holds a story of another kind, +1)
     warn     a suspicious person warns a circle mate (WORLD.warnOne, the day tick's own rule); the warned cools toward It
     write_it a message to It: help (the fallen), confront (high suspicion), question ("słyszałeś o Marku?"), news (trust),
              small talk (high trust). At most one an hour and six a day, only from contacts who are online in the live window;
              delivered by CLOCK.schedule a few minutes later with its motive. The line comes from the bank below; when the model
              is on, the opener is voiced by LLMHOOK.reply with @OPEN by:<npc> why:<motive> (state.opening, world.js frameOf).
     brag     the legend (game-model 8.3a): pass on what Artur claimed about his past ("mówił, że robił w Warszawie"); an admirer inflates it,
              a doubter laughs at it and carries it_boasts (WORLD.legendPass); the two compare notes, so two versions of one slot collide here
     write_it also proof: a doubter asks It to prove a boast ("pokażesz te okładki?"), inside the same write budget
     status   the description line follows their state ("nie teraz", "zmęczony", "co za tydzień")
     pressure when nothing reached It for three hours of the live window, the director raises one event that fits the state.
   Everything is logged in state.world.log as {type:'agenda', npc, act, target, motive, day, minute}.
   Globals used at call time: WORLD, CLOCK, PRESENCE, CATALOG_DATA, NAME_FORMS, PEOPLE, LLMHOOK (all optional but WORLD). */
const OVERMIND_PLAY=(()=>{
const {OPEN,END,DAY_MIN,PER_HOUR,WRITE_HOUR,WRITE_DAY,QUIET,NIGHT,RATE,PRIORITY,W,absOf,live,book,log,reachCount,fallen,line,voice,draw,candidates,traceSince,exchangedToday,gate,AFTER,REASK}=PLAY_KIT;
/* ------------------------------------------------------------------ the director's pressure */
const weekday=day=>(5+day)%7;   // day 0 = Friday 1 Sep 2006; 0 = Sunday
const POOL=[
  {id:'club_reminder',fit:st=>st.day>=4&&st.day<7,kind:'mail',from:'club',
    subject:['Przypomnienie: spotkanie w piątek','Reminder: Friday meeting'],
    text:['W piątek o 18:00 spotkanie klubu Piksel w sali 2 domu kultury. Prosimy o potwierdzenie obecności. Zarząd klubu','The Pixel Club meets on Friday at 6pm in room 2 of the community hall. Please confirm you are coming. The club board']},
  {id:'hall_notice',fit:st=>weekday(st.day)>=1&&weekday(st.day)<=5,kind:'mail',from:'hall',
    subject:['Zmiana godzin sekretariatu','Office hours change'],
    text:['Uprzejmie informujemy, że w tym tygodniu sekretariat domu kultury czynny jest do 17:00. Sekretariat','Please note that this week the community hall office is open until 5pm. The office']},
  {id:'forum_swap',fit:()=>true,kind:'post',from:'jacek',channel:'forum',
    subject:['[Forum Piksel] Giełda części: co macie na zbyciu?','[Pixel Forum] Parts swap: what have you got to spare?'],
    text:['Zbieram listę na sobotnią giełdę. Wpisujcie, co oddacie albo sprzedacie. J.','Collecting a list for the Saturday swap. Post what you will give away or sell. J.']},
  {id:'forum_quiet',fit:st=>fallen(st,'adam'),kind:'post',from:'jacek',channel:'forum',
    subject:['[Forum Piksel] Ktoś ma kontakt z marek_84?','[Pixel Forum] Anyone in touch with marek84?'],
    text:['Nie loguje się od paru dni, a miał oddać mi płytę. Jak ktoś go widzi, niech da znać. J.','He has not logged in for days and still has my CD. If anyone sees him, let me know. J.']},
  {id:'elektrobud_offer',fit:st=>!fallen(st,'adam'),kind:'mail',from:'elektrobud',
    subject:['Promocja wrześniowa','September offer'],
    text:['Nagrywarki DVD i pamięci USB w cenach hurtowych do końca września. Elektrobud, sklep i serwis','DVD burners and USB sticks at wholesale prices until the end of September. Elektrobud, shop and service']},
  {id:'firm_notice',fit:st=>st.day>=2,kind:'mail',from:'firm',
    subject:['Ankieta po zmianach w firmie','Survey after the changes at the firm'],
    text:['Net-SERWIS prosi byłych i obecnych klientów o krótką opinię o naszych usługach. Dział kadr','Net-Service asks former and current customers for a short opinion of our services. HR department']}
];
function pressure(st,a){
  if(!live(st)||st.minute>END-60)return null;   // not in the last hour, when It is going to sleep
  const t=absOf(st),open=st.day*DAY_MIN+OPEN;
  const since=Math.max(a.reach?a.reach.at:open,open,a.pressAt);
  if(t-since<QUIET)return null;
  if((st.queue||[]).some(e=>(e.to||'it')==='it'&&(e.kind==='chat'||e.kind==='mail')&&e.day*DAY_MIN+e.minute-t<=30))return null;
  const fit=POOL.filter(p=>!a.pool.includes(p.id)&&p.fit(st));
  if(!fit.length)return null;
  return {npc:'director',act:'pressure',rate:1,run:()=>{
    const p=fit[Math.floor(draw(st,'director','pool')*fit.length)];
    const at=Math.min(st.minute+2+Math.floor(draw(st,'director','at')*8),END);
    const e=CLOCK.schedule(st,{id:'ap'+st.day+'_'+st.minute+'_'+p.id,day:st.day,minute:at,kind:p.kind,from:p.from,to:'it',channel:p.channel,
      subject_pl:p.subject[0],subject_en:p.subject[1],pl:p.text[0],en:p.text[1],motive:'director: quiet for three hours'});
    if(!e)return null;
    a.pool.push(p.id);a.pressAt=t;
    return log(st,{npc:'director',act:'pressure',target:'it',motive:`nothing reached It for ${Math.round((t-since)/60)} hours: ${p.id}`,event:p.id,id:e.id,at});
  }};
}

/* ------------------------------------------------------------------ the hour */
// hour(state, h): at most two acts, at most one that writes to It. Returns the log entries of this hour.
function hour(st,h){
  if(!st||st.over||!W())return [];
  const a=book(st),t=absOf(st),n=reachCount(st);
  if(!a.reach||a.reach.n!==n)a.reach={n,at:t};
  const cands=candidates(st,a);
  const press=pressure(st,a);if(press)cands.push(press);
  const night=live(st)?1:NIGHT;
  const kept=[];
  for(const c of cands){
    const u=draw(st,c.npc,c.act);
    const rate=c.act==='pressure'?1:c.act==='write_it'?c.rate:c.rate*night;
    if(u<rate)kept.push({c,u});
  }
  kept.sort((x,y)=>PRIORITY.indexOf(x.c.act)-PRIORITY.indexOf(y.c.act)||x.u-y.u||(x.c.npc<y.c.npc?-1:1));
  const done=[];let writes=0;
  for(const {c} of kept){
    if(done.length>=PER_HOUR)break;
    if(c.act==='write_it'&&writes>=WRITE_HOUR)continue;
    if(c.act==='pressure'&&writes)continue;             // a message is already on its way to It
    if(done.some(d=>d.npc===c.npc&&c.npc!=='director'))continue;   // one act a person an hour
    const r=c.run();
    if(!r)continue;
    if(c.act==='write_it')writes++;
    done.push(r);
  }
  return done;
}
const api={traceSince,exchangedToday,AFTER,hour,candidates,reachCount,voice,line,gate,REASK,POOL,RATE,PER_HOUR,WRITE_HOUR,WRITE_DAY,QUIET};
BUS.on('hour.struck',(e,st)=>hour(st,e.data.hour));
return api;
})();
