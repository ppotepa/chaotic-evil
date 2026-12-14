'use strict';
/* The sound panel of the settings window and the sound switch of the tray (the sound itself is audio.js; the levels are SETTINGS 'sound' and 'volumes').
 *   MIXER.row(channel, title)   the markup of one slider row (level, preview button)
 *   MIXER.update()              the open panel follows the levels and the switch
 *   MIXER.setSound(on)          the tray button and the check box: SETTINGS.set('sound'), whose watcher below does the rest
 * A change of 'sound' or 'volumes' (from the panel, the tray or a test) mixes the audio again and redraws the panel and the tray. */
const MIXER=(()=>{
function update(){
  const on=SETTINGS.get('sound');
  for(const slider of document.querySelectorAll('[data-volume]')){
    const channel=slider.dataset.volume,value=SETTINGS.level(channel);
    slider.value=value;
    slider.setAttribute('aria-valuetext',value+'%');
    slider.disabled=!on;
    const row=slider.closest('.mix-row');
    row.querySelector('output').value=value+'%';
    row.querySelector('button').disabled=!on||!value;
  }
}
function row(channel,title){
  const id=channel+'Volume';
  return `<div class="mix-row">
    <label for="${id}">${title}</label>
    <input type="range" min="0" max="100" step="1" id="${id}" data-volume="${channel}">
    <output for="${id}"></output>
    <button data-preview="${channel}" aria-label="${L('Odsłuch','Preview')} · ${title}">▶ ${L('Test','Test')}</button>
  </div>`;
}
const setSound=on=>SETTINGS.set('sound',on);
SETTINGS.onChange(key=>{
  if(key==='sound'){
    const on=SETTINGS.get('sound');
    if(on)soundscape.unlock();
    soundscape.mix();
    OS.tray.set('sound',{state:on,label:L('Dźwięk','Sound'),title:on?L('Wycisz dźwięk','Mute audio'):L('Włącz dźwięk','Enable audio')});update();
  }else if(key==='volumes'){update();soundscape.mix()}
});
document.addEventListener('input',e=>{const channel=e.target.dataset.volume;if(channel)SETTINGS.setLevel(channel,e.target.valueAsNumber)});
document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button)return;
  if(button.dataset.preview){soundscape.preview(button.dataset.preview);return}
  if(button.id==='traySound')setSound(!SETTINGS.get('sound'));
});
return {row,update,setSound};
})();
