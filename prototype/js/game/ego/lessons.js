globalThis.EGO=globalThis.EGO||{};
/* The lessons of the days (director-review 5): one guided visit per feature, as data and a predicate. A lesson is a hint with an "open"
 * step that "Zrób to" performs; state.hints.lessons[key]=day keeps it to once. The diary's last line (lessonLine) says what the day taught. */
EGO.lessons=(()=>{
const {LEARN,lang,form,pname}=EGO.T;
const {FINALE_DAY,OPEN,store,club,gone,ledger,nowOf}=EGO.F;
const {H,OPEN_STEP,WIN}=EGO.S;
const {bridge}=EGO.F;
  const dues=s=>(s.mail||[]).find(m=>m.folder==='inbox'&&m.week==='w2_1700_club_club_dues');
  const thread=s=>(s.events||[]).find(e=>['w2_1730_robert_tw1','w2_1730_tomek_ts1'].includes(e.id)&&e.shown!==false);
  // A file inspection has an object (step.who) but no conversation partner. It is available while awaiting a chat reply.
  const LESSONS=[
    {key:'profile',day:1,make:s=>{const c=bridge(s),id=c?c.b.id:(club().find(x=>!gone(s,x)&&(s.contacts||{})[x])||'tomek');
      return H('lekcja:profile','okazja',`Otwórz profil ${form(id,'gen')}. Sprawdź, czym zyskasz przychylność.`,`Open ${pname(id,true)}’s profile. Find out what buys loyalty.`,{who:id,lesson:'profile',step:OPEN_STEP('profile',{who:id,ring:WIN('profile')})})}},
    {key:'mail',day:2,make:s=>H('lekcja:mail','lekcja','Otwórz list z klubu. Do kiedy trzeba opłacić składki?','Open the club letter. Check the dues deadline.',{lesson:'mail',step:OPEN_STEP('mail',{ring:WIN('mail'),id:dues(s)?.id})})},
    {key:'calendar',day:2,make:s=>H('lekcja:calendar','lekcja','Wpłaty do piątku. W kalendarzu wybierz 8 września i sprawdź godzinę zebrania.','Dues by Friday. Check the meeting time on 8 September in Calendar.',{lesson:'calendar',step:OPEN_STEP('calendar',{day:7,ring:WIN('calendar')})})},
    {key:'forum',day:2,make:s=>{
      const rumour=thread(s)?.id==='w2_1730_tomek_ts1';
      return H('lekcja:forum','lekcja',
        rumour?'Tomek pisze o Marku. Sprawdź na forum, co właściwie usłyszał.':'Robert założył wątek o zebraniu. Na forum sprawdź, kto się wybiera.',
        rumour?'Check the forum. What did Tomek actually hear about Marek?':'Open Robert’s forum thread. Who’s going to the meeting?',
        {lesson:'forum',step:OPEN_STEP('web',{page:'forum',ring:WIN('web')})})}},
    {key:'briefcase',day:3,make:s=>H('lekcja:briefcase','lekcja','W Aktówce otwórz teczkę Marka. Sprawdź, kto co wie.','Open Marek’s file in the Briefcase. Who knows what?',{lesson:'briefcase',step:OPEN_STEP('briefcase',{who:'adam',ring:WIN('briefcase')})})},
    {key:'ego',day:4,make:s=>H('lekcja:ego','lekcja','Kliknij EGO obok zegara. W Historii sprawdź, które rady wykonałeś. Anioł to maska.','Click EGO by the clock. History shows which tips you followed. The angel is a mask.',{lesson:'ego',step:OPEN_STEP('ego',{ring:{name:'ego.log'}})})},
    {key:'legend',day:5,make:s=>{const e=ledger(s).find(x=>x.from==='it'&&!gone(s,x.to)),id=e?e.to:(club().find(x=>!gone(s,x)&&(s.contacts||{})[x])||'tomek');
      return H('lekcja:legend','lekcja',`„Moja legenda” w profilu: co ${form(id,'dat')} o sobie naopowiadałeś. Dwie wersje to wpadka. Sprawdź.`,`"My legend" in the profile: what you told ${pname(id,true)} about yourself. Two versions are a slip. Check.`,{who:id,lesson:'legend',step:OPEN_STEP('profile',{who:id,tab:'archive',ring:WIN('profile')})})}},
    {key:'meeting',day:7,from:17*60+30,make:s=>H('lekcja:meeting','lekcja','O 18:00 zebranie kończy tydzień. Zanim przesuniesz czas, sprawdź ostatnie wpisy na forum.','The 6 pm meeting ends the week. Check the latest forum posts before you skip ahead.',{lesson:'meeting',step:OPEN_STEP('web',{page:'forum',ring:WIN('web')})})}
  ];
  const LESSON_AT=16*60,AGAIN=90;   // a lesson of the day stays on offer until it is taken or the day ends; shown again after AGAIN game minutes
  function lessons(s){
    const h=store(s),out=[];
    for(const L of LESSONS){
      if(L.day!==s.day||(L.from&&(s.minute||0)<L.from)||(h&&h.lessons&&h.lessons[L.key]!==undefined))continue;
      if(s.day===2){
        if(!dues(s)||nowOf(s)-(h?.lastDiscovery??-Infinity)<15)continue;
        if(L.key==='calendar'&&h?.lessons?.mail!==2)continue;
        if(L.key==='forum'&&(h?.lessons?.calendar!==2||!thread(s)))continue;
      }
      const at=h&&h.lessonAt&&h.lessonAt[L.key];
      if(Number.isFinite(at)&&nowOf(s)>=at&&nowOf(s)-at<AGAIN)continue;
      try{out.push(L.make(s))}catch(e){}
    }
    return out;
  }
  // Credit only the concrete feature visit that fulfills a currently offered weekly lesson.
  // `what` is supplied by the shell after a player opens/selects real content, not by the hint action.
  function observe(s,{app,what}={}){
    if(!s||!Number.isInteger(s.day))return false;
    const h=store(s);if(!h)return false;
    const credit=(key,day)=>{
      const L=LESSONS.find(x=>x.key===key);
      if(!L||s.day!==day||L.day!==day||h.lessons?.[key]!==undefined)return false;
      h.lessons=h.lessons||{};h.lessons[key]=s.day;
      if(h.lessonTargets)delete h.lessonTargets[key];
      if(day===2)h.lastDiscovery=nowOf(s);
      return key;
    };
    if(app==='profile'&&what&&typeof what==='object'){
      const key=what.tab==='public'?'profile':what.tab==='archive'?'legend':null;
      if(key&&typeof what.who==='string'){
        const L=LESSONS.find(x=>x.key===key);
        const offered=h.lessonTargets?.[key];
        if(offered&&offered.day===s.day){
          if(offered.who!==what.who||offered.tab!==what.tab)return false;
          return credit(key,L?.day);
        }
        const step=L&&L.make(s).step;
        if(step&&step.who===what.who&&step.tab===(what.tab==='archive'?'archive':undefined))return credit(key,L.day);
      }
    }
    if(app==='calendar'&&what===7)return credit('calendar',2);
    if(app==='mail'&&typeof what==='string'&&(s.mail||[]).some(m=>m&&m.id===what&&m.week==='w2_1700_club_club_dues'))return credit('mail',2);
    if(app==='web'&&what==='forum'){
      if(s.day===2&&thread(s))return credit('forum',2);
      return s.day===7&&(s.minute||0)>=17*60+30?credit('meeting',7):false;
    }
    if(app==='briefcase'&&what==='adam')return credit('briefcase',3);
    if(app==='ego'&&what==='history')return credit('ego',4);
    return false;
  }
  // Called by rules.mark only after this exact lesson hint was displayed.
  // Snapshot dynamic profile targets so later bridge/ledger changes cannot retarget the lesson.
  function offered(s,hint){
    if(!s||!hint||!hint.lesson||!hint.id)return false;
    const key=hint.lesson,L=LESSONS.find(x=>x.key===key),h=store(s),step=hint.step;
    if(!L||!h||L.day!==s.day||hint.id!=='lekcja:'+key||h.shown?.[hint.id]!==s.day||h.lessons?.[key]!==undefined)return false;
    const tab=step?.tab==='archive'?'archive':step?.tab==null?'public':null;
    if(!['profile','legend'].includes(key)||!step||step.type!=='open'||step.app!=='profile'||!step.who||
      (key==='profile'&&tab!=='public')||(key==='legend'&&tab!=='archive'))return false;
    const current=L.make(s).step;
    if(!current||current.who!==step.who||current.tab!==step.tab)return false;
    (h.lessonTargets??={})[key]={day:s.day,who:step.who,tab};
    return true;
  }
  // The diary's last line: what was learned on the day just lived, and what comes tomorrow (strings in the player's language, each with its own label).
  function lessonLine(s){
    const d=Math.max(0,Math.min(FINALE_DAY,(s.minute||0)<=OPEN&&s.day>0?s.day-1:s.day)),i=lang(s)==='pl'?0:1;
    return {today:(i?'Today: ':'Dziś: ')+LEARN[d][i]+'.',tomorrow:d>=FINALE_DAY?'':(i?'Tomorrow: ':'Jutro: ')+LEARN[d+1][i]+'.'};
  }
return {LESSONS,LESSON_AT,lessons,lessonLine,observe,offered};
})();
