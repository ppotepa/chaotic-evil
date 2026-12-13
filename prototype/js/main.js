'use strict';
// The live clock: one game minute every CLOCK.MIN_MS (3 s) while no overlay is open (clockMinute in tutorial-settings.js).
window.addEventListener('resize',resizeFrame);resizeFrame();refreshAll();launcher();setInterval(()=>{if(!$('#overlay').classList.contains('hidden'))return;clockMinute()},CLOCK.MIN_MS);setInterval(presenceLoop,1000);
