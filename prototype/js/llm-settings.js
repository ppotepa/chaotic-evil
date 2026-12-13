/* Settings row for the opt-in model-written replies (browser only; tutorial-settings.js calls LLMSettings.row() when present). Neutral status line, no HUD, no toasts.
 * On by default whenever the local server has a model (the calls are recorded as training data for the future offline model,
 * docs/run-local.md "Dataset"); turning it off is remembered in localStorage ('ce.llm' = 'off'). Needs llm-client.js (LLM) and L() from ui.js. */
const LLMSettings = (() => {
  const lang = () => (typeof L === 'function' ? L : (pl, en) => en);
  const text = st => {
    const t = lang();
    if (!st.probed) return t('Sprawdzanie serwera lokalnego…', 'Checking the local server…');
    if (!st.available) return t('Niedostępne: brak serwera lokalnego lub modelu.', 'Unavailable: no local server or model.');
    if (!st.enabled) return t('Wyłączone. Postacie odpowiadają z gotowych tekstów.', 'Off. Characters use scripted text.');
    if (st.cooling) return t('Model chwilowo wstrzymany, gra korzysta z gotowych tekstów.', 'Model paused for a while, the game uses scripted text.');
    return t('Włączone w tej karcie.', 'On in this tab.');
  };
  function paint() {
    const el = document.getElementById('llmStatus'), box = document.getElementById('llmSetting');
    if (!el || !box || typeof LLM === 'undefined') return;
    const st = LLM.status();
    el.textContent = text(st);
    box.checked = st.enabled;
    box.disabled = st.probed && !st.available;
  }
  /** HTML of one option row. Starts the one-time health probe; the status line fills in when it answers. */
  function row() {
    if (typeof LLM === 'undefined') return '';
    const t = lang(), st = LLM.status();
    if (!st.probed) LLM.probe().then(paint, paint);
    return `<div class="online-chat" id="llmRow">
      <label class="settings"><input id="llmSetting" type="checkbox" aria-describedby="llmStatus" ${st.enabled ? 'checked' : ''}${st.probed && !st.available ? ' disabled' : ''}>
        ${t('Odpowiedzi postaci pisane przez model (lokalny serwer)', 'Model-written character replies (local server)')}</label>
      <div id="llmStatus" role="status">${text(st)}</div>
    </div>`;
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('change', e => {
      if (!e.target || e.target.id !== 'llmSetting' || typeof LLM === 'undefined') return;
      try { e.target.checked ? localStorage.removeItem('ce.llm') : localStorage.setItem('ce.llm', 'off'); } catch {}
      LLM.enable(e.target.checked).then(paint, paint);
    });
    // Default on: probe the server once at load and enable when a model answers (file:// and a server without a model stay off quietly).
    let off = false;
    try { off = localStorage.getItem('ce.llm') === 'off'; } catch {}
    if (typeof LLM !== 'undefined' && !off && /^https?:$/.test(location.protocol)) LLM.enable(true).then(paint, paint);
  }
  return { row, paint };
})();
