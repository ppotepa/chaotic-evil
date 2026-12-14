/* The Settings screen: one form, a two-column grid (label | control), sections Language, Play, Sound, Engine, Tutorial.
 * The rows of Language, Play and Sound are drawn from the table SETTINGS (kernel/settings.js: key, kind, values, words); a change goes through
 * SETTINGS.set and the watchers here and in shell/mixer.js do what the change needs (the text scale, the reply speed, a redraw, the sound).
 * Engine rows come from llm-settings.js (LLMSettings.rows). The sound panel is MIXER (shell/mixer.js).
 *   settingsScreen() opens the screen   settingsBack() leaves it (to the desktop when it was opened from a game, else the menu)
 *   changeLanguage(region) switches the language   SettingsScreen.apply() puts the saved preferences to work (page load, new game, continue) */
const SettingsScreen = (() => {
  const SPEEDS = { real: 1, fast: 20 };
  const SIZES = SETTINGS.SIZES;
  const EGO = SETTINGS.row('egoFx').values;
  let fromGame = false;

  /** Put the saved preferences to work (page load, new game, continue). Never throws. */
  function apply() {
    try {
      PRESENCE.speed = SPEEDS[SETTINGS.get('replySpeed')];
      const frame = document.querySelector('.frame');
      if (frame) frame.style.setProperty('--text-scale', String(SETTINGS.get('textSize') / 100));
    } catch { /* preferences are cosmetic */ }
  }

  const sel = (id, value, options) => `<select id="${id}">${options.map(([v, label]) => `<option value="${v}"${String(v) === String(value) ? ' selected' : ''}>${label}</option>`).join('')}</select>`;
  const check = (id, on, label) => `<label class="set-check"><input id="${id}" type="checkbox" ${on ? 'checked' : ''}> ${label}</label>`;
  const words = pair => L(pair[0], pair[1]);
  const inSection = name => SETTINGS.rows().filter(r => r.ui && r.ui.section === name && r.ui.id && r.ui.label);
  // One row of the Play grid: a list for a choice, a check box for a switch.
  function playRow(r) {
    const u = r.ui, value = SETTINGS.get(r.key);
    if (r.kind === 'bool') return `<span class="set-l">${words(u.label)}</span>
          <div class="set-c">${check(u.id, value, words(u.text))}</div>`;
    const options = u.options ? u.options.map(([v, label]) => [v, words(label)]) : r.values.map(v => [v, v + '%']);
    return `<label class="set-l" for="${u.id}">${words(u.label)}</label>
          <div class="set-c">${sel(u.id, value, options)}</div>`;
  }
  function languageButtons() {
    const current = SETTINGS.get('region') === 'PL' ? 'PL' : 'US';
    return SETTINGS.row('region').ui.options.map(([v, label]) => `<button type="button" data-act="language" data-lang="${v}" class="${v === current ? 'selected' : ''}" aria-pressed="${v === current}">${words(label)}</button>`).join('\n            ');
  }

  function render() {
    if (!OS.dialog.isOpen('settings')) fromGame = !OS.dialog.onOverlay();
    hideTutorial(); $('#startMenu').classList.add('hidden'); $('#timeMenu').classList.add('hidden');
    OS.dialog.open('screen', { id: 'settings', content: `<div class="launcher ce-settings"><form class="set-form" onsubmit="return false">
      <h2>${L('Ustawienia', 'Settings')}</h2>
      <section class="set-sec"><h3>${L('Język', 'Language')}</h3>
        <div class="set-grid"><span class="set-l">${L('Język i region', 'Language and region')}</span>
          <div class="set-c main-language">
            ${languageButtons()}
          </div></div></section>
      <section class="set-sec"><h3>${L('Rozgrywka', 'Play')}</h3>
        <div class="set-grid">
          ${inSection('play').map(playRow).join('\n          ')}
        </div></section>
      <section class="set-sec"><h3>${L('Dźwięk', 'Sound')}</h3>
        <div class="mixer">
          <div class="mix-head">
            <label><input id="${SETTINGS.row('sound').ui.id}" type="checkbox" ${SETTINGS.get('sound') ? 'checked' : ''}> ${L('Dźwięk', 'Sound')}</label>
            <small>${L('Głos EGO po angielsku', 'English EGO voice')}</small>
          </div>
          ${MIXER.row('music', L('Muzyka', 'Music'))}
          ${MIXER.row('desktop', L('Pulpit', 'Desktop'))}
          ${MIXER.row('voice', L('Głos EGO', 'EGO voice'))}
        </div></section>
      <details class="set-adv"><summary>${L('Zaawansowane', 'Advanced')}</summary>
      <section class="set-sec"><h3>${L('Silnik rozmów', 'Conversation engine')}</h3>
        <div class="set-grid">${LLMSettings.rows()}</div></section></details>
      ${state.started && !DEMO_HIDE ? `<section class="set-sec"><h3>${L('Samouczek', 'Tutorial')}</h3>
        <div class="set-grid"><span class="set-l">${L('Samouczek', 'Tutorial')}</span><div class="set-c"><button type="button" data-act="tutorial-restart">${L('Uruchom samouczek', 'Replay tutorial')}</button></div></div></section>` : ''}
      ${!storageOK ? `<div class="launcher-note">${L('Uwaga: zapis niedostępny.', 'Warning: save unavailable.')}</div>` : ''}
      <div class="settings-actions"><button type="button" data-act="settings-back">${L('Wróć', 'Back')} ↩</button></div>
    </form></div>` });
    MIXER.update();
    LLMSettings.paint();
  }

  const back = () => { if (fromGame) enterDesktop(); else launcher(); };

  // A control of the window names its row by its id; the value goes through the table.
  document.addEventListener('change', e => {
    const id = e.target && e.target.id;
    const r = id && SETTINGS.rows().find(x => x.ui && x.ui.id === id);
    if (r) SETTINGS.set(r.key, r.kind === 'bool' ? e.target.checked : e.target.value);
  });
  SETTINGS.onChange(key => {
    if (key === 'replySpeed' || key === 'textSize') apply();
    if (SETTINGS.redraws(key)) OS.refresh('all');
  });
  apply();
  return { render, back, apply, SPEEDS, SIZES, EGO };
})();
function settingsScreen() { SettingsScreen.render(); }
function settingsBack() { SettingsScreen.back(); }
function changeLanguage(region) {
  if (!SETTINGS.row('region').values.includes(region) || SETTINGS.get('region') === region) return;
  SETTINGS.set('region', region);   // saves, and the watcher above repaints the desktop
  if (OS.dialog.isOpen('settings')) settingsScreen(); else if (OS.dialog.isOpen('menu')) launcher(); else queueTutorial();
}
