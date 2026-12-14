'use strict';
// The day itself lives in kernel/session.js (SESSION: beats, Czekaj, closeDay -> night -> morning). What stays here are the two skips that
// tests and the dev panel call by name, followed by a redraw.
function advanceTo(target){SESSION.advanceTo(state,target);refreshAll()}
async function advanceToAsync(target){await SESSION.advanceToAsync(state,target);refreshAll()}
function soundPrefs(){return {sound:state.sound,volumes:{...state.volumes}}}
