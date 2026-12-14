'use strict';
/* The page's side of the mornings (game: game/mornings.js): the dialog that lists them, and what the desktop does when one came back. */
MORNINGS.setView(
  (items,restore)=>{
    const el=document.createElement('section');
    el.className='end-win morn-win';el.id='mornings';el.setAttribute('role','dialog');el.setAttribute('aria-label',L('Poranki','Mornings'));
    el.style.zIndex=960;
    el.innerHTML=`<div class="end-title">${esc(L('Wróć do poranka','Return to a morning'))}</div><div class="end-body">`+
      (items.length?`<ul class="morn-list">${items.map(x=>`<li><button class="classic" data-morning="${x.day}">${esc(x.date)}</button></li>`).join('')}</ul>`:`<p>${esc(L('Nie ma jeszcze zapisanych poranków.','No mornings are saved yet.'))}</p>`)+
      `<div class="end-actions"><button class="classic" data-morning="close">${esc(L('Zamknij','Close'))}</button></div></div>`;
    OS.dialog.open('screen',{id:'mornings',parent:'#windows',draw:()=>el});
    el.addEventListener('click',e=>{
      const b=e.target.closest&&e.target.closest('[data-morning]');if(!b)return;
      e.stopPropagation();
      if(b.dataset.morning==='close')OS.dialog.close('mornings');else restore(+b.dataset.morning);
    });
    const f=el.querySelector('button');if(f)f.focus();
    return el;
  },
  day=>{
    sessionToken++;
    try{resetRuntime()}catch{}
    OS.dialog.close('ending');OS.dialog.close('mornings');
    save();
    freshDesktop();
    try{endBooting()}catch{}
    OS.notify({text:L('Wróciłeś do poranka: ','You are back at the morning of ')+dateAt(day),kind:'info',rank:4});
  }
);
