import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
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
  assert.match(later,/Tomek asked/);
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

