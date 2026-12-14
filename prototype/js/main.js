'use strict';
// The live clock: one game minute every CLOCK.MIN_MS (3 s) while no overlay is open (clockMinute in tutorial-settings.js).
if(state.ui){state.ui.booting=false;state.ui.hold=0}   // a save taken during a shutdown
BUS.strict=false;   // an unknown event kind warns in the page instead of throwing
window.addEventListener('resize',resizeFrame);resizeFrame();refreshAll();launcher();setInterval(()=>{if(!$('#overlay').classList.contains('hidden')||clockHeld())return;clockMinute()},CLOCK.MIN_MS);setInterval(presenceLoop,1000);
