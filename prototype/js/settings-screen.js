/* The Settings screen: one form, a two-column grid (label | control), sections Engine, Language, Play, Sound, Tutorial.
 * Engine rows come from llm-settings.js (LLMSettings.rows). Play preferences live in state (replySpeed, textSize, egoFx, hints.mode; saved with the game).
 * The sound panel is the one in tutorial-settings.js (mixerRow / updateMixer). Globals used: state, save, L, pl, $, PRESENCE, storageOK. */
const SettingsScreen = (() => {
  const SPEEDS = { real: 1, fast: 20 };
  const SIZES = [100, 115, 130];
  const EGO = ['full', 'reduced', 'off'];

  /** Put the saved preferences to work (page load, new game, continue). Never throws. */
  function apply() {
    try {
      if (typeof state !== 'object' || !state) return;
      if (typeof PRESENCE !== 'undefined') PRESENCE.speed = state.replySpeed === 'fast' ? SPEEDS.fast : SPEEDS.real;
      const frame = document.querySelector('.frame');
      if (frame) frame.style.setProperty('--text-scale', String((SIZES.includes(state.textSize) ? state.textSize : 100) / 100));
    } catch { /* preferences are cosmetic */ }
  }

  const sel = (id, value, options) => `<select id="${id}">${options.map(([v, label]) => `<option value="${v}"${String(v) === String(value) ? ' selected' : ''}>${label}</option>`).join('')}</select>`;
  const check = (id, on, label) => `<label class="set-check"><input id="${id}" type="checkbox" ${on ? 'checked' : ''}> ${label}</label>`;

  function render() {
    const o = $('#overlay');
    if (!o.querySelector('.ce-settings')) settingsFromGame = o.classList.contains('hidden');
    $('.frame').inert = true;
    hideTutorial(); $('#startMenu').classList.add('hidden'); $('#timeMenu').classList.add('hidden');
    o.classList.remove('hidden');
    const speed = state.replySpeed === 'fast' ? 'fast' : 'real';
    const size = SIZES.includes(state.textSize) ? state.textSize : 100;
    const ego = EGO.includes(state.egoFx) ? state.egoFx : 'full';
    o.innerHTML = `<div class="launcher ce-settings"><form class="set-form" onsubmit="return false">
      <h2>${L('Ustawienia', 'Settings')}</h2>
      <section class="set-sec"><h3>${L('Język', 'Language')}</h3>
        <div class="set-grid"><span class="set-l">${L('Język i region', 'Language and region')}</span>
          <div class="set-c main-language">
            <button type="button" data-act="language" data-lang="PL" class="${pl() ? 'selected' : ''}" aria-pressed="${pl()}">PL</button>
            <button type="button" data-act="language" data-lang="US" class="${!pl() ? 'selected' : ''}" aria-pressed="${!pl()}">EN</button>
          </div></div></section>
      <section class="set-sec"><h3>${L('Rozgrywka', 'Play')}</h3>
        <div class="set-grid">
          <label class="set-l" for="replySpeed">${L('Szybkość odpowiedzi', 'Reply speed')}</label>
          <div class="set-c">${sel('replySpeed', speed, [['real', L('Realistyczne', 'Realistic')], ['fast', L('Szybkie ×20', 'Fast ×20')]])}</div>
          <label class="set-l" for="textSize">${L('Rozmiar tekstu', 'Text size')}</label>
          <div class="set-c">${sel('textSize', size, SIZES.map(v => [v, v + '%']))}</div>
          <label class="set-l" for="egoFx">${L('Nakładki EGO', 'EGO overlays')}</label>
          <div class="set-c">${sel('egoFx', ego, [['full', L('Pełne', 'Full')], ['reduced', L('Ograniczone', 'Reduced')], ['off', L('Wyłączone', 'Off')]])}</div>
          <label class="set-l" for="hintsMode">${L('Podpowiedzi', 'Hints')}</label>
          <div class="set-c">${sel('hintsMode', typeof HINTS !== 'undefined' ? HINTS.mode(state) : 'on', [['on', L('Włączone', 'On')], ['rare', L('Rzadko', 'Rare')], ['off', L('Wyłączone', 'Off')]])}</div>
          <span class="set-l">${L('Autopilot EGO', 'EGO autopilot')}</span>
          <div class="set-c">${check('autopilotSetting', state.settings && state.settings.autopilot, L('EGO sam wykonuje swoje podpowiedzi po 2 sekundach', 'EGO carries out its own hints after 2 seconds'))}</div>
          <span class="set-l">${L('Początek gry', 'Start of a game')}</span>
          <div class="set-c">${check('introSetting', state.intro, L('Intro i logowanie przy nowej grze', 'Intro and login on new game'))}</div>
          <span class="set-l">${L('Animacje', 'Animations')}</span>
          <div class="set-c">${check('fxSetting', state.fx, L('Animacje arcade', 'Arcade animations'))}</div>
        </div></section>
      <section class="set-sec"><h3>${L('Dźwięk', 'Sound')}</h3>
        <div class="mixer">
          <div class="mix-head">
            <label><input id="soundSetting" type="checkbox" ${state.sound ? 'checked' : ''}> ${L('Dźwięk', 'Sound')}</label>
            <small>${L('Głos EGO po angielsku', 'English EGO voice')}</small>
          </div>
          ${mixerRow('music', L('Muzyka', 'Music'))}
          ${mixerRow('desktop', L('Pulpit', 'Desktop'))}
          ${mixerRow('voice', L('Głos EGO', 'EGO voice'))}
        </div></section>
      <details class="set-adv"><summary>${L('Zaawansowane', 'Advanced')}</summary>
      <section class="set-sec"><h3>${L('Silnik rozmów', 'Conversation engine')}</h3>
        <div class="set-grid">${typeof LLMSettings !== 'undefined' ? LLMSettings.rows() : ''}</div></section></details>
      ${state.started && !DEMO_HIDE ? `<section class="set-sec"><h3>${L('Samouczek', 'Tutorial')}</h3>
        <div class="set-grid"><span class="set-l">${L('Samouczek', 'Tutorial')}</span><div class="set-c"><button type="button" data-act="tutorial-restart">${L('Uruchom samouczek', 'Replay tutorial')}</button></div></div></section>` : ''}
      ${!storageOK ? `<div class="launcher-note">${L('Uwaga: zapis niedostępny.', 'Warning: save unavailable.')}</div>` : ''}
      <div class="settings-actions"><button type="button" data-act="settings-back">${L('Wróć', 'Back')} ↩</button></div>
    </form></div>`;
    updateMixer();
    if (typeof LLMSettings !== 'undefined') LLMSettings.paint();
  }

  document.addEventListener('change', e => {
    const id = e.target && e.target.id;
    if (id === 'replySpeed') state.replySpeed = e.target.value === 'fast' ? 'fast' : 'real';
    else if (id === 'textSize') state.textSize = SIZES.includes(Number(e.target.value)) ? Number(e.target.value) : 100;
    else if (id === 'egoFx') state.egoFx = EGO.includes(e.target.value) ? e.target.value : 'full';
    else if (id === 'autopilotSetting') { (state.settings = state.settings || {}).autopilot = !!e.target.checked; }
    else if (id === 'hintsMode') { if (typeof HINTS !== 'undefined') HINTS.setMode(state, e.target.value); }
    else return;
    apply(); save();
  });
  apply();
  return { render, apply, SPEEDS, SIZES, EGO };
})();
