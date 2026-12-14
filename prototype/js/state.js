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
// civil(day): the calendar date of a game day (day 0 = Fri 1 Sep 2006) by plain arithmetic, so no part of the game needs a clock or a Date.
// Returns {y, m (1-12), d, wd (0 = Sunday ... 6 = Saturday), iso}.
const civil=day=>{
  const n=Math.floor(BASE/DAY)+day,z=n+719468,era=Math.floor(z/146097),doe=z-era*146097;
  const yoe=Math.floor((doe-Math.floor(doe/1460)+Math.floor(doe/36524)-Math.floor(doe/146096))/365);
  const doy=doe-(365*yoe+Math.floor(yoe/4)-Math.floor(yoe/100)),mp=Math.floor((5*doy+2)/153);
  const d=doy-Math.floor((153*mp+2)/5)+1,m=mp<10?mp+3:mp-9,y=yoe+era*400+(m<=2?1:0);
  const p2=v=>String(v).padStart(2,'0');
  return {y,m,d,wd:((n+4)%7+7)%7,iso:y+'-'+p2(m)+'-'+p2(d)};
};
const year=()=>2006,dateAt=d=>{const t=civil(d??state.day);return pl()?t.d+'.'+String(t.m).padStart(2,'0')+'.'+t.y:t.d+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][t.m-1]+' '+t.y},date=()=>dateAt(state.day);
const era=()=>({id:'classic',year:2006,chat:B('Gadu-Gadu','AIM'),mail:B('Poczta','Mail'),web:B('Internet','Internet'),market:B('Allegro','eBay'),portal:B('Onet','Yahoo!'),phone:'keypad',features:['forum','market','institutions']});
const profile=k=>tr(era()[k]);const msgtext=m=>m.text??L(m.pl,m.us);
const contactStatus=id=>({online:L('Dostępny','Available'),away:L('Zaraz wracam','Away'),offline:L('Niedostępny','Offline')}[state.contacts[id].status]);
// The story episode open today, only when one was injected (the 14-episode calendar no longer drives the days, D10).
const episode=()=>STORY.filter(e=>e.day<=state.day&&state.events.some(x=>x.type==='episode'&&x.key===e.key)).at(-1);
