// Offline UI regressions for priority between simultaneous clock holds.
async function heldDialogReason(ctx, lang) {
  const { start, js } = ctx;
  await start(lang==='EN'?'US':lang);
  const ok = await js(`(()=>{
    PULSE.stop();state.ui={booting:false};
    SESSION.hold(state,'reply');
    OS.taskbar.sync();
    waitingLabel();
    const wait=document.querySelector('#waitBtn'),sleep=document.querySelector('#nextDayBtn');
    if(!wait?.disabled||!sleep?.disabled)return {error:'reply hold did not disable both controls'};
    OS.dialog.open('popup',{id:'time-feedback-test',hold:true,content:'Held dialog'});
    const first={wait:wait.title,sleep:sleep.title};
    OS.dialog.close('time-feedback-test');
    const second={wait:wait.title,sleep:sleep.title,disabled:wait.disabled};
    SESSION.release(state,'reply');
    PULSE.step();
    return {first,second};
  })()`);
  if (ok.error) throw Error(ok.error);
  const expected = lang === 'PL' ? 'Dokończ lub zamknij otwarte okno dialogowe.' : 'Finish or close the open dialog.';
  const reply = lang === 'PL' ? 'Czekaj na odpowiedź w rozmowie.' : 'Waiting for a chat reply.';
  if (ok.first.wait !== expected || ok.first.sleep !== expected) throw Error('dialog did not take priority in ' + lang + ': ' + JSON.stringify(ok.first));
  if (!ok.second.wait.includes(reply) || ok.second.disabled !== true) throw Error('reply reason did not return after closing dialog in ' + lang + ': ' + JSON.stringify(ok.second));
  return 'Dialog reason takes priority over reply hold (' + lang + ')';
}

export const timeFeedbackCases = {
  heldDialogPL: ctx => heldDialogReason(ctx, 'PL'),
  heldDialogEN: ctx => heldDialogReason(ctx, 'EN')
};
