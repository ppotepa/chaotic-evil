'use strict';
/* The reckoning screen (RECKONING): the page's side of the ending. game/ending.js decides and words it (ENDING.view(state)); this file draws it
 * as a full-screen dialog and wires its three buttons (back to a morning, play again, the main menu).
 *   RECKONING.show(state)   quiets EGO's balloon, notices and stamps, then draws the screen; it registers itself with ENDING.whenFinished
 *                           (only where there is a page), so the finale shows it on the page and a test without a page sees nothing. */
const RECKONING=(()=>{
  function show(state){
    OS.balloon.hide();OS.notify.clear();OS.stamp.clear();   // the inner voice goes quiet at the reckoning
    const v=ENDING.view(state);
    const rows=v.rows.map(r=>`<tr><td>${esc(r.name)}</td><td>${esc(r.deed)}</td><td>${esc(r.thinks)}</td></tr>`).join('');
    const sides=`<p><b>${esc(L('Po Twojej stronie: ','On your side: '))}</b>${esc(v.follower)}</p>`+
      v.groups.map(g=>`<p><b>${esc(g.label)}</b>${esc(g.names)}</p>`).join('')+
      `<p><b>${esc(L('Przeciwko Tobie: ','Against you: '))}</b>${esc(v.against)}</p>`;
    const el=document.createElement('section');
    el.className='end-win';el.id='ending';el.setAttribute('role','dialog');el.setAttribute('aria-label',L('Rozrachunek','Reckoning'));
    el.innerHTML=`<div class="end-title">${esc(L('Rozrachunek','Reckoning'))} · ${esc(v.itName)}</div><div class="end-body">`+
      `<h2>${esc(v.title)}</h2>`+(v.kind?`<p class="end-kind endk-${esc(v.kind.k)}">${esc(v.kind.text)}</p>`:'')+`<p class="end-text">${esc(v.text)}</p>`+
      `<ul class="end-why">${v.why.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`+
      (v.legend?`<div class="end-legend"><b>${esc(L('Legenda','The legend'))}</b><ul>${v.legend.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:'')+
      (v.causes?`<div class="end-causes"><b>${esc(L('Co się stało','What happened'))}</b><ul>${v.causes.lines.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p class="end-tip">${esc(v.causes.tip)}</p></div>`:'')+
      `<div class="end-return"><button class="classic" data-end="mornings-top">${esc(L('Wróć do poranka','Return to a morning'))}</button></div>`+
      `<table class="end-table"><thead><tr><th></th><th>${esc(L('Co było naprawdę','What really happened'))}</th><th>${esc(L('Co myślisz','What you think'))}</th></tr></thead><tbody>${rows}</tbody></table>`+
      sides+
      `<ul class="end-traces">${v.traces.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`+
      `<div class="end-ego"><p class="end-last"><b>EGO:</b> ${esc(v.last)}</p><table class="end-table end-egotable"><caption>${esc(L('Co z tego miało EGO','What EGO got out of it'))}</caption><tbody>${v.ego.map(r=>`<tr><td>${esc(r.k)}</td><td>${esc(r.v)}</td></tr>`).join('')}</tbody></table></div>`+
      `<div class="end-actions"><button class="classic" data-end="mornings">${esc(L('Wróć do poranka','Return to a morning'))}</button> <button class="classic" data-end="again">${esc(L('Zagraj jeszcze raz','Play again'))}</button> <button class="classic" data-end="menu">${esc(L('Menu główne','Main menu'))}</button></div><p class="end-demo">${esc(L('Koniec demo neural-rpg · Rozdział 1','End of the neural-rpg demo · Chapter 1'))}</p></div>`;
    OS.dialog.open('screen',{id:'ending',parent:'#windows',draw:()=>el});
    const b=el.querySelector('[data-end="menu"]');
    b.addEventListener('click',e=>{e.stopPropagation();OS.dialog.close('ending');launcher()});
    el.querySelector('[data-end="again"]').addEventListener('click',e=>{e.stopPropagation();OS.dialog.close('ending');state.started=false;newGame()});
    el.querySelector('[data-end="mornings"]').addEventListener('click',e=>{e.stopPropagation();MORNINGS.open()});
    el.querySelector('[data-end="mornings-top"]').addEventListener('click',e=>{e.stopPropagation();MORNINGS.open()});
    b.focus({preventScroll:true});el.scrollTop=0;   // the reckoning opens at its top, not at the buttons
  }
  ENDING.whenFinished(state=>{if(typeof document!=='undefined')show(state)});   // browser API: no page in a headless game
  return {show};
})();
