'use strict';
/* SETTINGS: every choice the player (or a test) can make, in one table; one way to read, write and watch them.
 * Loaded before state.js, so a new game takes its defaults from here. Headless: no page (the files that draw the settings window and apply
 * a change to the page are shell/ and apps/: settings-screen.js, shell/mixer.js).
 *
 * A row: {key, def, kind, store, at, values?, redraw?, ui?}
 *   kind    'enum' (one of values) | 'bool' | 'text' | 'levels' (a map of channel -> 0..100) | 'raw' (kept as it is)
 *   store   where it lives: 'state' (a field, or a dotted path, of the saved game: at) | 'local' (a key of the browser's storage, outside the
 *           save: at)
 *   redraw  a change repaints the whole desktop (language); the shell does that on onChange, the row only says so
 *   ui      how the settings window draws it: {section:'play'|'language'|'sound', id, label:[pl,en], text:[pl,en] (a check box's words),
 *           options:[[value,[pl,en]]] (a list's words; no pair = the value itself)}
 * The stored names are the player's saves and must not change: region, sound, volumes, fx, intro, replySpeed, textSize, egoFx, playerName,
 * hints.mode, settings.autopilot (state); 'ce.llm.source', 'pace' (local).
 *
 *   SETTINGS.get(key, st=state)         the value, normalised (an unknown value reads as the default; 'raw' rows as stored)
 *   SETTINGS.set(key, value, st=state)  writes the normalised value, saves the game when it is the live state and the row is saved with it,
 *                                       tells the watchers; returns the value now stored
 *   SETTINGS.onChange(fn)               fn(key, value, st) after every set; returns fn
 *   SETTINGS.level(channel, st) / setLevel(channel, value, st)   one channel of the sound levels
 *   SETTINGS.keep(keys, st) / SETTINGS.restore(keys, snapshot, st, onlySet)   a new game carries the chosen rows over (SETTINGS.CARRIED; raw values)
 *   SETTINGS.default(key) / rows() / row(key) / redraws(key)         the table itself */
const SETTINGS=(()=>{
const SIZES=[100,115,130];
const TABLE=[
  {key:'region',def:'PL',kind:'raw',store:'state',at:'region',redraw:true,values:['PL','US'],ui:{section:'language',options:[['PL',['PL','PL']],['US',['EN','EN']]]}},
  {key:'replySpeed',def:'real',kind:'enum',store:'state',at:'replySpeed',values:['real','fast'],
    ui:{section:'play',id:'replySpeed',label:['Szybkość odpowiedzi','Reply speed'],options:[['real',['Realistyczne','Realistic']],['fast',['Szybkie ×20','Fast ×20']]]}},
  {key:'textSize',def:100,kind:'enum',store:'state',at:'textSize',values:SIZES,number:true,
    ui:{section:'play',id:'textSize',label:['Rozmiar tekstu','Text size']}},
  {key:'egoFx',def:'full',kind:'enum',store:'state',at:'egoFx',values:['full','reduced','off'],
    ui:{section:'play',id:'egoFx',label:['Nakładki EGO','EGO overlays'],options:[['full',['Pełne','Full']],['reduced',['Ograniczone','Reduced']],['off',['Wyłączone','Off']]]}},
  {key:'hintsMode',def:'on',kind:'enum',store:'state',at:'hints.mode',values:['on','rare','off'],
    ui:{section:'play',id:'hintsMode',label:['Podpowiedzi','Hints'],options:[['on',['Włączone','On']],['rare',['Rzadko','Rare']],['off',['Wyłączone','Off']]]}},
  {key:'autopilot',def:false,kind:'bool',store:'state',at:'settings.autopilot',
    ui:{section:'play',id:'autopilotSetting',label:['Autopilot EGO','EGO autopilot'],text:['EGO sam wykonuje swoje podpowiedzi po 2 sekundach','EGO carries out its own hints after 2 seconds']}},
  {key:'intro',def:false,kind:'bool',store:'state',at:'intro',
    ui:{section:'play',id:'introSetting',label:['Początek gry','Start of a game'],text:['Intro i logowanie przy nowej grze','Intro and login on new game']}},
  {key:'fx',def:true,kind:'bool',store:'state',at:'fx',
    ui:{section:'play',id:'fxSetting',label:['Animacje','Animations'],text:['Animacje arcade','Arcade animations']}},
  {key:'sound',def:true,kind:'bool',store:'state',at:'sound',ui:{section:'sound',id:'soundSetting'}},
  {key:'volumes',def:{music:42,desktop:68,voice:78},kind:'levels',store:'state',at:'volumes',ui:{section:'sound'}},
  {key:'playerName',def:'Artur',kind:'text',store:'state',at:'playerName',max:24},
  {key:'llmSource',def:null,kind:'raw',store:'local',at:'ce.llm.source'},
  {key:'pace',def:null,kind:'raw',store:'local',at:'pace'}
];
const BY=Object.fromEntries(TABLE.map(r=>[r.key,r]));
const watchers=[];
const row=key=>{const r=BY[key];if(!r)throw new Error('SETTINGS: unknown setting '+key);return r};
const copy=v=>v&&typeof v==='object'?{...v}:v;
function read(st,path){let o=st;for(const p of path.split('.')){if(o==null)return undefined;o=o[p]}return o}
function write(st,path,v){const ps=path.split('.'),last=ps.pop();let o=st;for(const p of ps)o=o[p]??={};o[last]=v}
function levels(raw,def){return Object.fromEntries(Object.entries(def).map(([k,fallback])=>{const v=raw?.[k];return [k,Number.isFinite(v)?Math.min(100,Math.max(0,Math.round(v))):fallback]}))}
function norm(r,raw){
  switch(r.kind){
    case 'enum':return r.values.includes(raw)?raw:r.def;
    case 'bool':return !!raw;
    case 'text':return raw||r.def;
    case 'levels':return raw&&typeof raw==='object'?raw:copy(r.def);
    default:return raw===undefined?r.def:raw;
  }
}
function get(key,st=state){
  const r=row(key);
  if(r.store==='local'){try{const v=STORAGE.get(r.at);return v===null||v===undefined?r.def:v}catch{return r.def}}
  const raw=st?read(st,r.at):undefined;
  // the region is read as stored: a state with no region reads as the second language, as it always did
  return r.key==='region'?raw:norm(r,raw);
}
function set(key,value,st=state){
  const r=row(key);
  let v=value;
  if(r.kind==='enum'){const n=r.number?Number(value):value;v=r.values.includes(n)?n:r.def}
  else if(r.kind==='bool')v=!!value;
  else if(r.kind==='levels')v=levels(value,r.def);
  if(r.store==='local'){try{STORAGE.set(r.at,v)}catch{}}
  else write(st,r.at,v);
  if(r.store==='state'&&st===state)save();
  for(const fn of watchers.slice())fn(key,v,st);
  return v;
}
// One channel of the sound levels (a slider moves one; the others stay).
const level=(channel,st=state)=>get('volumes',st)[channel];
function setLevel(channel,value,st=state){
  const v=get('volumes',st);v[channel]=value;
  if(st===state)save();
  for(const fn of watchers.slice())fn('volumes',v,st);
  return value;
}
// A saved game's levels and sound switch are cleaned once, when it is loaded.
function clean(st){
  if(typeof st.sound!=='boolean')st.sound=BY.sound.def;
  st.volumes=levels(st.volumes,BY.volumes.def);
}
const keep=(keys,st=state)=>Object.fromEntries(keys.map(k=>{const raw=read(st,row(k).at);return [k,k==='volumes'?{...raw}:raw]}));
// onlySet: a row the snapshot never had stays as it is (a morning's save keeps the choices it was made with)
function restore(keys,snapshot,st=state,onlySet=false){for(const k of keys)if(!onlySet||snapshot[k]!==undefined)write(st,row(k).at,snapshot[k])}
// What a new game and a returned morning carry over from the game before.
const CARRIED=['region','fx','sound','volumes','intro','replySpeed','textSize','egoFx','playerName'];
function onChange(fn){watchers.push(fn);return fn}
return {get,set,level,setLevel,clean,keep,restore,CARRIED,onChange,default:key=>copy(row(key).def),row,rows:()=>TABLE.slice(),redraws:key=>!!row(key).redraw,SIZES};
})();
