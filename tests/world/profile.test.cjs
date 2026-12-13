// Profile window data: the public layer and "Archiwum IT" show only what It saw, said or captured.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');

const campaign = load({ suffix: '({state, initial, WORLD, ProfileWin, rememberTopic})' });
function fresh(day = 10) {
  const g = campaign.run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {} });
  const s = g.initial(); s.started = true; s.day = day; g.WORLD.ensure(s);
  return { g, s, W: g.WORLD, P: g.ProfileWin };
}

test('public profile shows the town reflection only', () => {
  const { s, P } = fresh();
  const p = P.publicData(s, 'adam');
  assert.equal(p.id, 'adam');
  assert.ok(p.nick.pl && p.nick.en && p.initial);
  assert.equal(Object.keys(p).sort().join(), 'about,age,home,id,initial,interests,knowsIt,lastSeen,nick,num,role,screen,status,statusText,work');
  assert.ok(p.num && p.screen && p.age && p.home && p.work && p.about && p.interests.length >= 2);
});

test('Archiwum IT lists only what It knows, with a confidence word', () => {
  const { s, W, P } = fresh();
  // It talked to Marek about files; It planted a rumour with Marta; Tomek heard something from Robert (It never heard it).
  s.events.push({ type: 'topic', id: 't1', key: 'files', from: 'it', to: 'adam', channel: 'chat', day: 3 });
  s.events.push({ type: 'topic', id: 't2', key: 'files', from: 'tomek', to: 'robert', channel: 'peer', day: 4 });
  W.addBelief(s, { holder: 'marta', subject: 'adam', pred: 'slow_on_the_uptake', c: 80, via: ['it'], day: 5 });
  W.addBelief(s, { holder: 'tomek', subject: 'adam', pred: 'idiot', c: 90, via: ['robert'], day: 5 });
  W.addBelief(s, { holder: 'tomek', subject: 'adam', pred: 'bad_at_his_trade', c: 30, via: ['robert', 'it'], day: 5 });
  W.registerCapture(s, { id: 'cap1', kind: 'snip', npc: 'adam', day: 6, appKey: 'chat', messages: [] });
  W.registerCapture(s, { id: 'cap2', kind: 'snip', npc: 'tomek', day: 6, appKey: 'chat', messages: [] });
  const a = P.archiveData(s, 'adam');
  assert.equal(a.topics.length, 1);
  assert.equal(a.topics[0].day, 3);
  assert.equal(JSON.stringify(a.beliefs.map(b => b.pred)), '["slow on the uptake"]');
  assert.equal(a.beliefs[0].word, 'pewne');
  assert.equal(JSON.stringify(a.caps.map(c => c.id)), '["cap1"]');
  const text = JSON.stringify(a);
  for (const hidden of ['idiot', 'bad at his trade', 'cap2', 'params', 'robert']) assert.ok(!text.includes(hidden), hidden);
});

test('an unknown person has an empty archive and the word maps to confidence', () => {
  const { s, W, P } = fresh();
  assert.equal(JSON.stringify(P.archiveData(s, 'ewa')), '{"topics":[],"beliefs":[],"caps":[],"facts":[],"legend":[]}');
  W.addBelief(s, { holder: 'marta', subject: 'ewa', pred: 'idiot', c: 45, via: ['it'], day: 2 });
  assert.equal(P.archiveData(s, 'ewa').beliefs[0].word, 'chyba');
});

test('Moja legenda reads as sentences, never as raw slot keys', () => {
  const g = campaign.run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {} });
  const s = g.state, W = g.WORLD, P = g.ProfileWin; s.started = true; s.day = 4;
  const w = W.ensure(s);
  const put = (to, slot, value, lang = 'pl', take = 'impressed') => w.legend.push({ id: 'x' + w.legend.length, to, from: 'it', slot, topic: 'work', value, base: value, claim: '', size: 'big', lang, day: 3, minute: 0, take, chain: [{ from: 'it', value }] });
  put('ania', 'employer', 'korpo'); put('ania', 'city', 'Kraków'); put('ania', 'role', 'kierownik'); put('ania', 'money', 'milion'); put('ania', 'famous_contact', 'prezes'); put('ania', 'project', 'okładki');
  put('kasia', 'city', 'Kraków', 'pl', 'doubtful');
  w.legend.push({ id: 'y1', to: 'ania', from: 'marta', slot: 'role', value: 'dyrektor', lang: 'pl', day: 3, chain: [] });
  for (const region of ['PL', 'EN']) {
    s.region = region;
    for (const id of ['ania', 'kasia']) for (const line of P.legendLines(s, id)) {
      assert.doesNotMatch(line, /\b(?:city|money|employer|role|project|famous_contact|adventure)\b\s*:|: ?(?:Kraków|korpo|milion)/i, line);
      assert.doesNotMatch(line, /\d/, line);
    }
  }
  s.region = 'PL';
  const lines = P.legendLines(s, 'ania');
  assert.ok(lines.includes('Ania myśli, że pracowałem w korpo.') || lines.some(l => /^\S+ myśli, że pracowałem w korpo\./.test(l)), lines.join('|'));
  assert.ok(lines.some(l => /byłem kierownikiem \(już słyszała, że byłem dyrektorem\)/.test(l)), lines.join('|'));
  assert.ok(P.legendLines(s, 'kasia').some(l => /w Krakowie/.test(l)));
});
