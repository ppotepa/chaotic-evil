'use strict';
window.addEventListener('resize',resizeFrame);resizeFrame();refreshAll();launcher();setInterval(()=>{if(!$('#overlay').classList.contains('hidden'))return;if(state.minute<1439)state.minute++;refreshTop();save()},30000);
