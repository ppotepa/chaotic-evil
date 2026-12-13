// Included only in the hosted edition with a configured provider. Consent and
// the two-turn context are scoped to this tab, never reconstructed from saves.
if (location.protocol === 'https:' || location.protocol === 'http:') {
  let enabled = false, history = [], active = null;
  marekChat = {
    get enabled() { return enabled },
    setEnabled(value) {
      active?.abort();
      history = [];
      enabled = value;
    },
    async ask(message) {
      if (!enabled || message.length > 500 || /[<>@]|https?:\/\/|(?:\d[ -]?){7}|thk_live_|oc_sk_/i.test(message)) return null;
      const controller = new AbortController();
      active = controller;
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const result = await fetch('/api/npc-dialogue', {
          method:'POST', credentials:'omit', redirect:'error', signal:controller.signal,
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({
            actor:'adam', region:state.region, day:state.day, message, history,
            handover:!!peerTopic('adam','handover')
          })
        });
        if (!result.ok) return null;
        const {reply} = await result.json();
        if (controller.signal.aborted || typeof reply !== 'string' || !reply.trim() || reply.length > 240) return null;
        history = [...history, {it:message,reply}].slice(-2);
        return reply;
      } catch {
        return null;
      } finally {
        clearTimeout(timeout);
        if (active === controller) active = null;
      }
    }
  };
}
