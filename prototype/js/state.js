'use strict';
const STORE='ce-desktop-v04-campaign', BASE=Date.UTC(2006,8,1), DAY=86400000, MAX_DAY=7;   // Chapter 1: day 0 = Fri 1 Sep 2006 to day 7 = Fri 8 Sep, the club meeting at 18:00 (clock.js)
const DEFAULT_VOLUMES={music:42,desktop:68,voice:78};
const initial=()=>({version:5,started:false,tutorial:0,intro:false,region:'PL',day:0,minute:15*60,/* every day opens at 15:00; the window runs to 01:00 (minute 1500) */activeNpc:'adam',contacts:JSON.parse(JSON.stringify(PEOPLE)),chats:Object.fromEntries(Object.keys(PEOPLE).map(id=>[id,[]])),mail:[],archives:[],calls:[],events:[],unread:{},choices:{},seen:{},standing:{},sound:true,volumes:{...DEFAULT_VOLUMES},fx:true,ending:null,over:false,ladder:{threads:{},day:-1},street:[],queue:[],weekLoaded:[],log:[],logSeq:0,talk:{n:0}});
let state;
try{
  const raw=localStorage.getItem(STORE);
  state=raw?JSON.parse(raw):null;
  if(!state){
    const old=JSON.parse(localStorage.getItem('ce-desktop-v03-campaign')||'null');
    state=old?.version===3?{...initial(),...old,version:4,started:true,tutorial:6}:initial();
  }
  if(state.version!==4&&state.version!==5)state=initial();
}catch{state=initial()}
state.street??=[];
if(typeof state.sound!=='boolean')state.sound=true;
state.volumes=Object.fromEntries(Object.entries(DEFAULT_VOLUMES).map(([key,fallback])=>{
  const value=state.volumes?.[key];
  return [key,Number.isFinite(value)?Math.min(100,Math.max(0,Math.round(value))):fallback];
}));
let storageOK=true;
function save(){
  const raw=JSON.stringify(state);
  try{localStorage.setItem(STORE,raw);storageOK=true}catch{storageOK=false}
}
const pl=()=>state.region==='PL', L=(a,b)=>pl()?a:b, tr=p=>p?.[pl()?0:1]??'', name=id=>state.contacts[id]?L(state.contacts[id].name,state.contacts[id].en):tr(ORGS[id])||id;
const clock=()=>`${String(Math.floor(state.minute/60)%24).padStart(2,'0')}:${String(state.minute%60).padStart(2,'0')}`;
const worldDay=()=>new Date(BASE+DAY*state.day),year=()=>2006,dateAt=d=>{const t=new Date(BASE+DAY*(d??state.day));return pl()?t.toLocaleDateString('pl-PL',{timeZone:'UTC'}):t.getUTCDate()+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][t.getUTCMonth()]+' '+t.getUTCFullYear()},date=()=>dateAt(state.day);
const era=()=>({id:'classic',year:2006,chat:B('Gadu-Gadu','AIM'),mail:B('Poczta','Mail'),web:B('Internet','Internet'),market:B('Allegro','eBay'),portal:B('Onet','Yahoo!'),phone:'keypad',features:['forum','market','institutions']});
const profile=k=>tr(era()[k]);const msgtext=m=>m.text??L(m.pl,m.us);
const contactStatus=id=>({online:L('Dostępny','Available'),away:L('Zaraz wracam','Away'),offline:L('Niedostępny','Offline')}[state.contacts[id].status]);
// The story episode open today, only when one was injected (the 14-episode calendar no longer drives the days, D10).
const episode=()=>STORY.filter(e=>e.day<=state.day&&state.events.some(x=>x.type==='episode'&&x.key===e.key)).at(-1);
