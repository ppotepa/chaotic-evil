// Offline checks for the embedded clips and playback rules. Run with node --test.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script } = require('node:vm');

const html = readFileSync(join(__dirname, '../prototype/index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const boundary = script.indexOf("$('#startBtn').addEventListener");
assert.ok(boundary > 0);
const campaign = new Script(script.slice(0, boundary) + `
  ({state, soundscape, ego, arcadeVoice, synthClip, SAMPLE_RATE, EGO_SPEECH, EGO_COLORS})
`);

function game(saved, available = true) {
  const live = new Set();
  // Keep the actual PCM synthesis. The fake output lets each test finish a
  // source explicitly without a sound card or a wall-clock delay.
  class Output {
    currentTime = 0;
    state = 'running';
    createGain() { return { gain: { value: 1 }, connect() {} }; }
    createBuffer(channels, size, rate) {
      const samples = new Float32Array(size);
      return { duration: size / rate, getChannelData: () => samples };
    }
    createBufferSource() {
      return {
        start() { live.add(this); },
        stop() { live.delete(this); this.onended?.(); },
        connect(bus) { this.bus = bus; },
        disconnect() {}
      };
    }
  }
  const localStorage = { getItem: () => saved, setItem() {} };
  const model = campaign.runInNewContext({
    atob, Math, localStorage, document: { hidden: false },
    window: available ? { AudioContext: Output } : {}
  });
  return { ...model, live };
}

function checkSignal(samples) {
  let energy = 0;
  for (const sample of samples) {
    if (!Number.isFinite(sample) || Math.abs(sample) > 1) assert.fail('invalid PCM sample');
    energy += sample * sample;
  }
  assert.ok(energy / samples.length > 1e-7, 'silent clip');
}

test('all EGO captions have distinct, audible offline samples', () => {
  const { EGO_SPEECH, EGO_COLORS, arcadeVoice, SAMPLE_RATE } = game();
  const labels = Object.keys(EGO_COLORS);
  assert.deepEqual(Object.keys(EGO_SPEECH).sort(), labels.sort());
  assert.equal(new Set(Object.values(EGO_SPEECH)).size, labels.length);
  for (const label of labels) {
    const samples = arcadeVoice(label);
    checkSignal(samples);
    assert.ok(samples.length < 1.75 * SAMPLE_RATE, label);
  }
});

test('desktop, score and three distinct ending arrangements produce valid PCM', () => {
  const { synthClip } = game();
  const cues = ['boot','login','fan','open','close','click','key','phone','hang',
    'send','receive','mail','post','capture','day','menu','discovery','reply','conflict','reflection'];
  for (const cue of cues) checkSignal(synthClip(cue));
  const endings = ['reconnect','fracture','distance'].map(synthClip);
  endings.forEach(checkSignal);
  for (const [i, samples] of endings.entries()) {
    assert.notDeepEqual(samples, endings[(i + 1) % endings.length]);
  }
});

test('new games have sound, older preferences survive and missing Web Audio is harmless', () => {
  const { state } = game();
  assert.equal(state.sound, true);
  state.sound = false;
  delete state.volumes;
  const legacy = game(JSON.stringify(state));
  legacy.soundscape.unlock();
  assert.equal(legacy.state.sound, false);
  assert.equal(legacy.live.size, 0);
  assert.ok(['voice','desktop','music'].every(k => legacy.state.volumes[k] > 0));
  const silent = game(null, false);
  silent.soundscape.unlock();
  silent.soundscape.enter('desktop');
  silent.soundscape.announce('INTERESTING!');
  assert.equal(silent.live.size, 0);
});

test('voices work without animation, serialize bursts and give the finale priority', () => {
  const { state, soundscape, ego, live } = game();
  state.fx = false;
  state.volumes.music = state.volumes.desktop = 0;
  soundscape.unlock();
  soundscape.enter('desktop');
  ego('INTERESTING!');
  const first = [...live][0];
  ego('CHAIN REACTION!');
  ego('NOTED!');
  assert.equal(live.size, 1);
  first.stop();
  assert.equal(live.size, 1);
  assert.ok([...live][0].buffer.duration > first.buffer.duration);
  ego('NOTED!');
  state.ending = 'distance';
  ego('SEASON END!');
  assert.equal(live.size, 1);
  [...live][0].stop();
  assert.equal(live.size, 0);
  ego('INTERESTING!');
  state.sound = false;
  soundscape.mix();
  assert.equal(live.size, 0);
});
