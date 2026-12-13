'use strict';
// One day = the clock (clock.js): ticks deliver the week's events inside the window 15:00-01:00, and sleep closes the day:
// the night offstage, the engine (PIPE.applyDay: world tick, the offline director's hops and traces), then dayClose below.
function dayClose(){
  advanceOvermind();
}
// Sleeps day after day until `target` (at most the last day). A target past the last day also sleeps through the finale.
function advanceTo(target){
  const last=Math.min(MAX_DAY,target);
  while(!state.over&&state.day<last)CLOCK.sleep(state);
  if(target>MAX_DAY&&!state.over)CLOCK.sleep(state);
  refreshAll();
}
// The same, awaiting LLMHOOK.director each day (a model client or the mock model of the tests). Resolves when the target day is reached.
async function advanceToAsync(target){
  const work=st=>PIPE.dayAsync(st);
  const last=Math.min(MAX_DAY,target);
  while(!state.over&&state.day<last)await CLOCK.sleepAsync(state,work);
  if(target>MAX_DAY&&!state.over)await CLOCK.sleepAsync(state,work);
  refreshAll();
}
function soundPrefs(){return {sound:state.sound,volumes:{...state.volumes}}}
