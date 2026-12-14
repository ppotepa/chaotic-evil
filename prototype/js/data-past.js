'use strict';
// The past before Friday 1 Sep 2006 (director-review 6.2 and 6.3): a few chat lines per person from the weeks before, and two old letters.
// The lines restate how each person knows Artur (`knowsIt` in data-people.js) in the person's own style and add no new lore.
// They live apart from state.chats (state.past[id]) so they never lock the input, never count as unanswered
// (world.js ignoredStep reads state.chats only) and never reach the model's prompt. The chat window shows them under "wcześniej".
// A line is [who, day, 'HH:MM', pl, en]; day is negative (days before 1 Sep).
const PAST_LINES={
 adam:[
  ['npc',-9,'20:12','czesc, to ty jestes ten z komunikatora? ja Marek','hi, are you the one from the messenger? i am Marek'],
  ['it',-9,'20:14','Tak, to ja. Miło poznać.','Yes, that is me. Nice to meet you.'],
  ['npc',-4,'21:03','od paru dni sobie piszemy, fajnie ze ktos odpisuje :)','we have been writing for a few days now, nice that someone answers :)']],
 marta:[
  ['npc',-28,'18:40','Cześć! Marek mówił, że ktoś pisze z nim na komunikatorze. To ty? Jestem Marta, organizuję klub Piksel.','Hi! Marek said someone writes to him on the messenger. Is that you? I am Marta, I organise the Pixel club.'],
  ['it',-28,'18:46','Tak, to ja. Miło mi.','Yes, that is me. Pleased to meet you.'],
  ['npc',-21,'19:10','Znamy się przez Marka, więc zapraszam też na spotkania klubu.','We know each other through Marek, so I invite you to the club meetings too.']],
 robert:[
  ['npc',-40,'21:15','to ty z forum piksel? pamietam nick, od zeszlego lata','you are the one from the pixel forum? i remember the nick, since last summer'],
  ['npc',-12,'20:30','jakby cos z kompem to pisz, znamy sie z forum','if something is up with your computer, write, we know each other from the forum']],
 ania:[
  ['npc',-24,'19:20','hej! to ty z klubu piksel? robilam zdjecia, pewnie jestes na jakims :)','hey! are you the one from the pixel club? i was taking pictures, you are probably in one :)'],
  ['it',-24,'19:25','Możliwe :) Cześć, Ania.','Possible :) Hi, Ania.'],
  ['npc',-18,'20:05','fajnie ze sie poznalismy w klubie, juz kilka tygodni','nice that we met at the club, it has been a few weeks']],
 piotr:[
  ['npc',-20,'20:45','o, to ty z klubu. ten kabel co pozyczylem, nie spiesz sie z oddaniem :P','oh, you are the one from the club. that cable i lent you, no rush giving it back :P'],
  ['npc',-10,'21:30','jakby cos potrzeba z garazu to pytaj, znamy sie z klubu','if you need anything from the garage just ask, we know each other from the club']],
 kasia:[
  ['npc',-50,'19:00','Dzień dobry, jesteś z klubu, prawda? Kasia, prowadzę rachunki.','Hello, you are from the club, right? Kasia, I keep the accounts.'],
  ['it',-50,'19:06','Tak, Artur. Dzień dobry.','Yes, Artur. Hello.'],
  ['npc',-30,'20:10','Znamy się z klubu od wiosny. Gdybyś miał pytania o składki, pisz śmiało.','We know each other from the club since spring. If you have questions about dues, just write.']],
 tomek:[
  ['npc',-14,'22:25','hej, tomek. znamy sie tylko z komunikatora, od niedawna','hey, Tomek. we only know each other from the messenger, recently'],
  ['npc',-6,'22:40','zmiana jak zmiana, nic sie nie dzieje. pisz jak cos','shift is a shift, nothing going on. write if something comes up']],
 ewa:[
  ['npc',-60,'21:20','Cześć, tu Ewa z domu kultury. Korzystasz z sali od jesieni, prawda?','Hi, Ewa from the community hall here. You have been using the hall since autumn, right?'],
  ['it',-60,'21:30','Tak, od jesieni.','Yes, since autumn.'],
  ['npc',-35,'21:45','Sala jest dla wszystkich, ale według grafiku. Proszę pamiętać o kluczu.','The hall is for everyone, but by the schedule. Please remember the key.']],
 jacek:[
  ['npc',-45,'22:10','zdaje sie ze znamy sie z forum od polutora roku. jacek, moderator','i think we know each other from the forum for a year and a half. Jacek, moderator'],
  ['npc',-20,'22:30','pisz jak cos, na forum czy tu','write if something comes up, on the forum or here']]
};
// Two old letters, already read: what mail looks like before the week begins.
const PAST_MAIL=[
 {id:'past_club_welcome',from:'club',day:-30,at:'10:00',read:true,
  subjectPL:'Witamy w klubie Piksel',subjectUS:'Welcome to the Pixel club',
  pl:'Witamy w klubie Piksel! Spotkania odbywają się w piątki o 18:00 w sali 2 domu kultury. Składki prowadzi Kasia. Do zobaczenia!',
  us:'Welcome to the Pixel club! Meetings are on Fridays at 6 pm in room 2 of the community hall. Kasia keeps the dues. See you there!'},
 {id:'past_hall_rules',from:'hall',day:-21,at:'09:30',read:true,
  subjectPL:'Regulamin sali',subjectUS:'Hall rules',
  pl:'Regulamin sali: klucz odbieramy w sekretariacie i zwracamy tego samego dnia. Po spotkaniu prosimy o uporządkowanie sali. Sala jest dostępna według grafiku.',
  us:'Hall rules: the key is collected at the office and returned the same day. Please tidy the room after the meeting. The hall is available by the schedule.'}
];
const _pastMin=at=>{const m=/^(\d\d):(\d\d)$/.exec(at);return m?+m[1]*60+ +m[2]:0};
// Fills state.past and the inbox of a new game. Safe to call twice (it adds nothing the second time).
function seedPast(state){
  if(!state)return state;
  if(!state.past){
    state.past={};
    for(const [id,lines] of Object.entries(PAST_LINES)){state.past[id]=[];for(const [who,day,at,pl,us] of lines)TALK.add(state,{chat:id,who,at,day,min:_pastMin(at),pair:[pl,us],past:true,source:'past'})}
  }
  state.mail=Array.isArray(state.mail)?state.mail:[];
  for(const p of PAST_MAIL){
    if(state.mail.some(m=>m.id===p.id))continue;
    let from=p.from;try{if(typeof name==='function')from=name(p.from)||p.from}catch(e){}
    state.mail.push({id:p.id,fromId:p.from,from,subjectPL:p.subjectPL,subjectUS:p.subjectUS,pl:p.pl,us:p.us,date:p.at,day:p.day,min:_pastMin(p.at),read:p.read,folder:'inbox',past:true});
  }
  // newest first, as addMail keeps it
  state.mail.sort((a,b)=>((b.day??0)*1440+(b.min??0))-((a.day??0)*1440+(a.min??0)));
  return state;
}
if (typeof module !== 'undefined') module.exports = { PAST_LINES, PAST_MAIL, seedPast };
