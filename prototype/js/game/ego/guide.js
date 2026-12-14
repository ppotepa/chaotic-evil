globalThis.EGO=globalThis.EGO||{};
/* The guided first evening (docs/game-model.md 14a): EGO leads, the clock waits for the player. Seven steps on day 0: open the messenger;
 * answer Marek and read his reply; wait for the next message; read the day-0 source; capture the whole window and inspect that exact card.
 * Each step is data: {key, hold(s), done(s), text, act, target}. A step is done when the state says so. hold(s) says the clock stands still
 * while the step waits for the player; guideSync sets or releases the session's 'guide' hold from it (SESSION.hold/release). "Zrób to" is on
 * every step. target(s) names the control the shell lights: {name, arg} (OS.highlight); the shell asks for it through OS.highlight.follow.
 * This file also holds what tutorial.js held: start and end of the guide, the skip. */
EGO.guide=(()=>{
const {store,mode,chat,heardLine,marekHi}=EGO.F;
// Marek's line about the files has arrived (delivered), seen or not.
const delivered=s=>chat(s,'adam').some(m=>typeof m.week==='string'&&/^w0_\d+_adam$/.test(m.week));
const sourceLine=s=>chat(s,'adam').find(m=>typeof m.week==='string'&&/^w0_\d+_adam$/.test(m.week))||null;
const sourceText=(s,m)=>String(m.text||(s.region==='PL'?m.pl:m.us)||'');
const sourceArchive=s=>{
  const m=sourceLine(s);if(!m)return null;
  const i=chat(s,'adam').indexOf(m),text=sourceText(s,m);
  return (s.archives||[]).find(a=>a&&a.kind==='snip'&&a.npc==='adam'&&a.appKey==='chat'&&
    (a.day??m.day??0)===(m.day??0)&&
    (a.fullWindow===true||(a.fullWindow==null&&!(a.partial||0)&&!(a.omitted||0)))&&
    Array.isArray(a.messages)&&a.messages.some(x=>x&&x.who==='npc'&&!x.cut&&(x.i===i||x.i===undefined)&&(x.day??0)===(m.day??0)&&(!m.at||x.at===m.at)&&x.text===text))||null;
};
// Explain only a failed current-day attempt to capture Marek's chat; unrelated and old cards stay silent.
const failedSourceCapture=s=>{
  const m=sourceLine(s);if(!m)return null;
  const i=chat(s,'adam').indexOf(m),text=sourceText(s,m);
  const attempts=(s.archives||[]).filter(a=>a&&a.day===(s.day??0)&&a.kind==='snip'&&a.npc==='adam'&&a.appKey==='chat');
  for(const a of attempts){
    const whole=a.fullWindow===true||(a.fullWindow==null&&!(a.partial||0)&&!(a.omitted||0));
    const matching=Array.isArray(a.messages)&&a.messages.some(x=>x&&x.who==='npc'&&(x.i===i||x.i===undefined)&&(x.day??0)===(m.day??0)&&(!m.at||x.at===m.at)&&x.text===text);
    if(!whole||a.messages?.some(x=>x&&x.who==='npc'&&(x.i===i||x.i===undefined)&&(x.day??0)===(m.day??0)&&x.cut))return 'crop';
    if(!matching)return 'missed';
  }
  return null;
};
const answerLine=s=>{
  const c=chat(s,'adam'),i=c.findLastIndex(m=>m.who==='it'&&(m.day??0)===0&&m.source!=='past');
  return i<0?null:c.slice(i+1).find(m=>m.who==='npc'&&/^reply\./.test(m.source||''))||null;
};
const answerSeen=s=>{const m=answerLine(s);return !!m&&m.seenAt!==null;};
const {OPEN_STEP,WIN}=EGO.S;
const DESK=app=>({name:'open',arg:app});
// A window is on the desktop and not minimized (the shell knows).
const winOpen=k=>OS.isOpen(k)&&!OS.isMinimized(k);
const snipping=()=>OS.capture.active();
const GUIDE=[
    {key:'open',hold:s=>marekHi(s),done:s=>winOpen('chat'),
      text:()=>['Jestem twoim EGO. Rób, co mówię, a w piątek będą patrzeć tylko na ciebie. Zaczynamy: otwórz komunikator.','I am your EGO. Do as I say, and on Friday they will look only at you. We start: open the messenger.'],
      act:()=>OPEN_STEP('chat'),target:()=>DESK('chat')},
    {key:'answer',hold:s=>marekHi(s),done:s=>chat(s,'adam').some(m=>m.who==='it'&&(m.day||0)===0),alt:s=>!marekHi(s),
      text:s=>marekHi(s)?['Marek już napisał. Odpowiedz jednym zdaniem. Potem przeczytaj jego odpowiedź, zanim cokolwiek zrobisz.','Marek has written. Answer in one line, then read his reply before doing anything else.']:['Marek zaraz napisze. Poczekaj chwilę, komunikator masz otwarty.','Marek is about to write. Give it a moment, the messenger is open.'],
      act:s=>marekHi(s)?{type:'say',npc:'adam',to:'adam',pl:'cześć, jasne. co się stało?',en:'hi, sure. what happened?',line:true,subject:'ask'}:{type:'wait'},
      target:s=>!marekHi(s)?WIN('chat'):!winOpen('chat')?DESK('chat'):s.activeNpc!=='adam'?{name:'contact',arg:'adam'}:{name:'chat.box'}},
    {key:'reply',hold:s=>!!answerLine(s),done:s=>answerSeen(s)||!!sourceLine(s),alt:s=>!!answerLine(s),
      text:s=>answerLine(s)?['Marek odpisał. Przeczytaj jego odpowiedź w rozmowie.','Marek replied. Read his answer in the chat.']:['Wiadomość wysłana. Kliknij Czekaj, żeby przejść do odpowiedzi Marka.','Message sent. Click Wait to move to Marek’s reply.'],
      act:s=>answerLine(s)?{type:'read',npc:'adam',to:'adam'}:{type:'wait'},target:s=>!winOpen('chat')?DESK('chat'):s.activeNpc!=='adam'?{name:'contact',arg:'adam'}:answerLine(s)?{name:'chat.new'}:{name:'time-wait'}},
    {key:'wait',hold:()=>false,done:s=>delivered(s),
      text:()=>['Daj Markowi chwilę. Kliknij Czekaj, żeby przejść do jego kolejnej wiadomości.','Give Marek a moment. Click Wait to move to his next message.'],
      act:()=>({type:'wait'}),target:()=>({name:'time-wait'})},
    {key:'read',hold:()=>true,done:s=>heardLine(s),
      text:()=>['Przyszła osobna wiadomość Marka o plikach z firmy. Otwórz rozmowę i przeczytaj ją, zanim cokolwiek zrobisz.','Marek sent a separate message about the firm’s files. Open the chat and read it before doing anything.'],
      act:()=>({type:'read',npc:'adam',to:'adam'}),target:s=>!winOpen('chat')?DESK('chat'):s.activeNpc!=='adam'?{name:'contact',arg:'adam'}:{name:'chat.new'}},
    {key:'capture',hold:()=>true,done:s=>!!sourceArchive(s),
      text:s=>failedSourceCapture(s)==='crop'?['Ten zrzut jest przycięty. Pokaż wiadomość Marka o plikach. Kliknij PrtSc, potem kliknij okno czatu. Nie przeciągaj.','That capture is cropped. Scroll to Marek’s message about the files. Click PrtSc, then click the chat window. Do not drag.']:
        failedSourceCapture(s)==='missed'?['Na zrzucie brakuje wiadomości Marka o plikach. Przewiń do niej rozmowę. Kliknij PrtSc, potem kliknij całe okno czatu. Nie przeciągaj.','That capture missed Marek’s message about the files. Scroll to it. Click PrtSc, then click the whole chat window. Do not drag.']:
        ['Marek wspomniał o plikach. Zrób zrzut całego okna rozmowy. Kliknij PrtSc, potem kliknij okno. Nie przeciągaj.','Marek mentioned the files. Capture the whole chat window. Click PrtSc, then click the window. Do not drag.'],
      act:()=>({type:'capture',npc:'adam',to:'adam',inspectLater:true}),target:()=>!winOpen('chat')?DESK('chat'):snipping()?WIN('chat'):{name:'tray.snap'}},
    {key:'card',hold:()=>true,done:s=>{const a=sourceArchive(s);return !!a&&gstore(s)?.inspectedId===a.id},
      text:()=>['W folderze „Moje dokumenty” kliknij zrzut rozmowy z Markiem. Sprawdź, kto napisał wiadomość i kiedy.','In My Documents, click the capture of your chat with Marek. Check who wrote the message and when.'],
      act:s=>OPEN_STEP('archive',{ring:WIN('archive'),id:sourceArchive(s)?.id}),target:s=>{const a=sourceArchive(s);return !winOpen('archive')?DESK('archive'):a?{name:'archive',arg:a.id}:WIN('archive')}},
  ];
const gstore=s=>{const h=store(s);return h&&h.guide&&typeof h.guide==='object'?h.guide:null};
const guideOn=s=>{const g=gstore(s);return !!(g&&g.on&&(s.tutorial||0)<6&&s.started!==false&&mode(s)!=='off')};
function curStep(s){
  const g=gstore(s);if(!g)return null;
  // Old saves could reach the archive step with only a cropped image.
  let start=Math.max(0,g.step|0);
  if(start>=GUIDE.length-1&&!sourceArchive(s))start=GUIDE.findIndex(x=>x.key===(sourceLine(s)?'capture':'wait'));
  for(let i=start;i<GUIDE.length;i++)if(!GUIDE[i].done(s))return GUIDE[i];
  return null;
}
const guideHolds=s=>{if(!guideOn(s))return false;const st=curStep(s);return !!(st&&st.hold(s))};
const guideTarget=s=>{if(!guideOn(s))return null;const st=curStep(s);return st?st.target(s):null};
let lastHold=false;
// The clock waits while a step waits for the player: one reason, 'guide', on the session; the time buttons follow it.
function syncHold(s){
  const hd=guideHolds(s);
  if(hd)SESSION.hold(s,'guide');else SESSION.release(s,'guide');
  if(hd!==lastHold){lastHold=hd;try{OS.taskbar.sync()}catch(e){}}
}
function guideStart(s){if(!s)return;(s.hints=store(s)||{}).guide={on:true,step:0};s.tutorial=0;syncHold(s)}
function guideEnd(s,skipped){
  const g=gstore(s);if(g){g.on=false;g.skipped=!!skipped}
  if(s)s.tutorial=6;
  if(s)syncHold(s);
  lastHold=false;
  if(s?.hints)delete s.hints.last;
  try{OS.balloon.hide();OS.highlight.clear();save()}catch(e){}
}
// Moves the guide on past the steps that are done; ends it when all are (or on a later day).
function guideSync(s){
  if(!s)return;
  if(!guideOn(s)){syncHold(s);return}
  const g=gstore(s);
  if(s.day>0){guideEnd(s,false);return}
  const st=curStep(s);
  if(!st){guideEnd(s,false);return}
  g.step=GUIDE.indexOf(st);
  syncHold(s);
}
function inspected(s,id){
  const g=gstore(s),a=sourceArchive(s);
  if(!g||!id||!a||a.id!==id)return false;
  g.inspectedId=id;guideSync(s);return true;
}
function guideHint(s){
  if(!s||!guideOn(s))return null;
  const st=curStep(s);if(!st)return null;
  const [pl,en]=st.text(s),a=st.act(s);
  const failure=st.key==='capture'?failedSourceCapture(s):null;
  return {id:'guide:'+st.key+(st.alt&&st.alt(s)?':alt':'')+(failure?':'+failure:''),kind:'zegar',side:'devil',tone:'even',pl,en,act:a,guide:true,who:'adam'};
}
return {GUIDE,guideOn,guideHolds,guideTarget,guideSync,guideStart,guideEnd,guideHint,inspected};
})();
