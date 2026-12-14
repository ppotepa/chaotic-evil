globalThis.EGO=globalThis.EGO||{};
/* The guided first evening (docs/game-model.md 14a): EGO leads, the clock waits for the player. Seven steps on day 0: open the messenger;
 * answer Marek; wait for his line about the files; read it; capture the whole window with a click; open the capture's card; wait for the evening.
 * Each step is data: {key, hold(s), done(s), text, act, target}. A step is done when the state says so. hold(s) says the clock stands still
 * while the step waits for the player; guideSync sets or releases the session's 'guide' hold from it (SESSION.hold/release). "Zrób to" is on
 * every step. target(s) names the control the shell lights: {name, arg} (OS.highlight); the shell asks for it through OS.highlight.follow.
 * This file also holds what tutorial.js held: start and end of the guide, the skip. */
EGO.guide=(()=>{
const {store,mode,chat,captured,heardLine,marekHi}=EGO.F;
// Marek's line about the files has arrived (delivered), seen or not.
const delivered=s=>chat(s,'adam').some(m=>typeof m.week==='string'&&/^w0_\d+_adam$/.test(m.week));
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
      text:s=>marekHi(s)?['Marek już napisał. Odpowiedz mu jednym zdaniem. Kto słucha, dostaje cudze sekrety.','Marek has written. Answer him with one line. Whoever listens gets other people\'s secrets.']:['Marek zaraz napisze. Poczekaj chwilę, komunikator masz otwarty.','Marek is about to write. Give it a moment, the messenger is open.'],
      act:s=>marekHi(s)?{type:'say',npc:'adam',to:'adam',pl:'cześć, jasne. co się stało?',en:'hi, sure. what happened?',line:true,subject:'ask'}:{type:'wait'},
      target:s=>!marekHi(s)?WIN('chat'):!winOpen('chat')?DESK('chat'):s.activeNpc!=='adam'?{name:'contact',arg:'adam'}:{name:'chat.box'}},
    {key:'wait',hold:()=>false,done:s=>delivered(s)||heardLine(s),
      text:()=>['Teraz Czekaj. Nie poganiaj go: ludzie mówią więcej, gdy im się nie przerywa. Kliknij CZEKAJ na dole.','Now Wait. Do not rush him: people say more when you do not interrupt. Click WAIT at the bottom.'],
      act:()=>({type:'wait'}),target:()=>({name:'time-wait'})},
    {key:'read',hold:()=>true,done:s=>heardLine(s),
      text:()=>['Marek napisał coś o plikach. Otwórz rozmowę i przeczytaj to, zanim cokolwiek zrobisz.','Marek wrote something about the files. Open the chat and read it before you do anything.'],
      act:()=>({type:'read',npc:'adam',to:'adam'}),target:s=>!winOpen('chat')?DESK('chat'):s.activeNpc!=='adam'?{name:'contact',arg:'adam'}:{name:'chat.new'}},
    {key:'capture',hold:()=>true,done:s=>captured(s),
      text:()=>['Marek sam napisał, że ma pliki z firmy. Zrób zrzut całego okna: kliknij PrtSc, potem kliknij okno rozmowy. Nie przeciągaj.','Marek wrote it himself: he still has the firm\'s files. Capture the whole window: click PrtSc, then click the chat window. Do not drag.'],
      act:()=>({type:'capture',npc:'adam',to:'adam'}),target:()=>!winOpen('chat')?DESK('chat'):snipping()?WIN('chat'):{name:'tray.snap'}},
    {key:'card',hold:()=>true,done:s=>winOpen('archive'),
      text:()=>['Zrzut jest nasz. Otwórz Moje dokumenty i spójrz na jego kartę: kto, kiedy i po co.','The capture is ours. Open My Documents and look at its card: who, when and why.'],
      act:()=>OPEN_STEP('archive',{ring:WIN('archive')}),target:()=>DESK('archive')},
    {key:'evening',hold:()=>false,done:s=>(s.minute||0)>=20*60||s.day>0,
      text:()=>['Dobrze. Teraz Czekaj do wieczora. Ludzie sami się odezwą, a my zbierzemy to, co powiedzą.','Good. Now Wait until evening. People will write on their own, and we collect what they say.'],
      act:()=>({type:'wait'}),target:()=>({name:'time-wait'})}
  ];
const gstore=s=>{const h=store(s);return h&&h.guide&&typeof h.guide==='object'?h.guide:null};
const guideOn=s=>{const g=gstore(s);return !!(g&&g.on&&(s.tutorial||0)<6&&s.started!==false&&mode(s)!=='off')};
function curStep(s){const g=gstore(s);if(!g)return null;for(let i=Math.max(0,g.step|0);i<GUIDE.length;i++)if(!GUIDE[i].done(s))return GUIDE[i];return null}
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
  try{OS.highlight.clear();save()}catch(e){}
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
function guideHint(s){
  if(!s||!guideOn(s))return null;
  const st=curStep(s);if(!st)return null;
  const [pl,en]=st.text(s),a=st.act(s);
  return {id:'guide:'+st.key+(st.alt&&st.alt(s)?':alt':''),kind:'zegar',side:'devil',tone:'even',pl,en,act:a,guide:true,who:'adam'};
}
return {GUIDE,guideOn,guideHolds,guideTarget,guideSync,guideStart,guideEnd,guideHint};
})();
