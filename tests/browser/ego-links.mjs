import assert from 'node:assert/strict';

// Browser persistence boundaries. Each case runs in a fresh offline profile.
async function links({js,start,type,press,shot,waitFor},lang){
  await start(lang);
  await js(`(()=>{
    PULSE.stop();state.ui={booting:false};state.minute=1150;state.hints={shown:{}};
    state.chats.piotr=[];state.chats.ania=[];
    for(const [id,pl,us] of [['one','Kiedy?','When?'],['two','Gdzie?','Where?']]){
      TALK.add(state,{id,who:'npc',chat:'piotr',source:'reply.model',day:0,at:'19:08',pair:[pl,us]}).seenAt={day:0,minute:1149};
    }
    OS.open('chat',{who:'piotr'});OS.refresh('chat');
  })()`);
  const selection=()=>js("document.querySelector('#chatReply')?.value");
  const focus=()=>js("document.querySelector('#chatInput').focus()");
  const switchTo=who=>js(`document.querySelector('#win-chat [data-contact="${who}"]').click()`);
  const pick=async id=>js(`(()=>{const f=document.querySelector('#chatReply');f.value=${JSON.stringify(id)};f.dispatchEvent(new Event('change',{bubbles:true}))})()`);
  assert.equal(await selection(),'','two open questions require a choice');
  await pick('m:piotr:two');
  await focus();await type('Klub');
  await switchTo('ania');
  assert.equal(await js("document.querySelector('#chatInput').value"),'','Piotr draft leaked into Ania');
  await focus();await type('Test');
  await switchTo('piotr');
  assert.equal(await js("document.querySelector('#chatInput').value"),'Klub');
  assert.equal(await selection(),'m:piotr:two');
  // Opening a different question must not silently repurpose the existing draft.
  await js("document.querySelector('#trayEgo').click()");
  await js(`document.querySelector('#egoLog [data-matter="m:piotr:one"] .ego-matter-do').click()`);
  await waitFor('window.visible','d.app==="chat"');
  assert.equal(await js("document.querySelector('#chatInput').value"),'Klub');
  assert.equal(await selection(),'m:piotr:two','a draft keeps its original question');
  assert.equal(await js("HINTS.replyChoices(state,'piotr').id"),'m:piotr:two','the actual send must agree with the visible target');
  await shot('reply-target-'+lang);
  await focus();await press('Enter','Enter',13);
  assert.deepEqual(await js("state.chats.piotr.filter(x=>x.who==='it').map(x=>[x.text,x.source,x.matterId])"),[['Klub','player','m:piotr:two']]);
  assert.deepEqual(await js("EGO.matters.all(state).filter(x=>x.who==='piotr').map(x=>[x.id,x.state])"),[['m:piotr:one','open'],['m:piotr:two','done']]);
  await switchTo('ania');
  assert.equal(await js("document.querySelector('#chatInput').value"),'Test');
  await js(`(()=>{
    for(const id of ['one','two']){
      state.mail.unshift({id,folder:'inbox',from:'Piotr',fromId:'piotr',subjectPL:'List '+id+'?',subjectUS:'Mail '+id+'?',text:'?',day:0,min:1100,read:true});
    }
    OS.open('mail',{id:'one'});OS.refresh('mail');
    document.querySelector('#win-mail [data-act="replymail"]').click();
    document.querySelector('#mailCompose [name="body"]').value='ok';
    document.querySelector('#win-mail [data-act="sendmail"]').click();
  })()`);
  assert.equal(await js("state.mail[0].matterId"),'m:mail:one');
  const settled=await js("EGO.matters.all(JSON.parse(JSON.stringify(state))).filter(x=>x.kind==='mail'&&x.who==='piotr').map(x=>[x.id,x.state]).sort()");
  assert.deepEqual(settled,[['m:mail:one','done'],['m:mail:two','open']]);
  return lang+' chat selection, independent drafts and mail reply survive a save round trip';
}
export const linkCases={
  egoLinksPL:ctx=>links(ctx,'PL'),
  egoLinksEN:ctx=>links(ctx,'US')
};
