'use strict';
/* World, the legend ledger (docs/game-model.md 8.3a): who heard which value of It's past, doubt, retelling, comparing, the view for the model. */
(()=>{
const {BANNED_RE,EAR,LEG,NPCS,SLOT_TOPIC,TH,addBelief,awareness,bumpSuspect,cause,circleMates,claim,ensure,faith,findBelief,foldT,formOf,imgDelta,isNpc,note,spread,uniq}=WORLD_KIT;
const sameValue=(slot,a,b)=>{
  const x=foldT(a).replace(/[^\p{L}\p{N} ]+/gu,' ').trim(),y=foldT(b).replace(/[^\p{L}\p{N} ]+/gu,' ').trim();
  if(x===y)return true;
  if(slot!=='adventure')return false;
  const tok=s=>new Set(s.split(/\s+/).filter(t=>t.length>=5&&!/lem$/.test(t)));
  const A=tok(x);return [...tok(y)].some(t=>A.has(t));
};
const impressionable=(state,id)=>faith(state,id)>=LEG.faith&&awareness(state,id)<LEG.aware;
function doubtOnce(w,npc,day,why){
  const done=(w.alarm??={}),k='legend:'+day+':'+npc;
  if(done[k]||!isNpc(npc))return false;
  done[k]=day;bumpSuspect(w,npc,1);note(w,'alarm',{day,npc,why});
  if(why!=='legend_clash')cause(w,{day,kind:'check',who:[npc],why});
  return true;
}
const legendOf=(w)=>{if(!Array.isArray(w.legend))w.legend=[];return w.legend};
// boast(state, to, {slot, value, size, claim, lang}, {day, minute}) -> {ok, entry, take} | {ok:false, reason}. It tells `to` a value of a slot.
function boast(state,to,b,opts={}){
  const w=ensure(state),day=opts.day??state.day,L=legendOf(w);
  if(!isNpc(to))return {ok:false,reason:'unknown_id'};
  if(w.departed[to])return {ok:false,reason:'departed'};
  if(!b||!LEG.slots.includes(b.slot)||!LEG.sizes.includes(b.size))return {ok:false,reason:'bad_attr'};
  const value=String(b.value||'').trim().slice(0,40),claim=String(b.claim||b.value||'').trim().slice(0,LEG.claimMax);
  if(!value||BANNED_RE.test(foldT(claim+' '+value))||WCL.excludedContent(claim+' '+value,null))return {ok:false,reason:'excluded_content'};
  const ear=EAR[to]||{},text=foldT(claim+' '+value),topic=SLOT_TOPIC[b.slot];
  const inField=!!(ear.field&&ear.field.test(text)),absurd=b.size==='absurd';
  const other=LEG.exclusive.includes(b.slot)&&L.find(e=>e.to===to&&e.slot===b.slot&&e.from!=='it'&&!sameValue(b.slot,e.base,value));
  const fit=!!(ear.likes&&ear.likes.test(text))||(ear.topics||[]).includes(topic);
  const doubted=inField||absurd||!!other;
  const lang=b.lang||(state.region==='PL'?'pl':'en');
  const entry={id:'lg'+(w.legendN=(w.legendN||0)+1),to,from:'it',slot:b.slot,topic,value,base:value,claim,size:b.size,lang,day,minute:opts.minute??state.minute??0,
    take:doubted?'doubtful':'impressed',chain:[{from:'it',value}]};
  L.push(entry);
  if(doubted){
    imgDelta(state,to,'trust',LEG.doubtTrust,day);
    doubtOnce(w,to,day,inField?'legend_field':absurd?'legend_absurd':'legend_third');
  }else{
    imgDelta(state,to,'usefulness',LEG.respect+(fit?LEG.respectFit:0),day);
    if(fit&&impressionable(state,to))imgDelta(state,to,'trust',LEG.trustImpressed,day);
    imgDelta(state,to,'closeness',LEG.warmth+(b.size==='humble'?LEG.humbleWarmth:0),day);
  }
  note(w,'boast',{day,npc:to,slot:b.slot,value,size:b.size,take:entry.take,fit,why:inField?'field':absurd?'absurd':other?'third':null});
  return {ok:true,entry,take:entry.take,fit};
}
// Retelling: an admirer inflates the value, a doubter turns it into ridicule.
const UP={
  pl:{role:{programista:'kierownik',informatyk:'kierownik',admin:'kierownik',grafik:'kierownik',konsultant:'kierownik',specjalista:'kierownik',handlowiec:'kierownik',fotograf:'kierownik',
      projektant:'kierownik',dziennikarz:'kierownik','lider zespołu':'kierownik',ekspert:'kierownik',kierownik:'dyrektor',menedżer:'dyrektor',szef:'dyrektor',dyrektor:'prezes'},
    employer:{'duża firma':'międzynarodowa firma',korpo:'międzynarodowa firma',startup:'korpo',bank:'duża firma','agencja reklamowa':'duża firma'},
    city:{Kraków:'Warszawa',Wrocław:'Warszawa',Gdańsk:'Warszawa',Poznań:'Warszawa',Warszawa:'Londyn',Dublin:'Londyn',Londyn:'Nowy Jork',Berlin:'Nowy Jork'},
    famous_contact:{szef:'dyrektor',dyrektor:'prezes',redaktor:'wydawca','kumpel z branży':'właściciel','kumpel z hurtowni':'właściciel',właściciel:'prezes'}},
  en:{role:{'a programmer':'a manager','an admin':'a manager','a designer':'a manager','a consultant':'a manager','a specialist':'a manager','a salesman':'a manager','a photographer':'a manager',
      'a journalist':'a manager','a team lead':'a manager','an expert':'a manager','a manager':'a director','the boss':'a director','a director':'the CEO'},
    employer:{'a big firm':'an international firm','a corporation':'an international firm','a startup':'a corporation','a bank':'a big firm','an ad agency':'a big firm'},
    city:{Krakow:'Warsaw',Wroclaw:'Warsaw',Gdansk:'Warsaw',Poznan:'Warsaw',Warsaw:'London',Dublin:'London',London:'New York',Berlin:'New York'},
    famous_contact:{'the boss':'a director','a director':'the CEO','an editor':'a publisher','a buddy in the trade':'the owner','a buddy at a wholesaler':'the owner','the owner':'the CEO'}}
};
function inflate(slot,value,lang){
  const t=(UP[lang]||UP.pl)[slot];
  if(t&&t[value])return t[value];
  if(slot==='money'){const m=/^(\d+)(.*)$/.exec(value);if(m)return String(+m[1]*2)+m[2];
    const words=lang==='en'?[['thousands','tens of thousands'],['tens of thousands','millions']]:[['kilka','kilkanaście'],['kilkanaście','kilkadziesiąt'],['kilkadziesiąt','setki']];
    for(const [a,b] of words)if(value.startsWith(a))return b+value.slice(a.length);}
  return value;
}
// A line about a ledger entry in its language: kind 'pass' (gossip), 'mock' (a doubter laughs), 'proof' (asks It for proof).
function third(slot,v,lang){
  if(lang==='en')return {city:`he worked in ${v}`,employer:`he worked at ${v}`,role:`he was ${v}`,money:`he made ${v}`,famous_contact:`he knows ${v}`,project:`he did ${v}`,
    adventure:String(v).replace(/^i'?ve\b/i,'he has').replace(/^i\b/i,'he').replace(/\bmy\b/gi,'his')}[slot];
  return {city:`robił w ${formOf(v,'loc')}`,employer:`robił w ${formOf(v,'loc')}`,role:`był ${formOf(v,'ins')}`,money:`zarabiał ${v}`,famous_contact:`zna ${formOf(v,'acc')}`,project:`robił ${formOf(v,'acc')}`,
    adventure:String(v).replace(/łem\b/g,'ł').replace(/lem\b/g,'l')}[slot];
}
function legendLine(e,kind){
  const r=legendLine2(e,kind);
  return e.lang==='en'?{pl:r.en,en:r.en}:r;   // a boast told in English is retold in English in both texts (never half Polish)
}
function legendLine2(e,kind){
  const v=e.value,lang=e.lang==='en'?'en':'pl',t=third(e.slot,v,lang);
  if(kind==='proof'){
    const pl={city:`naprawdę robiłeś w ${formOf(v,'loc')}? masz jakieś zdjęcie stamtąd?`,employer:`naprawdę robiłeś w ${formOf(v,'loc')}? pokażesz coś stamtąd?`,role:`serio byłeś ${formOf(v,'ins')}? opowiedz, co dokładnie robiłeś`,
      money:`serio zarabiałeś ${v}? jakoś nie widać`,famous_contact:`serio znasz ${formOf(v,'acc')}? to mnie przedstaw`,project:`pokażesz te ${formOf(v,'acc')}? chętnie zobaczę`,adventure:'serio? opowiedz coś więcej, bo brzmi jak bajka'}[e.slot];
    const en={city:`you really worked in ${v}? got any photos from there?`,employer:`you really worked at ${v}? can you show me something?`,role:`you were really ${v}? tell me what you actually did`,
      money:`you really made ${v}? doesn't show`,famous_contact:`you really know ${v}? introduce me then`,project:`can I see those ${v}? I'd love to`,adventure:'really? tell me more, it sounds like a fairy tale'}[e.slot];
    return {pl,en};
  }
  if(kind==='mock')return lang==='en'?{pl:`mówi, że ${t}. jasne, jasne`,en:`he says ${t}. sure he did`}:{pl:`mówi, że ${t}. jasne, jasne`,en:`he says ${t}. sure he did`};
  return {pl:`mówił, że ${t}`,en:`he said ${t}`};
}
// "about <the slot>" for EGO: {pl, en} ("o Warszawie", "about Warsaw").
function legendAbout(e){
  const v=e.value,pl={city:`o ${formOf(v,'loc')}`,employer:`o ${formOf(v,'loc')}`,role:'o twojej dawnej robocie',money:'o twoich zarobkach',famous_contact:'o twoich znajomościach',project:'o twoich projektach',adventure:'o twoich przygodach'}[e.slot];
  const en={city:`about ${v}`,employer:`about ${v}`,role:'about your old job',money:'about your earnings',famous_contact:'about your contacts',project:'about your projects',adventure:'about your adventures'}[e.slot];
  return e.lang==='en'?{pl:en,en}:{pl,en:en};
}
const holdsBoasts=(w,id)=>w.beliefs.some(b=>b.holder===id&&b.subject==='it'&&b.pred==='it_boasts'&&b.c>=TH.minHopConf);
// legendPass(state, from, to, entryId, {day}) -> {ok, entry, mock, clash} | {ok:false, reason}. `from` retells what It claimed to `to`.
// A believed boast is inflated and earns It a little standing with the hearer (a follower's word counts more than It's own); a doubted one is
// told as a joke and carries it_boasts. Then the two compare notes (legendCompare): a different value of the slot is the third-party trigger.
function legendPass(state,from,to,entryId,opts={}){
  const w=ensure(state),day=opts.day??state.day,L=legendOf(w);
  const e=L.find(x=>x.id===entryId&&x.to===from);
  if(!e)return {ok:false,reason:'no_entry'};
  if(!isNpc(to)||!isNpc(from)||from===to||w.departed[to]||w.departed[from])return {ok:false,reason:'unknown_id'};
  if(!circleMates(from,to))return {ok:false,reason:'not_adjacent'};
  if(L.some(x=>x.to===to&&x.slot===e.slot&&sameValue(e.slot,x.base,e.base)))return {ok:false,reason:'heard'};
  const mock=e.take!=='impressed'||holdsBoasts(w,from);
  const value=mock?e.value:inflate(e.slot,e.value,e.lang);
  const ne={id:'lg'+(w.legendN=(w.legendN||0)+1),to,from,slot:e.slot,topic:e.topic,value,base:e.base,claim:e.claim,size:e.size,lang:e.lang,day,minute:opts.minute??state.minute??0,
    take:mock?'doubtful':'impressed',chain:e.chain.concat([{from,value,...(mock?{mock:true}:{})}])};
  L.push(ne);
  if(mock){
    if(!holdsBoasts(w,from))addBelief(state,{holder:from,subject:'it',pred:'it_boasts',c:LEG.laughC,via:[],day});
    const r=spread(state,'it','it_boasts',from,to,{day});
    if(!r.ok&&!findBelief(w,to,'it','it_boasts'))addBelief(state,{holder:to,subject:'it',pred:'it_boasts',c:LEG.laughC,via:[from],day,arr:day});
    note(w,'legend_laugh',{day,from,to,slot:e.slot,value});
  }else imgDelta(state,to,'usefulness',LEG.endorse,day);
  const clash=legendCompare(state,from,to,{day,via:'gossip'});
  return {ok:true,entry:ne,mock,clash:clash.ok?clash.slots:[],line:legendLine(ne,mock?'mock':'pass')};
}
// legendCompare(state, a, b, {day, via, before}) -> {ok, slots}: two people of one circle compare what they heard; a slot with two different values
// (as It told them; at least one of the two heard It directly) is a clash: both learn it_boasts, lose a little trust and doubt It once.
// Only the exclusive slots clash. Each pair and slot clashes once.
function legendCompare(state,a,b,opts={}){
  const w=ensure(state),day=opts.day??state.day,L=legendOf(w);
  if(!isNpc(a)||!isNpc(b)||a===b||w.departed[a]||w.departed[b]||!circleMates(a,b))return {ok:false,slots:[]};
  const done=(w.alarm??={}),pair=[a,b].sort().join('+'),slots=[];
  const ok=e=>opts.before==null||e.day<opts.before;
  for(const slot of LEG.exclusive){
    const k='lgclash:'+pair+':'+slot;if(done[k])continue;
    const A=L.filter(e=>e.to===a&&e.slot===slot&&ok(e)),B=L.filter(e=>e.to===b&&e.slot===slot&&ok(e));
    const hit=A.flatMap(x=>B.filter(y=>(x.from==='it'||y.from==='it')&&!sameValue(slot,x.base,y.base)).map(y=>[x,y]))[0];
    if(!hit)continue;
    done[k]=day;slots.push(slot);
    for(const [x,o] of [[a,b],[b,a]]){
      addBelief(state,{holder:x,subject:'it',pred:'it_boasts',c:LEG.boastsC,via:[o],day});
      imgDelta(state,x,'trust',LEG.clashTrust,day);doubtOnce(w,x,day,'legend_clash');
      for(const e of L)if(e.to===x&&e.slot===slot)e.take='doubtful';
    }
    note(w,'legend_clash',{day,a,b,slot,va:hit[0].base,vb:hit[1].base,via:opts.via||null});
    cause(w,{day,kind:'legend',who:[a,b],slot});
  }
  return {ok:slots.length>0,slots};
}
// The day tick: circle mates have talked overnight; what they heard before today meets.
function legendStep(state,w,day){
  if(!legendOf(w).length)return;
  for(let i=0;i<NPCS.length;i++)for(let j=i+1;j<NPCS.length;j++)legendCompare(state,NPCS[i],NPCS[j],{day,via:'tick',before:day});
}
// What one person heard about It's past and their take: {take: impressed|doubtful|laughs, claims:[<= heardMax short claims]} | null.
function legendView(state,npc){
  const w=ensure(state),mine=legendOf(w).filter(e=>e.to===npc),laughs=holdsBoasts(w,npc);
  if(!mine.length&&!laughs)return null;
  const claims=uniq(mine.slice().reverse().map(e=>e.from==='it'?e.claim:legendLine(e,'pass')[e.lang==='en'?'en':'pl'])).slice(0,LEG.heardMax);
  return {take:laughs?'laughs':mine.some(e=>e.take==='doubtful')?'doubtful':'impressed',claims};
}
Object.assign(WORLD_KIT,{sameValue,impressionable,boast,inflate,legendLine,legendAbout,holdsBoasts,legendPass,legendCompare,legendStep,legendView});
})();
