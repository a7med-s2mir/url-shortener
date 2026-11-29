const test = require('node:test');
const assert = require('node:assert');
const createApp = require('../app');

let server, base;
test.before(async () => { await new Promise(r => { server = createApp().listen(0, r); }); base = 'http://127.0.0.1:' + server.address().port; });
test.after(() => server.close());
const post = (b) => fetch(base + '/api/shorten', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });

test('creates a short link and redirects', async () => {
  const r = await post({ url: 'https://example.com/a' });
  assert.equal(r.status, 201);
  const j = await r.json();
  assert.match(j.code, /^[A-Za-z0-9]{6}$/);
  const g = await fetch(base + '/' + j.code, { redirect: 'manual' });
  assert.equal(g.status, 302); assert.equal(g.headers.get('location'), 'https://example.com/a');
  const info = await (await fetch(base + '/api/links/' + j.code)).json();
  assert.equal(info.clicks, 1);
});
test('rejects bad urls', async () => {
  for (const url of ['', 'not a url', 'javascript:alert(1)', 'ftp://x.com', 123]) assert.equal((await post({ url })).status, 400);
});
test('custom alias and duplicates', async () => {
  assert.equal((await post({ url: 'https://a.com', alias: 'my-link' })).status, 201);
  assert.equal((await post({ url: 'https://b.com', alias: 'my-link' })).status, 409);
  assert.equal((await post({ url: 'https://b.com', alias: 'x' })).status, 400);
});
test('unknown code is 404', async () => assert.equal((await fetch(base + '/nope123')).status, 404));
test('invalid json is 400', async () => {
  const r = await fetch(base + '/api/shorten', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad' });
  assert.equal(r.status, 400);
});
