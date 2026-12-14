'use strict';
// The live game: the driver (adapters/driver.js) beats once a second; SESSION decides what a beat does and showBeat (tutorial-settings.js) shows it.
if(state.ui){state.ui.booting=false;state.ui.hold=0}   // a save taken during a shutdown
BUS.strict=false;   // an unknown event kind warns in the page instead of throwing
window.addEventListener('resize',resizeFrame);resizeFrame();OS.refresh('all');save();launcher();PULSE.start({state:()=>state,before:()=>OS.dialog.sync(),show:showBeat});HINTS.start(()=>state);
