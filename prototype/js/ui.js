'use strict';
$('#startBtn').addEventListener('click',()=>OS.start.toggle());
// Input unlocks audio, including keyboard navigation on the title screen.
document.addEventListener('click',soundscape.unlock,true);
document.addEventListener('keydown',soundscape.unlock,true);
document.addEventListener('visibilitychange',soundscape.visibility);
document.addEventListener('change',e=>{
  if(e.target.id==='fxSetting')state.fx=e.target.checked;
  if(e.target.id==='introSetting')state.intro=e.target.checked;
  if(e.target.id==='soundSetting')setSound(e.target.checked);
  save();
});
document.addEventListener('input',e=>{
  const channel=e.target.dataset.volume;
  if(!channel)return;
  state.volumes[channel]=e.target.valueAsNumber;
  updateMixer();
  soundscape.mix();
  save();
});
document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button)return;
  const d=button.dataset;
  if(d.preview){soundscape.preview(d.preview);return}
  if(button.id==='traySound'){setSound(!state.sound);return}
  if(d.digit||d.dial)soundscape.cue('key');
  else if(d.open||d.task)soundscape.cue('open');
  else if(d.window)soundscape.cue('close');
  else if(d.contact||d.mail||d.folder||d.web||d.archive||d.act==='navigate')soundscape.cue('click');
});
// Every control is a name in the registry (shell/controls.js and the programs): the attribute that marks it picks the name, data-act names the rest.
const CONTROL_ATTRS=['open','task','window','contact','folder','mail','web','archive','dial','digit'];
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-open],[data-task],[data-window],[data-contact],[data-act],[data-folder],[data-mail],[data-web],[data-archive],[data-digit],[data-dial]');
 if(!b)return;
 const d=Object.assign({},b.dataset,{app:b.closest('.win')?.dataset.key||null});
 OS.activate(CONTROL_ATTRS.find(k=>d[k])||d.act,d,b);
});
document.addEventListener('keyup',e=>{if(e.key==='PrintScreen'&&!OS.capture.active()){e.preventDefault();capture()}});
document.addEventListener('keydown',e=>{if(OS.capture.active()&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();OS.capture.cancel()}},true);
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&((e.target.id==='chatInput'&&!e.shiftKey)||e.target.id==='address')){e.preventDefault();OS.activate('enter',{},e.target)}if(e.key==='Escape')OS.activate('escape',{},e.target)});
// A disabled "Czekaj" / "Idź spać" ignores the pointer, so the click lands on the bar: find the button under it and say why it is off.
document.addEventListener('click',e=>{const bar=e.target.closest&&e.target.closest('.time-controls');if(!bar||e.target.closest('button:not(:disabled)'))return;const b=[...bar.querySelectorAll('button:disabled')].find(x=>{const q=x.getBoundingClientRect();return e.clientX>=q.left&&e.clientX<=q.right&&e.clientY>=q.top&&e.clientY<=q.bottom});if(b)OS.notify({text:OS.taskbar.reason(),kind:'info',rank:4})});
// Notices: OS.notify (shell/notices.js) keeps the queue; the order is game/notice-plan.js.
document.addEventListener('submit',e=>{
  if(e.target.id!=='mailCompose')return;
  e.preventDefault();
  const f=new FormData(e.target);
  OS.activate('mail.send',{to:f.get('to'),subject:f.get('subject'),body:f.get('body'),attachment:f.get('attachment')});
});
