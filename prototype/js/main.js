'use strict';
window.addEventListener('resize',resizeFrame);resizeFrame();refreshAll();launcher();setInterval(()=>{if(!$('#overlay').classList.contains('hidden'))return;if(state.minute<1439)state.minute++;refreshTop();PRESENCE.tick(state);save()},30000);setInterval(presenceLoop,1000);
