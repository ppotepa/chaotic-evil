// Only the game tab goes offline. The test runner still talks to Chrome over loopback.
export async function goOffline(send) {
  for (const [command, params] of [
    ['Network.enable', {}],
    ['Network.setBlockedURLs', { urls: ['http://*', 'https://*', 'ws://*', 'wss://*'] }],
    ['Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 }]
  ]) {
    const result = await send(command, params);
    if (result.error) throw new Error('Could not isolate demo tab: ' + result.error.message);
  }
}

export async function checkOffline(js) {
  const ok = await js(`(() => {
    const status = LLM.status();
    return location.protocol === 'file:' && !navigator.onLine && !status.enabled && status.calls === 0;
  })()`);
  if (!ok) throw new Error('Expected a local offline game with zero model calls');
}
