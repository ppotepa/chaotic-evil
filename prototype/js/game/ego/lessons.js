globalThis.EGO=globalThis.EGO||{};
/* The lessons of the days (director-review 5): one guided visit per feature, as data and a predicate. A lesson is a hint with an "open"
 * step that "Zrób to" performs; state.hints.lessons[key]=day keeps it to once. The diary's last line (lessonLine) says what the day taught. */
EGO.lessons=(()=>{
const {LEARN,lang,form,pname}=EGO.T;
const {FINALE_DAY,OPEN,store,club,gone,ledger,nowOf}=EGO.F;
const {H,OPEN_STEP,WIN}=EGO.S;
const {bridge}=EGO.F;
  const LESSONS=[
    {key:'profile',day:1,make:s=>{const c=bridge(s),id=c?c.b.id:(club().find(x=>!gone(s,x)&&(s.contacts||{})[x])||'tomek');
      return H('lekcja:profile','okazja',`Zanim napiszesz do ${form(id,'gen')}, otwórz profil. Kto czego chce, tym zapłacisz. Ludzie to materiał.`,`Before you write to ${pname(id,true)}, open the profile. What a person wants is what you pay with. People are material.`,{who:id,lesson:'profile',step:OPEN_STEP('profile',{who:id,ring:WIN('profile')})})}},
    {key:'mail',day:2,make:s=>H('lekcja:mail','lekcja','Przyszedł list o składkach. Widać z niego, kto płaci i kogo liczą. Otwórz pocztę.','A letter about the dues came. It shows who pays and who is being counted. Open the mail.',{lesson:'mail',step:OPEN_STEP('mail',{ring:WIN('mail'),pick:'dues'})})},
    {key:'calendar',day:2,make:s=>H('lekcja:calendar','lekcja','Kalendarz trzyma każdy dzień: co zrobiliśmy i co ludzie zapamiętają. Otwórz go, zanim zapomnisz.','The calendar keeps every day: what we did and what people will remember. Open it before you forget.',{lesson:'calendar',step:OPEN_STEP('calendar',{ring:WIN('calendar')})})},
    {key:'forum',day:2,make:s=>H('lekcja:forum','lekcja','Forum pokaże, jak plotka wraca innymi słowami. Tam widać, kto mówi za nas.','The forum shows how a rumour comes back in other words. There you see who speaks for us.',{lesson:'forum',step:OPEN_STEP('web',{page:'forum',ring:WIN('web')})})},
    {key:'briefcase',day:3,make:s=>H('lekcja:briefcase','lekcja','Aktówka. Każdy ma tam teczkę: kto co wie i kto komu powiedział. Otwórz teczkę Marka.','The briefcase. Everyone has a file there: who knows what and who told whom. Open Marek\'s file.',{who:'adam',lesson:'briefcase',step:OPEN_STEP('briefcase',{who:'adam',ring:WIN('briefcase')})})},
    {key:'ego',day:4,make:s=>H('lekcja:ego','lekcja','Historia EGO: wszystko, co ci poradziło, i co z tego zrobiłeś. Anioł to tylko maska, dobroć też jest narzędziem.','The EGO history: all it advised, and what you did with it. The angel is only a mask; kindness is a tool too.',{lesson:'ego',step:OPEN_STEP('ego',{ring:{name:'ego.log'}})})},
    {key:'legend',day:5,make:s=>{const e=ledger(s).find(x=>x.from==='it'&&!gone(s,x.to)),id=e?e.to:(club().find(x=>!gone(s,x)&&(s.contacts||{})[x])||'tomek');
      return H('lekcja:legend','lekcja',`„Moja legenda” w profilu: co ${form(id,'dat')} o sobie naopowiadałeś. Dwie wersje to wpadka. Sprawdź.`,`"My legend" in the profile: what you told ${pname(id,true)} about yourself. Two versions are a slip. Check.`,{who:id,lesson:'legend',step:OPEN_STEP('profile',{who:id,tab:'archive',ring:WIN('profile')})})}},
    {key:'meeting',day:7,from:17*60+30,make:s=>H('lekcja:meeting','lekcja','Zebranie za pół godziny. Otwórz forum: ludzie powtarzają tam to, co wiedzą. Nasze słowa w ich ustach.','The meeting is in half an hour. Open the forum: people repeat what they know there. Our words in their mouths.',{lesson:'meeting',step:OPEN_STEP('web',{page:'forum',ring:WIN('web')})})}
  ];
  const LESSON_AT=16*60,AGAIN=90;   // a lesson of the day stays on offer until it is taken or the day ends; shown again after AGAIN game minutes
  function lessons(s){
    const h=store(s),out=[];
    for(const L of LESSONS){
      if(L.day!==s.day||(L.from&&(s.minute||0)<L.from)||(h&&h.lessons&&h.lessons[L.key]!==undefined))continue;
      const at=h&&h.lessonAt&&h.lessonAt[L.key];
      if(Number.isFinite(at)&&nowOf(s)>=at&&nowOf(s)-at<AGAIN)continue;
      try{out.push(L.make(s))}catch(e){}
    }
    return out;
  }
  // The diary's last line: what was learned on the day just lived, and what comes tomorrow (strings in the player's language, each with its own label).
  function lessonLine(s){
    const d=Math.max(0,Math.min(FINALE_DAY,(s.minute||0)<=OPEN&&s.day>0?s.day-1:s.day)),i=lang(s)==='pl'?0:1;
    return {today:(i?'Today: ':'Dziś: ')+LEARN[d][i]+'.',tomorrow:d>=FINALE_DAY?'':(i?'Tomorrow: ':'Jutro: ')+LEARN[d+1][i]+'.'};
  }
return {LESSONS,LESSON_AT,lessons,lessonLine};
})();
