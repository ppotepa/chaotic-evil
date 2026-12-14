/* PULSE (adapters/driver.js): the only real timer for game time (docs/architecture-review.md 2.1). Once a second it asks the page to bring its reasons
 * up to date, calls SESSION.beat and hands what the beat returned to the page code that shows it. It decides nothing about the game.
 * later(beats, fn) runs fn after that many pulses; page effects that used a real delay (the stamps one after another) use it.
 * step() is one pulse by hand: a browser test calls PULSE.step() instead of waiting (stop() first, resume() after). */
const PULSE=(()=>{
let timer=null,hooks=null,beats=0,waiting=[];
// Test-only pace (beats per real second): ?pace=N in the URL or localStorage 'pace'. Absent or 1 = the pace of play. The rules count beats, never seconds.
const pace=()=>{let n=1;try{const q=/[?&]pace=(\d+(?:\.\d+)?)/.exec(globalThis.location&&location.search||'');const v=q?q[1]:globalThis.localStorage&&localStorage.getItem('pace');if(v&&Number(v)>0)n=Math.min(200,Number(v))}catch(e){}return n};
const every=()=>Math.max(5,Math.round(SESSION.BEAT_MS/pace()));
const per=()=>Math.max(1,Math.round(pace()*every()/SESSION.BEAT_MS));
const tickN=()=>{for(let i=per();i>0;i--)step()};
function step(){
  beats++;
  let r=null;
  if(hooks){
    if(hooks.before)hooks.before();
    r=SESSION.beat(hooks.state());
    hooks.show(r);
  }
  const due=waiting.filter(w=>w.at<=beats);
  if(due.length){waiting=waiting.filter(w=>w.at>beats);for(const w of due)w.fn()}
  return r;
}
// hooks: {state: () => the live state, before: () => void (optional), show: result => void}
function start(h){stop();hooks=h;timer=setInterval(tickN,every())}
function stop(){if(timer!==null)clearInterval(timer);timer=null}
// resume(): the timer again after a stop (a browser test holds the driver, steps by hand, and lets go).
function resume(){if(hooks&&timer===null)timer=setInterval(tickN,every())}
function later(n,fn){if(n<=0)fn();else waiting.push({at:beats+n,fn})}
return {start,stop,resume,step,later,get beats(){return beats}};
})();
