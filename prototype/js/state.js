'use strict';
const STORE='ce-desktop-v04-campaign', BASE=Date.UTC(2006,8,1), DAY=86400000, MAX_DAY=90;
const DEFAULT_VOLUMES={music:42,desktop:68,voice:78};
const initial=()=>({version:5,started:false,tutorial:0,intro:false,egoFinalSeen:false,region:'PL',day:0,minute:19*60+42,activeNpc:'adam',contacts:JSON.parse(JSON.stringify(PEOPLE)),chats:Object.fromEntries(Object.keys(PEOPLE).map(id=>[id,[]])),mail:[],archives:[],calls:[],events:[],unread:{},choices:{},seen:{},standing:{},lastAmbient:-1,sound:true,volumes:{...DEFAULT_VOLUMES},fx:true,ending:null,ladder:{threads:{},day:-1},street:[]});
let marekChat=null;
// HOSTED_MAREK

// A hosted tab resumes its own run. A fresh tab can still continue the last v4 save.
let tabSave=null;
if(marekChat)try{tabSave=sessionStorage.getItem(STORE)}catch{}
let state;
try{
  const raw=tabSave??localStorage.getItem(STORE);
  state=raw?JSON.parse(raw):null;
  if(!state){
    const old=JSON.parse(localStorage.getItem('ce-desktop-v03-campaign')||'null');
    state=old?.version===3?{...initial(),...old,version:4,started:true,tutorial:6}:initial();
  }
  if(state.version!==4&&state.version!==5)state=initial();
}catch{state=initial()}
tabSave=null;
state.ladder??={threads:{},day:-1};state.ladder.threads??={};state.street??=[];
if(typeof state.sound!=='boolean')state.sound=true;
state.volumes=Object.fromEntries(Object.entries(DEFAULT_VOLUMES).map(([key,fallback])=>{
  const value=state.volumes?.[key];
  return [key,Number.isFinite(value)?Math.min(100,Math.max(0,Math.round(value))):fallback];
}));
let storageOK=true;
function save(){
  const raw=JSON.stringify(state);
  if(marekChat){
    try{sessionStorage.setItem(STORE,raw)}
    catch{try{sessionStorage.removeItem(STORE)}catch{}}
  }
  try{localStorage.setItem(STORE,raw);storageOK=true}catch{storageOK=false}
}
const pl=()=>state.region==='PL', L=(a,b)=>pl()?a:b, tr=p=>p?.[pl()?0:1]??'', name=id=>state.contacts[id]?L(state.contacts[id].name,state.contacts[id].en):tr(ORGS[id])||id;
const clock=()=>`${String(Math.floor(state.minute/60)%24).padStart(2,'0')}:${String(state.minute%60).padStart(2,'0')}`;
const worldDay=()=>new Date(BASE+DAY*state.day),year=()=>2006,dateAt=d=>new Date(BASE+DAY*(d??state.day)).toLocaleDateString(pl()?'pl-PL':'en-US',{timeZone:'UTC'}),date=()=>dateAt(state.day);
const era=()=>({id:'classic',year:2006,chat:B('Gadu-Gadu','AIM'),mail:B('Poczta','Mail'),web:B('Internet','Internet'),market:B('Allegro','eBay'),portal:B('Onet','Yahoo!'),phone:'keypad',features:['forum','market','institutions']});
const profile=k=>tr(era()[k]);const msgtext=m=>m.text??L(m.pl,m.us);
const contactStatus=id=>({online:L('Dostępny','Available'),away:L('Zaraz wracam','Away'),offline:L('Niedostępny','Offline')}[state.contacts[id].status]);
const episode=()=>STORY.filter(e=>e.day<=state.day).at(-1);
