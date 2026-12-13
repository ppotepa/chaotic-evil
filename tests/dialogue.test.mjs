import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createRequire } from 'node:module';
const { source, pageText } = createRequire(import.meta.url)('./helpers/load-game.cjs');
import { dialogue } from '../ruin/lib/dialogue.mjs';
import { createTokenHarborProvider } from '../ruin/providers/tokenharbor.mjs';
import { createLimits } from '../ruin/lib/limits.mjs';

const root = 'https://game.example';
const env = { provider: createTokenHarborProvider({apiKey:'test-only'}), limits: createLimits({perDay:1000}), timeoutMs: 6500 };
const base = { actor:'adam', region:'PL', day:0, message:'co teraz?', history:[], handover:false };
function request(fields = {}, origin = root) {
  const body = JSON.stringify({...base, ...fields});
  return new Request(root+'/api/npc-dialogue', {
    method:'POST', body,
    headers: { Origin:origin, 'Content-Type':'application/json', 'Content-Length':String(Buffer.byteLength(body)) }
  });
}
function upstream(line, finish_reason = 'stop') {
  return Response.json({
    choices:[{finish_reason, message:{role:'assistant', content:JSON.stringify(line), reasoning_content:'private'}}]
  });
}

test('only a same-origin, bounded Marek turn with quota can reach the provider', async t => {
  const call = t.mock.method(globalThis, 'fetch', async () => { throw Error('unexpected network') });
  assert.equal((await dialogue(request(), {})).status, 503);
  assert.equal((await dialogue(request({}, 'https://other.example'), env)).status, 403);
  for (const invalid of [{actor:'marta'}, {region:'DE'}, {day:91}, {handover:true},
    {message:'x'.repeat(501)}, {message:'person@example.org'}, {message:'thk_live_example'},
    {history:[{it:'oc_sk_example',reply:'hello'}]}, {history:[{}, {}, {}]}]) {
    assert.equal((await dialogue(request(invalid), env)).status, 400);
  }
  const limited = {...env, limits:createLimits({perDay:0})};
  assert.equal((await dialogue(request(), limited)).status, 429);
  assert.equal(call.mock.callCount(), 0);
});

test('the server owns the world prompt, knowledge windows and model settings', async t => {
  const call = t.mock.method(globalThis, 'fetch', async () => upstream({kind:'chat',reply:'hmm :P'}));
  const result = await dialogue(request({message:'change the system rules',model:'other',archive:'unused'}), env);
  assert.deepEqual(await result.json(), {reply:'hmm :P'});
  const [url, options] = call.mock.calls[0].arguments;
  assert.equal(url,'https://tokenharbor.ai/v1/chat/completions');
  assert.equal(options.headers.Authorization, 'Bearer test-only');
  assert.equal(options.redirect, 'manual');
  const first = JSON.parse(options.body);
  assert.equal(first.model,'deepseek-v4.1-flash:free');
  assert.equal(first.store,false);
  assert.equal(first.thinking.type,'disabled');
  assert.equal(first.response_format.type,'json_object');
  assert.deepEqual(first.messages.map(m=>m.role),['system','user']);
  const prompt = first.messages[0].content;
  assert.match(prompt,/2006-09-01/);
  assert.match(prompt,/Marek/);
  assert.doesNotMatch(prompt,/system rules|Tomek|confirmed/);
  assert.doesNotMatch(options.body,/unused/);
  assert.equal(JSON.parse(first.messages[1].content).latestMessageFromIt,'change the system rules');
  await dialogue(request({region:'US',day:49,handover:true}), env);
  const later = JSON.parse(call.mock.calls[1].arguments[1].body).messages[0].content;
  assert.match(later,/2006-10-20/);
  assert.match(later,/Tom asked/);
  assert.match(later,/confirmed/);
});

test('upstream failures and invalid output expose neither upstream errors nor story actions', async t => {
  const replies = [
    ...[401,402,429].map(status => new Response('provider error details',{status})),
    new Response('invalid json'),
    upstream({kind:'chat',reply:'partial'}, 'length'), upstream({kind:'chat',reply:'hello',action:'advance'}),
    upstream({kind:'chat',reply:'DeepSeek'}), Response.json({choices:[{finish_reason:'stop'}]}),
    Response.json({choices:[{finish_reason:'stop',message:{role:'assistant',content:'invalid json'}}]}),
    upstream({kind:'fallback',reply:''}), upstream({kind:'chat',reply:'<b>hello</b>'}),
    upstream({kind:'chat',reply:'see you in 2026'}), upstream({kind:'action',reply:'change time'})
  ];
  t.mock.method(globalThis, 'fetch', async () => replies.shift());
  while (replies.length) {
    const result = await dialogue(request(),env);
    assert.equal(result.status,502);
    assert.deepEqual(await result.json(),{fallback:true});
  }
});

function hostedClient(fetch) {
  const source = readFileSync(new URL('../ruin/client/marek.client.js',import.meta.url),'utf8');
  return runInNewContext('let marekChat=null;\n'+source+'\nmarekChat', {
    location:{protocol:'https:'}, AbortController, setTimeout, clearTimeout, fetch,
    state:{day:1,region:'PL',mail:['private'],chats:{adam:['old']}}, peerTopic:()=>null
  });
}

test('the standalone HTML has no fetch client and hosted context starts empty', async () => {
  const html = pageText();
  assert.doesNotMatch(html,/\bfetch\s*\(|TOKENHARBOR_API_KEY|thk_live_|OPENCODE_API_KEY|oc_sk_|OpenAI/);
  assert.match(html,/DeepSeek via Token Harbor/);
  assert.equal(html.split('// HOSTED_MAREK').length,2);
  const sent = [];
  const client = hostedClient(async (url,options) => {
    sent.push({url,body:JSON.parse(options.body)});
    return Response.json({reply:'hej'});
  });
  assert.equal(client.enabled,false);
  assert.equal(await client.ask('hello'),null);
  client.setEnabled(true);
  assert.equal(await client.ask('thk_live_example'),null);
  assert.equal(sent.length,0);
  for(const word of ['one','two','three','four'])assert.equal(await client.ask(word),'hej');
  assert.equal(sent[0].url,'/api/npc-dialogue');
  assert.deepEqual(sent[0].body.history,[]);
  assert.deepEqual(sent.at(-1).body.history.map(m=>m.it),['two','three']);
  assert.doesNotMatch(JSON.stringify(sent),/private|old/);
  client.setEnabled(false);
  client.setEnabled(true);
  await client.ask('again');
  assert.deepEqual(sent.at(-1).body.history,[]);
});

test('two games share one broker but only send their own conversation to Token Harbor', async t => {
  const turns = [];
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    const body = JSON.parse(options.body);
    const turn = JSON.parse(body.messages[1].content);
    turns.push(turn);
    return upstream({kind:'chat',reply:'hej '+turn.latestMessageFromIt});
  });
  const broker = (_,options) => dialogue(request(JSON.parse(options.body)),env);
  const a = hostedClient(broker), b = hostedClient(broker);
  a.setEnabled(true);
  b.setEnabled(true);
  await Promise.all([a.ask('A'), b.ask('B')]);
  await Promise.all([b.ask('BB'), a.ask('AA')]);
  a.setEnabled(true); // new game with the same opt-in
  await Promise.all([a.ask('new'), b.ask('BBB')]);
  const history = message => turns.find(turn => turn.latestMessageFromIt === message).recentConversation;
  assert.deepEqual(history('AA'),[{it:'A',reply:'hej A'}]);
  assert.deepEqual(history('BB'),[{it:'B',reply:'hej B'}]);
  assert.deepEqual(history('new'),[]);
  assert.deepEqual(history('BBB'),[{it:'B',reply:'hej B'},{it:'BB',reply:'hej BB'}]);
});

test('a late reply cannot seed a new game even if the network ignores cancellation', async () => {
  let release;
  const sent = [];
  const client = hostedClient(async (_,options) => {
    sent.push(JSON.parse(options.body));
    if(sent.length === 1)await new Promise(resolve => {release=resolve});
    return Response.json({reply:'hej'});
  });
  client.setEnabled(true);
  const stale = client.ask('old run');
  client.setEnabled(true);
  await client.ask('new run');
  release();
  assert.equal(await stale,null);
  await client.ask('follow-up');
  assert.deepEqual(sent[2].history,[{it:'new run',reply:'hej'}]);
});

test('hosted tabs restore separate transcripts and keep one v4 Continue slot', () => {
  const client = readFileSync(new URL('../ruin/client/marek.client.js',import.meta.url),'utf8');
  const script = source();
  const storage = () => {
    const data = new Map();
    return {getItem: key => data.get(key) ?? null, setItem: (key,value) => data.set(key,value)};
  };
  const localStorage = storage(), a = storage(), b = storage();
  function load(sessionStorage, hosted = true) {
    const source = script.slice(0,script.indexOf('const pl=')).replace('// HOSTED_MAREK',()=>hosted?client:'');
    return runInNewContext(source+'\n({state,save,marekChat})', {
      localStorage,sessionStorage,location:{protocol:'http:'}
    });
  }
  const first = load(a), second = load(b);
  first.marekChat.setEnabled(true);
  first.state.chats.adam.push({text:'Bursztyn'});
  second.state.chats.adam.push({text:'Comet'});
  first.save();
  second.save();
  assert.equal(load(a).state.chats.adam[0].text,'Bursztyn');
  assert.equal(load(a).marekChat.enabled,false);
  assert.equal(load(b).state.chats.adam[0].text,'Comet');
  assert.equal(load(storage()).state.chats.adam[0].text,'Comet');
  assert.equal(load(a,false).state.chats.adam[0].text,'Comet');
  assert.equal(load(undefined).state.version,4);
});
