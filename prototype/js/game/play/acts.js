'use strict';
/* The Overmind in play, the acts: the candidates of an hour (warn, verify, gossip, brag, status, write_it), what a person writes to It, the gate on repeated questions, writeIt and verify. */
(()=>{
const {END,DAY_MIN,WRITE_DAY,WRITE_PERSON,OWN_GAP,RATE,W,npcs,absOf,live,dayKey,log,presence,awake,sus,trust,fallen,endedToday,isContact,passable,lastLineAt,queuedFrom,form,g,OWN_NEWS,PROPER,fold,sentences,lowI,reg,knows,remember,foldWords,wrote,pick,line,STATUS,voice,draw}=PLAY_KIT;
/* ------------------------------------------------------------------ candidates */
// A candidate act: {npc, act, rate, prio, run()} where run() does it and returns the log entry (or null when it no longer fits).
function candidates(st,a){
  const w=W().ensure(st),out=[],isLive=live(st),day=st.day;
  for(const id of npcs()){
    if(w.departed[id]||!awake(st,id))continue;
    const s=sus(st,id),t=trust(st,id),circle=W().neighbours(id).filter(n=>n!==id&&!w.departed[n]&&W().circleMates(id,n));
    const cast=circle.filter(n=>npcs().includes(n));
    // warn: a suspicious person warns a circle mate who suspects It less (the day tick's rule)
    if(s>=W().TH.warnAt){
      const to=cast.filter(n=>(w.suspect[n]||0)<s-1&&!(w.alarm&&w.alarm['warn:'+day+':'+id+':'+n])).sort();
      if(to.length)out.push({npc:id,act:'warn',rate:RATE.warn,run:()=>{
        const b=to[Math.floor(draw(st,id,'warn-to')*to.length)],r=W().warnOne(st,id,b,day);
        if(!r.ok)return null;
        W().imgDelta(st,b,'trust',-3,day);
        return log(st,{npc:id,act:'warn',target:b,motive:`${id} doubts It (suspicion ${s}) and warns ${b}`,level:r.level});
      }});
    }
    // verify: a doubter (or someone who ended a talk with It today, or caught a clash) checks a story It told with a friend
    const clash=w.log.some(e=>e.type==='alarm'&&e.npc===id&&e.day>=day-1);
    if((s>=1||endedToday(st,id)||clash)&&!a.verified[dayKey(st,id)]){
      const stories=passable(st,id).filter(b=>(b.via||[]).includes('it'));
      const friends=cast.filter(n=>awake(st,n)).sort();
      if(stories.length&&friends.some(f=>stories.some(b=>b.subject!==f&&!a.verified[id+'|'+b.subject+'|'+b.pred+'|'+f])))out.push({npc:id,act:'verify',rate:RATE.verify*(endedToday(st,id)||clash?1.5:1),run:()=>verify(st,a,id,stories,friends)});
    }
    // gossip: one hop of something It planted, to a circle mate
    const hops=[];
    for(const b of passable(st,id))for(const n of circle)if(n!==b.subject&&W().hopCheck(st,b.subject,b.pred,id,n,day).ok&&!W().holds(st,n,b.subject,b.pred))hops.push({b,n});
    if(hops.length)out.push({npc:id,act:'gossip',rate:RATE.gossip,run:()=>{
      const h=hops[Math.floor(draw(st,id,'gossip-to')*hops.length)];
      const r=W().spread(st,h.b.subject,h.b.pred,id,h.n,{day});
      if(!r.ok)return null;
      return log(st,{npc:id,act:'gossip',target:h.n,motive:`${id} passes on what they heard about ${h.b.subject}`,subject:h.b.subject,pred:r.pred});
    }});
    // brag: pass on (or laugh at) what Artur claimed about his past, to a circle mate who has not heard that value of the slot
    const L=Array.isArray(w.legend)?w.legend:[];
    const tales=[];
    for(const e of L.filter(x=>x.to===id))for(const n of cast)if(!a.bragged[e.id+'|'+n]&&!L.some(x=>x.to===n&&x.slot===e.slot&&W().sameValue(e.slot,x.base,e.base)))tales.push({e,n});
    if(tales.length)out.push({npc:id,act:'brag',rate:RATE.brag,run:()=>{
      const t=tales[Math.floor(draw(st,id,'brag-to')*tales.length)];
      a.bragged[t.e.id+'|'+t.n]=1;
      const r=W().legendPass(st,id,t.n,t.e.id,{day});
      if(!r.ok)return null;
      const line=r.line[SETTINGS.get('region',st)==='PL'?'pl':'en'];
      return log(st,{npc:id,act:'brag',target:t.n,motive:r.mock?`${id} laughs at what Artur claimed and tells ${t.n}`:`${id} passes on what Artur claimed about his past to ${t.n}`,
        slot:t.e.slot,value:r.entry.value,mock:r.mock,clash:r.clash,text:line});
    }});
    // status: the description line follows the state, once a day
    if(st.contacts?.[id]&&!a.status[dayKey(st,id)]&&!['ruined','cutoff'].includes(st.contacts[id].descKind)){
      const pick=s>=3||endedToday(st,id)?['busy',STATUS.busy]:fallen(st,id)||W().deriveMood(st,id)==='tense'||st.minute>=23*60?['tired',STATUS.tired(id)]
        :id==='marta'&&day>=5?['meeting',STATUS.meeting]:day>=2?['week',STATUS.week]:null;
      const cur=st.contacts[id].desc;
      if(pick&&!(Array.isArray(cur)&&cur[0]===pick[1][0]))out.push({npc:id,act:'status',rate:RATE.status*(pick[0]==='busy'||pick[0]==='tired'?3:1),run:()=>{
        a.status[dayKey(st,id)]=pick[0];
        const at=Math.min(st.minute+1+Math.floor(draw(st,id,'status-at')*9),END);
        CLOCK.schedule(st,{id:'as'+day+'_'+st.minute+'_'+id,day,minute:at,kind:'status',from:id,pl:pick[1][0],en:pick[1][1],motive:pick[0]});
        return log(st,{npc:id,act:'status',target:null,motive:`${id} sets the status: ${pick[0]}`,text:pick[1][0]});
      }});
    }
    // write_it: only contacts, online now, in the live window, not just after their own line and not over the budgets
    if(isLive&&st.minute<=END-30&&isContact(st,id)&&!endedToday(st,id)&&(a.per[dayKey(st,id)]||0)<WRITE_PERSON&&!queuedFrom(st,id)){
      const p=presence(st,id),last=lastLineAt(st,id);
      if((last==null||absOf(st)-last>=OWN_GAP)&&(p==='online'||(p==='invisible'&&s>=3))){
        const wr=writeKind(st,a,id,s,t);
        if(wr&&(p==='online'||wr.kind==='confront'))out.push({npc:id,act:'write_it',rate:RATE[wr.kind],run:()=>writeIt(st,a,id,wr)});
      }
    }
  }
  return out;
}
// What a person would write to It now, by their state (first that fits): help, confront, question, news, small talk.
function writeKind(st,a,id,s,t){
  const w=W().ensure(st),day=st.day;
  if(fallen(st,id)){
    if(a.asked[id+'|help|'+day])return null;
    // no request to talk on a day when both have written already: the line continues (a sentence of news from the person's own week) or there is none
    if(exchangedToday(st,id)){
      const own=OWN_NEWS[id],i=a.news[id+':n']||0;
      return own&&i<own.length&&!a.news[dayKey(st,id)]?{kind:'news',own:own[i],i,motive:`${id} goes on after the talk with a sentence of their own week`}:null;
    }
    return {kind:'help',motive:id==='adam'?'his life fell apart this week; he turns to It for help':`${id} is down and asks It for help`};
  }
  if(s>=3&&!a.asked[id+'|confront|'+day]&&!a.asked[id+'|confront|'+(day-1)]){   // a confrontation every other day at most
    const b=passable(st,id).find(b=>(b.via||[]).includes('it'));
    return {kind:'confront',subject:b?b.subject:null,motive:`${id} suspects It (${s}) and confronts it`+(b?` about ${b.subject}`:'')};
  }
  const doubt=(Array.isArray(w.legend)?w.legend:[]).find(e=>e.to===id&&e.from==='it'&&e.take==='doubtful'&&!a.asked[id+'|proof|'+e.id]);
  if(doubt&&!a.asked[id+'|proof|'+day])return {kind:'proof',entry:doubt,motive:`${id} doubts what It claimed about its past (${doubt.slot}: ${doubt.value}) and asks for proof`};
  const heard=passable(st,id).find(b=>b.via&&b.via.length&&b.via[0]!=='it'&&npcs().includes(b.subject)&&knows(st,b.subject)&&!a.asked[id+'|q|'+b.subject]);
  if(heard&&t>=40)return {kind:'question',subject:heard.subject,from:heard.via[0],motive:`heard about ${heard.subject} from ${heard.via[0]}; wants It's take`};
  if(t>=65&&!a.news[dayKey(st,id)]){
    const gone=Object.keys(w.departed).filter(n=>n!==id&&w.departed[n]&&w.departed[n].day>=day-1&&knows(st,n)).sort()[0];
    if(gone)return {kind:'news',subject:gone,departed:true,motive:`${id} trusts It and tells it ${gone} left town`};
    const life=[...w.log].reverse().find(e=>e.type==='life'&&e.npc!==id&&knows(st,e.npc)&&e.day>=day-1&&e.stage>=2&&!a.asked[id+'|n|'+e.npc+'|'+e.domain]);
    if(life)return {kind:'news',subject:life.npc,domain:life.domain,motive:`${id} trusts It and brings news about ${life.npc}`};
    const own=OWN_NEWS[id];
    if(own){const i=a.news[id+':n']||0;if(i<own.length)return {kind:'news',own:own[i],i,motive:`${id} trusts It and shares their own news`}}
  }
  if(t>=70&&!a.asked[id+'|small|'+day]&&!a.asked[id+'|small|'+(day-1)])return {kind:'small',i:(a.asked[id+'|small:n']||0),motive:`${id} likes It and wants to chat`};
  return null;
}
/* What a person may ask It again. Every question line (with a ? in it) is kept in a.asks[id] {evId, day, topic}. A person who owes It nothing writes
   when no earlier question of theirs is unanswered and unseen; the same question unanswered is asked once more, after two days, in other words that refer to
   the first ("pytałam już, ale ..."), and never a third time. gate returns {block} or {reask}. */
/* A new trace of a subject reached a person since a day: a spread of it to them, or a life event of the subject (stage 2 and up) on a later day. Day granularity. */
function traceSince(st,id,subject,sinceAbs){
  const w=W().ensure(st),d0=Math.floor(sinceAbs/DAY_MIN);
  return w.log.some(e=>e.day>d0&&((e.type==='spread'&&e.subject===subject&&e.to===id)||(e.type==='life'&&e.npc===subject&&e.stage>=2)));
}
// both wrote today: the player and this person (a line of the past does not count)
const exchangedToday=(st,id)=>{const c=(st.chats?.[id]||[]).filter(m=>m.source!=='past'&&(m.day??st.day)===st.day);return c.some(m=>m.who==='it')&&c.some(m=>m.who==='npc')};
const owes=(st,id)=>!!(st.presence&&st.presence.queue&&st.presence.queue[id]);
function topicOf(wr){return wr.kind==='help'||wr.kind==='small'||wr.kind==='proof'?wr.kind:wr.subject?'about:'+wr.subject:null}
function gate(st,a,id,wr){
  const chat=st.chats?.[id]||[],lastIt=(()=>{for(let i=chat.length-1;i>=0;i--)if(chat[i].who==='it')return i;return -1})();
  const open=(a.asks[id]||[]).map(e=>{const i=chat.findIndex(m=>m.week===e.evId);return {e,i,seen:i>=0&&chat[i].seenAt!==null,answered:i>=0&&i<lastIt}}).filter(x=>!x.answered);
  if(open.some(x=>!x.seen))return {block:true};   // an earlier question of theirs is unanswered and unseen: wait
  const topic=topicOf(wr);
  const same=topic?open.filter(x=>x.e.topic===topic):[];
  if(same.length>=2)return {block:true};
  if(same.length===1)return st.day-same[0].e.day>=2?{reask:true}:{block:true};
  // a question about a person that the player answered is not asked again, unless a new trace of that person reached this one since: then the line refers to the answer
  if(topic&&/^about:/.test(topic)&&wr.kind!=='confront'){
    // the person's own earlier question about the subject, from the agenda or from a row of the week, that the player answered
    const sub=topic.slice(6),forms=['nom','gen','dat','acc','ins','loc'].map(c=>foldWords(form(sub,c)));
    const asked=m=>m.who==='npc'&&/^(agenda|followup|week)$/.test(m.source||'')&&/\?/.test(m.pl||m.text||'')&&forms.some(f=>new RegExp('(^| )'+f+'( |$)').test(foldWords(m.pl||m.text||'')));
    let at=-1,n=0;chat.forEach((m,i)=>{if(i<lastIt&&asked(m)&&chat.slice(i+1).some(y=>y.who==='it')){at=i;n++}});
    if(n>=2)return {block:true};   // asked twice and answered twice: that is enough for one week
    if(at>=0){
      if(!traceSince(st,id,sub,(chat[at].day??st.day)*DAY_MIN))return {block:true};
      const ans=chat.slice(at+1).find(m=>m.who==='it');
      return {after:true,nothing:!!ans&&NOTHING.test(foldWords(ans.text||ans.pl||''))};
    }
  }
  return {};
}
// the answer the player gave was "I know nothing": the new question says so
const NOTHING=/nie wiem|nic pewnego|nie chce powtarzac|nie zgadywac|tyle co ty|nic nie slyszal/;
const AFTER=(id,pl,en,nothing)=>{
  const low=s=>s.charAt(0).toLowerCase()+s.slice(1);
  const pre=nothing?['mówiłeś, że nic nie wiesz, ale ','you said you know nothing, but ']:['wiem, co mówiłeś, ale ','I know what you said, but '];
  return PROPER.includes(id)?[sentences(pre[0]+low(pl)),pre[1]+low(en)]:[fold(pre[0])+pl,lowI(pre[1])+low(en)];
};
const REASK=(id,pl,en)=>{
  const low=s=>s.charAt(0).toLowerCase()+s.slice(1),pre=g(id,'pytałem','pytałam')+' już, ale zapytam jeszcze raz: ';
  return PROPER.includes(id)?[pre.charAt(0).toUpperCase()+pre.slice(1)+low(pl),'I asked already, but once more: '+low(en)]:[fold(pre)+pl,'asked already, but once more: '+en];
};
function writeIt(st,a,id,wr){
  const day=st.day;
  if((a.writes[day]||0)>=WRITE_DAY)return null;
  if(owes(st,id))return null;   // the person owes It nothing before they have been answered: no new line while It waits for theirs
  const gt=gate(st,a,id,wr);
  if(gt.block)return null;
  const l=line(wr.kind,st,id,wr);
  if(!l)return null;
  let [pl,en]=l;
  if(gt.reask)[pl,en]=REASK(id,pl,en);
  if(gt.after)[pl,en]=AFTER(id,pl,en,gt.nothing);
  if(wrote(a,id,pl))return null;
  (a.mine[id]??=[]).push(foldWords(pl));
  remember(st,a,pl);
  const at=Math.min(st.minute+3+Math.floor(draw(st,id,'write-at')*10),END-1);
  const evId='ag'+day+'_'+st.minute+'_'+id;
  // a request to talk that is overtaken (both have written by the time it is due) turns into a sentence of the person's own week (talk-order form: open)
  const own=wr.kind==='help'&&OWN_NEWS[id]&&OWN_NEWS[id][a.news[id+':n']||0],cont=own?reg(id,own):null;
  const e=CLOCK.schedule(st,{id:evId,day,minute:at,kind:'chat',from:id,to:'it',pl,en,motive:wr.motive,...(wr.kind==='help'?{until:CLOCK.hhmm(Math.min(at+120,1499)%1440)}:{}),...(cont?{forms:{open:{pl:cont[0],en:cont[1]}}}:wr.kind==='help'?{quietOnly:true}:{})});
  if(!e)return null;
  if(cont)a.news[id+':n']=(a.news[id+':n']||0)+1;   // that sentence of their week is spent, used or not
  a.writes[day]=(a.writes[day]||0)+1;
  a.per[dayKey(st,id)]=(a.per[dayKey(st,id)]||0)+1;
  if(/\?/.test(pl))(a.asks[id]??=[]).push({evId,day,topic:topicOf(wr)||wr.kind});
  if(wr.kind==='help'||wr.kind==='confront')a.asked[id+'|'+wr.kind+'|'+day]=1;
  if(wr.kind==='question')a.asked[id+'|q|'+wr.subject]=1;
  if(wr.kind==='proof'){a.asked[id+'|proof|'+wr.entry.id]=1;a.asked[id+'|proof|'+day]=1}
  if(wr.kind==='news'){a.news[dayKey(st,id)]=1;if(wr.own)a.news[id+':n']=(a.news[id+':n']||0)+1;if(wr.domain)a.asked[id+'|n|'+wr.subject+'|'+wr.domain]=1}
  if(wr.kind==='small'){a.asked[id+'|small|'+day]=1;a.asked[id+'|small:n']=(a.asked[id+'|small:n']||0)+1}
  const rec=log(st,{npc:id,act:'write_it',target:'it',motive:wr.motive,kind:wr.kind,id:evId,at});
  voice(st,e);
  return rec;
}
// A friend confirms (they hold the same story from another chain), contradicts (they hold another kind of story about the same
// person) or knows nothing. The change of suspicion goes through the engine's SUSPECT op and its limits.
function verify(st,a,id,stories,friends){
  const w=W().ensure(st),day=st.day;
  const asked=(b,f)=>a.verified[id+'|'+b.subject+'|'+b.pred+'|'+f];
  const pairs=[];for(const b of stories)for(const f of friends)if(f!==b.subject&&!asked(b,f))pairs.push({b,f});
  if(!pairs.length)return null;
  const {b,f}=pairs[Math.floor(draw(st,id,'verify')*pairs.length)];
  a.verified[dayKey(st,id)]=1;a.verified[id+'|'+b.subject+'|'+b.pred+'|'+f]=1;   // each story is checked with each friend once
  const C=W().CATALOG,mine=C[b.pred];
  const theirs=w.beliefs.filter(x=>x.holder===f&&x.subject===b.subject);
  let result='unknown',delta=0;
  const same=theirs.filter(x=>x.pred===b.pred&&!(x.via||[]).includes(id));
  // the echo of a story the strike already paid for (every telling of it is cooled, see strikeGuard) does not warm the town again
  const paid=!!w.strike&&!w.log.some(e=>e.type==='claim'&&e.from==='it'&&!e.cooled&&e.subject===b.subject&&e.pred===b.pred);
  if(same.some(x=>(x.via||[])[0]==='it'))result='echo',delta=paid?0:1;     // It told the friend the same thing: It tells everyone
  else if(same.length)result='confirmed',delta=-1;                        // the friend heard it elsewhere
  else if(theirs.some(x=>x.pred!==b.pred&&C[x.pred]&&mine&&C[x.pred].category!==mine.category&&x.c>=W().TH.conflictConf))result='contradicted',delta=1;
  let applied=false;
  if(delta&&!(delta<0&&!(w.suspect[id]>0))){const r=W().applyOps(st,[{kind:'SUSPECT',data:{npc:id,delta}}],{day});applied=r.applied.length>0}
  const lg=W().legendCompare?W().legendCompare(st,id,f,{day,via:'verify'}):{ok:false,slots:[]};   // they compare what It told them about its past too
  return log(st,{npc:id,act:'verify',target:f,motive:`${id} asks ${f} to confirm what It said about ${b.subject}`,subject:b.subject,pred:b.pred,result,applied,...(lg.ok?{clash:lg.slots}:{})});
}

Object.assign(PLAY_KIT,{candidates,traceSince,exchangedToday,AFTER,gate,REASK});
})();
