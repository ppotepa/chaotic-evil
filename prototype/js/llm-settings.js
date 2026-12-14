/* Engine rows of the Settings screen (browser only; settings-screen.js calls LLMSettings.rows()). Neutral status line, no HUD, no toasts.
 * A model is optional. The game works with built-in scripted replies; a model is reached through the local server and enabled per tab.
 * The player picks the source, tests it and pastes an API key here. Words only: no file paths, no word "provider".
 * Needs llm-client.js (LLM) and L() from ui.js. */
const LLMSettings = (() => {
  const lang = () => L;
  const CLI = n => n === 'claude' || n === 'codex';
  /** One plain sentence for the status line. Never a path or an internal name. */
  function text(st) {
    const t = lang();
    if (globalThis.location?.protocol === 'file:' && !st.available) return t('Gra działa offline. Model jest opcjonalny.', 'You can play offline. The model is optional.');
    if (!st.probed) return t('Sprawdzanie silnika…', 'Checking the engine…');
    if (st.loading) return t(`Wczytywanie modelu… ${st.loading.seconds} s. Do tego czasu odpowiadają gotowe teksty.`, `Loading the model… ${st.loading.seconds} s. Until then, scripted text answers.`);
    const err = st.engineError || '';
    if (st.lastError === 'local_error' || err) {
      if (err === 'port_busy') return t('Model lokalny nie wystartował: port jest zajęty przez inny program. Zamknij go albo uruchom grę ponownie.', 'The local model did not start: another program is using its port. Close it or restart the game.');
      return t('Model lokalny nie wystartował. Szczegóły w trybie deweloperskim.', 'The local model did not start. Details are in developer mode.');
    }
    if (!st.available || st.cooling || st.lastError === 'cooldown') {
      if (CLI(st.active) || st.cooling || st.lastError === 'cooldown') return t('Silnik nie odpowiada. Sprawdź, czy jesteś zalogowany w CLI.', 'The engine does not answer. Check that you are logged in to the CLI.');
      if (st.active === 'tokenharbor') return t('Silnik nie odpowiada. Sprawdź klucz API.', 'The engine does not answer. Check the API key.');
      return t('Brak silnika. Wybierz źródło albo wpisz klucz API.', 'No engine. Pick a source or enter an API key.');
    }
    return t('Silnik gotowy.', 'The engine is ready.');
  }
  const KEY_RE = /^[A-Za-z0-9_\-.]{16,200}$/;
  let pickApi = false, testing = false, tested = null, keyNote = '';
  const shortModel = m => String(m || '').replace(/-UD-Q\w+$|-Q\d\w*$/i, '');
  /** Player-facing name of a source from /api/health choices. */
  const sourceName = (c, t = lang()) => !c ? '' : c.name === 'local' ? t('Model lokalny', 'Local model') + (c.model ? ` (${shortModel(c.model)})` : '')
    : c.name === 'tokenharbor' ? t('API (klucz)', 'API (key)') + (c.model ? ` · ${c.model}` : '')
    : c.name === 'claude' ? 'Claude Code (CLI)' : c.name === 'codex' ? 'Codex (CLI)' : c.name === 'stub' ? t('Silnik testowy', 'Test engine') : c.name;
  const hasKey = st => (st.choices || []).some(c => c.name === 'tokenharbor' && c.configured === 'yes');
  /** The sources as the player sees them: the API is always offered (it asks for a key when there is none). */
  const sources = st => {
    const list = (st.choices || []).filter(c => c.name !== 'off');
    return list.some(c => c.name === 'tokenharbor') ? list : [...list.filter(c => c.tier !== 'hardware'), { name: 'tokenharbor', tier: 'recommended', configured: 'no', model: null }, ...list.filter(c => c.tier === 'hardware')];
  };
  const shown = st => (pickApi && !hasKey(st) ? 'tokenharbor' : st.active);
  const hint = st => {
    const t = lang(), now = shown(st);
    if (now === 'local') return t('Mały model lokalny często pisze nie w charakterze postaci, za długo albo nie tym tonem. Może psuć immersję.', 'A small local model often writes out of character, too long, or in the wrong tone. It can break immersion.');
    if (CLI(now)) return t('Używa Twojego zalogowanego programu w terminalu.', 'Uses the program you are logged in to in the terminal.');
    if (now === 'tokenharbor') return t('Płatne wywołania. Licznik jest niżej.', 'Calls cost money. The counter is below.');
    return '';
  };
  /** One line for the title screen: is everything loaded? */
  function bootText(st) {
    const t = lang();
    const game = t('Gra wczytana ✓', 'Game loaded ✓');
    if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return game + ' · ' + t('offline: gotowe teksty gry', 'offline: scripted replies ready');   // browser API: not there in a headless game
    if (!st.probed) return game + ' · ' + t('sprawdzanie silnika…', 'checking the engine…');
    const cur = (st.choices || []).find(c => c.name === st.active);
    const who = cur ? sourceName(cur) : t('silnik', 'engine');
    if (st.loading) return game + ' · ' + who + ': ' + t(`wczytywanie… ${st.loading.seconds} s`, `loading… ${st.loading.seconds} s`);
    if (st.enabled) return game + ' · ' + who + ': ' + t('gotowy ✓', 'ready ✓');
    if (st.lastError === 'local_error') return game + ' · ' + who + ': ' + t('nie wystartował, gotowe teksty', 'failed, scripted text');
    if (!st.available) return game + ' · ' + t('brak silnika: gotowe teksty', 'no engine: scripted text');
    return game + ' · ' + t('silnik wyłączony: gotowe teksty', 'engine off: scripted text');
  }
  // How many times in a row the model gave no usable reply and the person wrote the stand-in line (model.failed); 0 after the next model reply.
  let slipped = 0;
  /** Tray icon: three bars that pulse while the model loads, steady while it answers, amber after a failed reply, hidden otherwise. */
  function tray() {
    const el = typeof document !== 'undefined' && document.getElementById('trayModel');   // browser API: not there in a headless game
    if (!el) return;
    const st = LLM.status(), t = lang();
    const on = st.loading || st.enabled || st.lastError === 'local_error';
    el.classList.toggle('hidden', !on);
    el.classList.toggle('loading', !!st.loading);
    el.classList.toggle('thinking', !!st.busy && !st.loading);
    el.classList.toggle('failed', !st.loading && !st.enabled && st.lastError === 'local_error');
    el.classList.toggle('slipped', slipped > 0 && !st.loading);
    if (slipped > 0 && !st.loading && !st.busy) { el.title = t('Model nie odpowiedział: rozmówca napisał zdanie zastępcze. Spróbuj napisać jeszcze raz.', 'The model gave no reply: the person wrote a stand-in line. Try writing again.'); return; }
    el.title = st.busy && !st.loading ? t('Model myśli…', 'The model is thinking…') : st.loading ? t(`Wczytywanie modelu… ${st.loading.seconds} s`, `Loading the model… ${st.loading.seconds} s`)
      : st.enabled ? t('Model gotowy', 'Model ready') : t('Model nie wystartował', 'The model failed to start');
  }
  const testText = () => {
    const t = lang();
    if (testing) return t('Sprawdzanie…', 'Testing…');
    if (!tested) return '';
    if (!tested.ok) return t('Silnik nie odpowiada. Sprawdź, czy jesteś zalogowany w CLI.', 'The engine does not answer. Check that you are logged in to the CLI.');
    return `${tested.ms} ms · „${tested.line}” · ` + (tested.valid ? t('poprawna odpowiedź', 'valid reply') : t('odpowiedź odrzucona przez grę', 'reply rejected by the game'));
  };
  const usageText = st => {
    const t = lang(), u = st.usage;
    if (!u) return '–';
    const day = state ? state.day : null;
    const today = u.byDay && day != null ? (u.byDay[day] || 0) : 0;
    return t(`dziś ${today}, razem ${u.total || 0}`, `today ${today}, in all ${u.total || 0}`);
  };
  function paint() {
    tray();
    const boot = typeof document !== 'undefined' && document.getElementById('bootStatus');   // browser API: not there in a headless game
    if (boot) { const st = LLM.status(); boot.textContent = bootText(st); boot.classList.toggle('loading', !!st.loading); }
    const el = typeof document !== 'undefined' && document.getElementById('llmStatus');   // browser API: not there in a headless game
    if (!el) return;
    const st = LLM.status(), set = (id, v) => { const n = document.getElementById(id); if (n) n.textContent = v; };
    el.textContent = text(st);
    set('llmHint', hint(st)); set('llmTestOut', testText()); set('llmUsage', usageText(st)); set('llmKeyNote', keyNote);
    const sel = document.getElementById('llmSource');
    if (sel) { sel.value = shown(st) || ''; sel.disabled = !!st.loading; }
    const key = document.getElementById('llmKeyRow'); if (key) key.classList.toggle('hidden', !(shown(st) === 'tokenharbor' && !hasKey(st)));
    const btn = document.getElementById('llmTest'); if (btn) btn.disabled = testing || !st.available || !!st.loading;
  }
  /** Grid cells (label, control, label, control…) of the Engine section. Starts the one-time health probe; the status line fills in when it answers. */
  function rows() {
    const t = lang(), st = LLM.status();
    if (!st.probed) LLM.probe().then(paint, paint);
    const opt = c => `<option value="${c.name}"${c.name === shown(st) ? ' selected' : ''}${c.configured === 'yes' || c.name === 'tokenharbor' ? '' : ' disabled'}>${sourceName(c, t)}</option>`;
    const list = sources(st), rec = list.filter(c => c.tier !== 'hardware'), hw = list.filter(c => c.tier === 'hardware');
    return `<label class="set-l" for="llmSource">${t('Źródło odpowiedzi', 'Reply source')}</label>
      <div class="set-c"><select id="llmSource"${st.loading ? ' disabled' : ''}>
        ${rec.length ? `<optgroup label="${t('Zalecane', 'Recommended')}">${rec.map(opt).join('')}</optgroup>` : ''}
        ${hw.length ? `<optgroup label="${t('Wymaga sprzętu', 'Needs hardware')}">${hw.map(opt).join('')}</optgroup>` : ''}
      </select><div class="set-hint" id="llmHint">${hint(st)}</div></div>
      <label class="set-l" for="llmTest">${t('Próba', 'Test')}</label>
      <div class="set-c"><button id="llmTest" type="button" data-llm="test"${st.available && !st.loading ? '' : ' disabled'}>${t('Sprawdź', 'Check')}</button> <span id="llmTestOut" class="set-out" role="status">${testText()}</span></div>
      <div id="llmKeyRow" class="set-row-contents${shown(st) === 'tokenharbor' && !hasKey(st) ? '' : ' hidden'}">
        <label class="set-l" for="llmKey">${t('Klucz API', 'API key')}</label>
        <div class="set-c"><input id="llmKey" type="password" autocomplete="off" spellcheck="false" maxlength="200"> <button type="button" data-llm="key">${t('Zapisz klucz', 'Save key')}</button>
          <div class="set-hint" id="llmKeyNote">${keyNote}</div></div>
      </div>
      <span class="set-l">${t('Wywołania', 'Calls')}</span><div class="set-c" id="llmUsage">${usageText(st)}</div>
      <span class="set-l">${t('Stan', 'Status')}</span><div class="set-c"><div id="llmStatus" role="status">${text(st)}</div></div>`;
  }
  const remember = name => SETTINGS.set('llmSource', name);
  if (typeof document !== 'undefined') {   // browser API: not there in a headless game
    document.addEventListener('change', e => {
      if (!e.target || e.target.id !== 'llmSource') return;
      const name = e.target.value, st = LLM.status();
      tested = null;
      pickApi = name === 'tokenharbor' && !hasKey(st);
      if (pickApi) { paint(); return; }
      remember(name);
      LLM.choose(name).then(paint, paint);
      paint();
    });
    document.addEventListener('click', e => {
      const b = e.target && e.target.closest && e.target.closest('[data-llm]');
      if (!b) return;
      const t = lang();
      if (b.dataset.llm === 'test') {
        testing = true; tested = null; paint();
        LLM.testEngine().then(r => { testing = false; tested = r; paint(); });
      } else if (b.dataset.llm === 'key') {
        const input = document.getElementById('llmKey'), key = input ? input.value.trim() : '';
        if (input) input.value = '';
        if (!KEY_RE.test(key)) { keyNote = t('To nie wygląda na cały klucz. Wklej go jeszcze raz.', 'That does not look like a whole key. Paste it again.'); paint(); return; }
        keyNote = t('Zapisywanie…', 'Saving…'); paint();
        LLM.saveKey(key).then(ok => {
          if (!ok) { keyNote = t('Nie udało się zapisać klucza.', 'The key could not be saved.'); paint(); return; }
          keyNote = ''; pickApi = false; remember('tokenharbor');
          return LLM.choose('tokenharbor').then(paint, paint);
        });
      }
    });
    // A model is required: probe the server once at load and switch on when a source answers (file:// and a server without a source stay quiet).
    let source = null;
    source = SETTINGS.get('llmSource');
    if (source !== 'off' && /^https?:$/.test(location.protocol)) LLM.enable(true).then(st => {
      // The source picked last time wins over the server's default, when the server still offers it.
      const want = (st.choices || []).find(c => c.name === source && c.configured === 'yes');
      return want && st.active !== want.name ? LLM.choose(want.name) : st;
    }).then(paint, paint);
  }
  if (LLM.onChange) LLM.onChange(paint);
  BUS.on('model.failed', () => { slipped++; tray(); });
  BUS.on('line.added', e => { if (slipped && e.source === 'reply.model') { slipped = 0; tray(); } });
  BUS.on('session.reset', () => { slipped = 0; tray(); });
  return { rows, paint, tray, bootText, text };
})();

/* First-run setup of a new game (game-model 14a): "Model" (what answers for the people), then "Name".
 * SetupScreen.run(done) shows the steps in #overlay and calls done() when the player has continued. Skipped under window.QUICK_BOOT / SKIP_SETUP. */
const SetupScreen = (() => {
  const t = L;   // the one two-language helper (state.js)
  const OFF = 'off';
  const web = () => typeof location !== 'undefined' && /^https?:$/.test(location.protocol);   // browser API: not there in a headless game
  const get = () => SETTINGS.get('llmSource');
  const put = v => SETTINGS.set('llmSource', v);
  const clean = s => String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24);
  const WHY = {
    ready: () => t('Gotowy', 'Ready'), no_key: () => t('Brak klucza', 'No key'), binary_not_found: () => t('Nie znaleziono programu', 'Program not found'),
    no_model: () => t('Brak modelu', 'No model'), port_busy: () => t('Port zajęty', 'Port busy')
  };
  const whyText = w => (WHY[w] ? WHY[w]() : t('Niedostępny', 'Unavailable'));
  async function probe() {
    if (!web()) return null;
    try {
      const h = await fetch('/api/health', { signal: AbortSignal.timeout(1500), cache: 'no-store' });
      if (!h.ok) return null;
      const r = await fetch('/api/providers', { signal: AbortSignal.timeout(1500), cache: 'no-store' });
      return r.ok ? await r.json() : [];
    } catch { return null; }
  }
  const box = id => OS.dialog.open('screen', { id, draw() {} });   // the overlay, as the screen 'setup' or 'name'
  // The server names the sources in Polish; the game language decides what the player reads.
  const NAMES = { tokenharbor: () => t('API (klucz)', 'API (key)'), local: () => t('Model lokalny', 'Local model'), stub: () => t('Silnik testowy', 'Test engine') };
  const provName = p => (p && NAMES[p.id] ? NAMES[p.id]() : (p && p.label) || (p && p.id) || '');
  const label = (list, id) => id === OFF || !list ? t('Offline (bez modelu)', 'Offline (no model)') : provName(list.find(p => p.id === id) || { id });

  function modelStep(list, done) {
    const o = box('setup');
    let pick = list && list.some(p => p.id === get() && p.ready) ? get() : get() === OFF || !list ? OFF : (list.find(p => p.ready) || {}).id || OFF;
    const notes = {};
    const draw = () => {
      const rows = (list || []).map(p => `<div class="set-sec" data-src="${p.id}"><div class="set-grid">
        <label class="set-l"><input type="radio" name="srcPick" value="${p.id}"${pick === p.id ? ' checked' : ''}${p.ready ? '' : ' disabled'}> ${escPlain(provName(p))}</label>
        <div class="set-c"><span class="set-out" data-why="${p.why}">${whyText(p.why)}</span>
          ${p.ready ? `<button type="button" data-setup="test" data-id="${p.id}">${t('Test', 'Test')}</button>` : ''}
          ${p.needsKey && !p.ready ? `<input type="password" data-key autocomplete="off" spellcheck="false" maxlength="200" aria-label="${t('Klucz API', 'API key')}"> <button type="button" data-setup="key" data-id="${p.id}">${t('Zapisz klucz', 'Save key')}</button>` : ''}
          <div class="set-hint">${escPlain(notes[p.id] || '')}</div></div></div></div>`).join('');
      o.innerHTML = `<div class="launcher ce-settings" id="setupModel"><div class="set-form"><h2>${t('Model', 'Model')}</h2>
        <p class="set-hint" style="display:block">${t('Co odpowiada za ludzi w grze. Offline zawsze działa: odpowiadają gotowe teksty.', 'What answers for the people in the game. Offline always works: scripted text answers.')}</p>
        ${list ? rows : `<p class="set-out">${t('Nie widzę serwera gry. Żeby użyć modelu, uruchom go poleceniem: npm start', 'The game server is not running. To use a model, start it with: npm start')}</p>`}
        <div class="set-sec"><div class="set-grid"><label class="set-l"><input type="radio" name="srcPick" value="${OFF}"${pick === OFF ? ' checked' : ''}> ${t('Offline (bez modelu)', 'Offline (no model)')}</label><div class="set-c"></div></div></div>
        <div class="set-c"><button type="button" class="classic" data-setup="next">${t('Dalej', 'Continue')}</button></div></div></div>`;
    };
    draw();
    o.onclick = async e => {
      const b = e.target.closest && e.target.closest('[data-setup]');
      if (!b) return;
      const id = b.dataset.id, kind = b.dataset.setup;
      if (kind === 'next') {
        o.onclick = null;
        if (pick === OFF) { put(OFF); LLM.enable(false); }
        else { put(pick); await LLM.choose(pick); }
        return done(pick);
      }
      const row = b.closest('[data-src]'), hint = row.querySelector('.set-hint');
      if (kind === 'test') {
        hint.textContent = t('Sprawdzanie…', 'Testing…');
        let r;
        try { await LLM.choose(id); r = await LLM.testEngine(); } catch { r = { ok: false }; }
        notes[id] = r && r.ok ? `${r.ms} ms · ` + (r.valid ? t('poprawna odpowiedź', 'valid reply') : t('odpowiedź odrzucona przez grę', 'reply rejected by the game')) : t('Nie odpowiada. Sprawdź, czy jesteś zalogowany.', 'No answer. Check that you are logged in.');
        hint.textContent = notes[id];
      } else if (kind === 'key') {
        const input = row.querySelector('[data-key]'), key = input ? input.value.trim() : '';
        if (input) input.value = '';
        if (!/^[A-Za-z0-9_\-.]{16,200}$/.test(key)) { notes[id] = t('To nie wygląda na cały klucz.', 'That does not look like a whole key.'); hint.textContent = notes[id]; return; }
        const ok = await LLM.saveKey(key);
        notes[id] = ok ? '' : t('Nie udało się zapisać klucza.', 'The key could not be saved.');
        if (ok) { list = (await probe()) || list; pick = id; }
        draw();
      }
    };
    o.onchange = e => { if (e.target && e.target.name === 'srcPick') pick = e.target.value; };
  }

  function nameStep(list, back, done) {
    const o = box('name');
    const lang = () => (SETTINGS.get('region') === 'PL' ? 'pl' : 'en');
    const src = get(), current = src && src !== OFF ? label(list, src) : t('Offline (bez modelu)', 'Offline (no model)');
    o.innerHTML = `<div class="launcher ce-settings" id="setupName"><div class="set-form"><h2>${t('Jak się nazywasz?', 'What is your name?')}</h2>
      <p class="set-hint" style="display:block">${t('Tak będą nazywać cię ludzie w mieście.', 'This is what people in town will call you.')}</p>
      <div class="set-c"><input id="setupNameInput" type="text" maxlength="24" autocomplete="off" spellcheck="false" aria-label="${t('Imię', 'Name')}" value="${escPlain(SETTINGS.get('playerName'))}">
        <button type="button" data-setup="roll">${t('Losuj', 'Roll')}</button></div>
      <p class="set-out" id="setupModelNote">${t('Model', 'Model')}: ${escPlain(current)} · <button type="button" class="classic" data-setup="change">${t('Zmień', 'Change')}</button></p>
      <div class="set-c"><button type="button" class="classic" data-setup="next">${t('Dalej', 'Continue')}</button></div></div></div>`;
    const input = o.querySelector('#setupNameInput');
    o.onclick = e => {
      const b = e.target.closest && e.target.closest('[data-setup]');
      if (!b) return;
      if (b.dataset.setup === 'roll') { input.value = pickName(lang()); }
      else if (b.dataset.setup === 'change') { o.onclick = null; back(); }
      else if (b.dataset.setup === 'next') { o.onclick = null; SETTINGS.set('playerName', clean(input.value) || 'Artur'); done(); }
    };
    input.onkeydown = e => { if (e.key === 'Enter') o.querySelector('[data-setup="next"]').click(); };
  }

  async function run(done) {
    const skip = typeof window !== 'undefined' && (window.QUICK_BOOT || window.SKIP_SETUP);   // browser API: not there in a headless game
    if (skip || typeof document === 'undefined') return done();   // browser API: not there in a headless game
    const list = await probe();
    const saved = get(), skipModel = saved === OFF || (list && saved && list.some(p => p.id === saved && p.ready));
    const model = () => modelStep(list, () => nameStep(list, model, done));
    if (skipModel) nameStep(list, model, done); else model();
  }
  return { run, probe };
})();
