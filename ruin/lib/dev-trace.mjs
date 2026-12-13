// In-memory ring of recent model calls for the dev panel (RUIN_DEV=1 only). Holds the prompt the
// provider saw and its raw answer; never keys or headers (those never reach provider.complete args).
export function createTrace(size = 60) {
  const items = [];
  let seq = 0;
  return {
    push(entry) {
      items.push({ seq: ++seq, ts: new Date().toISOString(), ...entry });
      if (items.length > size) items.splice(0, items.length - size);
    },
    since(n = 0) { return { seq, items: items.filter(i => i.seq > n) }; }
  };
}
