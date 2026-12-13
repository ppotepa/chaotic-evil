// Compact node:test reporter: prints only failures (name, file, first lines of the error) and one
// totals line. Use `npm test`; `npm run test:verbose` keeps the full spec output.
export default async function* summary(source) {
  const totals = { pass: 0, fail: 0, skip: 0, todo: 0 };
  const failures = [];
  const started = Date.now();
  for await (const event of source) {
    if (event.type !== 'test:pass' && event.type !== 'test:fail') continue;
    const d = event.data;
    if (d.details?.type === 'suite') continue;
    if (event.type === 'test:fail') {
      totals.fail++;
      const err = d.details?.error;
      const cause = err?.cause ?? err;
      const text = String(cause?.message ?? cause ?? 'failed').split('\n').slice(0, 6).join('\n    ');
      failures.push(`✖ ${d.name}\n    ${d.file ?? ''}${d.line ? ':' + d.line : ''}\n    ${text}`);
    } else if (d.skip) totals.skip++;
    else if (d.todo) totals.todo++;
    else totals.pass++;
  }
  if (failures.length) yield failures.join('\n') + '\n';
  const ms = Date.now() - started;
  yield `tests ${totals.pass + totals.fail + totals.skip + totals.todo} · pass ${totals.pass} · fail ${totals.fail} · skip ${totals.skip} · ${ms} ms\n`;
}
