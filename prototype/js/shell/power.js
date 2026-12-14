'use strict';
globalThis.OS=globalThis.OS||{};
/* OS.power: the machine is switched off and on between days (docs/architecture-review.md 2.3).
 *
 *   OS.power.hold()          the night begins: state.ui.booting is true (SESSION reads it as the hold 'boot') until release()
 *   OS.power.shutdown(cb)    the shutdown screen, the picture collapses to a dot, then cb (the night runs there)
 *   OS.power.boot(cb)        the boot screen opens from a dot, then cb (the fresh desktop, the diary)
 *   OS.power.release()       the boot is over: the flag and the frame's classes are cleared
 *   OS.power.instant         true when the screens take no time (window.QUICK_BOOT, or no page): cb is called at once
 * The day's steps (SESSION.closeDay, night, morning) are not here: the caller runs them between the two screens.
 * A click on a screen skips its wait. Events (BUS, not logged): power.down when the shutdown is done, power.up when the boot is. */
BUS.declare(['power.down','power.up'],{log:false});
OS.power=(()=>{
const MS={shutdown:1500,boot:2500},CRT_OFF_MS=600,CRT_ON_MS=800;   // the CRT collapse and opening (css misc.css)

function screen(kind,done){
  const ms=OS.power.instant?0:MS[kind],o=ms&&document.querySelector('#overlay');
  if(!o){done();return}
  const frame=document.querySelector('.frame'),token=sessionToken;frame.classList.add('booting');
  const text=kind==='boot'?L('Uruchamianie systemu…','Starting up…'):L('Zamykanie systemu…','Shutting down…');
  o.classList.remove('hidden');
  o.innerHTML=`<div class="bootbox power-${kind}"><div class="boot-logo">CHAOTIC<em>EVIL</em></div><div class="boot-progress"><i></i></div><p>${esc(text)}</p></div>`;
  let fired=false,t=0;
  const go=()=>{
    if(fired)return;fired=true;clearTimeout(t);o.removeEventListener('click',go);
    if(token!==sessionToken){frame.classList.remove('crt-dark');o.classList.remove('crt-off','crt-on');return}
    if(kind==='shutdown'){frame.classList.add('crt-dark');o.classList.add('crt-off');setTimeout(()=>{o.classList.remove('crt-off');if(token===sessionToken)done()},CRT_OFF_MS)}   // the picture collapses to a dot, then the night runs
    else done();
  };
  if(kind==='boot'){frame.classList.add('crt-dark');o.classList.remove('crt-off');o.classList.add('crt-on');try{soundscape.cue('boot')}catch{}setTimeout(()=>{frame.classList.remove('crt-dark');o.classList.remove('crt-on')},CRT_ON_MS)}   // the desktop stays dark behind the screen while it opens
  t=setTimeout(go,ms);o.addEventListener('click',go);
}

const power={
  get instant(){return !globalThis.document||!!globalThis.QUICK_BOOT},
  set instant(v){globalThis.QUICK_BOOT=!!v},
  hold(){state.ui={booting:true}},
  release(){
    if(state.ui){state.ui.booting=false;state.ui.hold=0}
    const f=globalThis.document&&document.querySelector('.frame');
    if(f)f.classList.remove('booting','crt-off','crt-on');
  },
  shutdown(cb){screen('shutdown',()=>{BUS.emit(state,'power.down',{},'shell');if(cb)cb()})},
  boot(cb){screen('boot',()=>{BUS.emit(state,'power.up',{},'shell');if(cb)cb()})}
};
return power;
})();
