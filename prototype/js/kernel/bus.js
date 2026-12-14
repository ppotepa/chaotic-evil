/* BUS: the one place where the parts of the game announce what happened (docs/architecture-review.md 2.1).
 * emit(state, kind, data, source) builds one envelope {seq, at:{day,minute}, kind, source, data}, appends it to state.log when the kind is a
 * logged kind and hands it to the subscribers, synchronously and in subscription order. An emit made inside a handler is queued and
 * dispatched when the current event's handlers are done, so the order of dispatch is the order of emission. A handler that throws is
 * reported and the others still run. Headless: no page, no real time. */
const BUS=(()=>{
// The fixed catalogue. Kinds in NOT_LOGGED are dispatched only: ticks would fill a save, and facts already live in state.world.log.
const KINDS=['line.added','line.seen','player.sent','reply.queued','reply.typing','reply.delivered','mail.sent','mail.received',
  'status.changed','capture.taken','world.fact','strike.taken','hint.offered','hint.taken','hint.dismissed','notice.raised',
  'scheduled.due','hour.struck','day.closing','night.ran','morning.reached','finale.reached','session.reset','minute.ticked'];
const NOT_LOGGED=['minute.ticked','world.fact'];
const LOG_MAX=900;       // entries kept in state.log: with the cut below a whole week adds well under 150 KB to a save
const LOG_CUT=100;       // when the log is full the oldest entries go in one piece of this size
const TEXT_MAX=40;       // text kept in a logged entry; the full text lives in the chat, the mail or the world log
let strict=true;         // an unknown kind throws; the page sets it false (it warns and carries on)
let subs=[];             // {kind, fn} in subscription order
let line=[];             // envelopes waiting for their turn
let busy=false;
const known=new Set(KINDS);
// A layer adds its own kinds at load time (the shell's window and dialog events); {log:false} keeps a kind out of the saved log.
const declare=(kinds,opt={})=>{for(const k of [].concat(kinds)){if(!known.has(k)){known.add(k);KINDS.push(k)}if(opt.log===false&&!NOT_LOGGED.includes(k))NOT_LOGGED.push(k)}};
const trim=v=>{
  if(typeof v==='string')return v.length>TEXT_MAX?v.slice(0,TEXT_MAX):v;
  if(Array.isArray(v))return v.slice(0,6).map(trim);
  if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v).slice(0,10))o[k]=trim(v[k]);return o}
  return v;
};
function on(kind,fn){if(kind!=='*'&&!known.has(kind))problem('on: unknown event kind '+kind);subs.push({kind,fn});return fn}
function off(kind,fn){subs=subs.filter(s=>!(s.kind===kind&&(fn===undefined||s.fn===fn)))}
function problem(msg){if(strict)throw new Error(msg);globalThis.console?.warn?.(msg)}
function emit(state,kind,data={},source=''){
  if(!known.has(kind))problem('emit: unknown event kind '+kind);
  const st=state||{};
  st.logSeq=(st.logSeq||0)+1;
  const env={seq:st.logSeq,at:{day:st.day??0,minute:st.minute??0},kind,source,data};
  if(!NOT_LOGGED.includes(kind)){
    const log=st.log??=[];
    log.push({...env,data:trim(data)});
    if(log.length>LOG_MAX)log.splice(0,log.length-LOG_MAX+LOG_CUT);
  }
  line.push({env,state:st});
  if(busy)return env;
  busy=true;
  const errors=[];
  try{
    while(line.length){
      const {env:e,state:s}=line.shift();
      for(const sub of subs.slice()){
        if(sub.kind!=='*'&&sub.kind!==e.kind)continue;
        try{sub.fn(e,s)}
        catch(err){errors.push(err);globalThis.console?.error?.('BUS handler for '+e.kind+' failed: '+(err&&err.message||err))}
      }
    }
  }finally{busy=false}
  env.errors=errors;
  return env;
}
// log(state, {kind, since}): the logged envelopes, oldest first; `since` is a seq, only later ones are returned.
function log(state,q={}){
  return (state&&state.log||[]).filter(e=>(q.kind===undefined||e.kind===q.kind)&&(q.since===undefined||e.seq>q.since));
}
function reset(){subs=[];line=[];busy=false}
return {KINDS,LOG_MAX,emit,on,off,log,reset,declare,get kinds(){return KINDS.slice()},get strict(){return strict},set strict(v){strict=!!v}};
})();
