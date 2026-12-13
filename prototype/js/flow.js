'use strict';
// One day = open (the clock, who is online), the engine (PIPE.applyDay: world tick, the offline director's hops and traces), then the
// authored day (episode, Overmind relays, ambient mail). state.engine==='ladder' runs the legacy ladder instead of the world model.
function dayOpen(){
  state.day++;state.minute=18*60+15;
  for(const [i,id] of Object.keys(state.contacts).entries()){
    state.contacts[id].status=(state.day+i)%7===0?'offline':(state.day+i)%4===0?'away':'online';
  }
}
function dayClose(){
  const e=STORY.find(x=>x.day===state.day);
  if(e)injectEpisode(e);
  else if(state.day%3===0){
    const idx=Math.floor(state.day/3)%AMBIENT.length,[id,pair]=AMBIENT[idx];
    state.contacts[id].status='online';addMessage(id,pair);state.lastAmbient=state.day;
  }
  advanceOvermind();
  if(state.engine==='ladder')advanceLadder();
  if(!e&&state.day%5===2)townAmbient();
}
function advanceTo(target){
  target=Math.max(state.day,Math.min(MAX_DAY,target));
  while(state.day<target){
    dayOpen();
    if(state.engine!=='ladder')PIPE.applyDay(state);
    dayClose();
  }
  refreshAll();
}
// The same, awaiting LLMHOOK.director each day (a model client or the mock model of the tests). Resolves when the target day is reached.
async function advanceToAsync(target){
  target=Math.max(state.day,Math.min(MAX_DAY,target));
  while(state.day<target){
    dayOpen();
    if(state.engine!=='ladder')await PIPE.dayAsync(state);
    dayClose();
  }
  refreshAll();
}
function nextDay(){advanceTo(state.day+1)}
function nextStory(){advanceTo(STORY.find(e=>e.day>state.day)?.day??MAX_DAY)}
function inGameDay(){advancePlay(state.day+1)}
function soundPrefs(){return {sound:state.sound,volumes:{...state.volumes}}}
function callPhone(){if(!phoneNumber)return;soundscape.cue('phone');let id=({'201':'club','202':'hall','203':'firm','997':'police','112':'police','911':'police'})[phoneNumber];let p=id==='club'?B('Klub Piksel: sprawdź wiadomości o najbliższym spotkaniu.','Pixel Club: check your messages for the next meetup.'):id==='hall'?(state.day>=77?B('Sekretariat: rozliczenie sali zakończone.','Office: hall accounts are complete.'):B('Sekretariat: rezerwacje potwierdzamy pocztą.','Office: bookings are confirmed by mail.')):id==='firm'?(state.day>=49?B('Kadry: weryfikacja dokumentów zakończona.','HR: document review completed.'):B('Kadry: dokumenty są w trakcie weryfikacji.','HR: documents are under review.')):id==='police'?B('Fikcyjny dyspozytor: w tej symulacji nie nawiązujemy rzeczywistych połączeń.','Fictional dispatcher: this simulation does not make real calls.'):B('Brak odpowiedzi.','No answer.');phoneText=tr(p);state.calls.push({day:state.day,at:clock(),number:phoneNumber,service:id||null});save();renderApp('phone')}
