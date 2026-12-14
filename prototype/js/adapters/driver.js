/* PULSE (adapters/driver.js): the only real timer for game time (docs/architecture-review.md 2.1). Once a second it asks the page to bring its reasons
 * up to date, calls SESSION.beat and hands what the beat returned to the page code that shows it. It decides nothing about the game.
 * later(beats, fn) runs fn after that many pulses; page effects that used a real delay (the stamps one after another) use it.
 * step() is one pulse by hand: a browser test calls PULSE.step() instead of waiting. */
const PULSE=(()=>{
let timer=null,hooks=null,beats=0,waiting=[];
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
function start(h){stop();hooks=h;timer=setInterval(step,SESSION.BEAT_MS)}
function stop(){if(timer!==null)clearInterval(timer);timer=null}
function later(n,fn){if(n<=0)fn();else waiting.push({at:beats+n,fn})}
return {start,stop,step,later,get beats(){return beats}};
})();
