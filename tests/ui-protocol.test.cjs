// app://ui serves the screen from dist/ (desktop/ui-protocol.cjs): only dist's own files, by GET or HEAD, with a
// content type a module script, a worker and wasm are accepted with; nothing outside dist and no hidden file.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { uiUrl, isUiPage, uiResponse, printPage } = require('../desktop/ui-protocol.cjs');

const req = (url, method = 'GET') => ({ url, method });

test('pages of the screen and what counts as one', () => {
  assert.equal(uiUrl(), 'app://ui/index.html');
  assert.equal(uiUrl('index.html', { notebookWindow: '1', vault: 'a b', paper: '' }), 'app://ui/index.html?notebookWindow=1&vault=a+b&paper=');
  assert.equal(uiUrl('fonts/files/noto sans.woff2'), 'app://ui/fonts/files/noto%20sans.woff2');
  assert.ok(isUiPage('app://ui/index.html'));
  assert.ok(isUiPage('app://ui/index.html?viewWindow=original&page=2'));
  for (const other of ['app://ui/other.html', 'app://pdf/index.html', 'file:///x/dist/index.html', 'https://ui/index.html', 'app://ui.evil/index.html', 'not a url'])
    assert.equal(isUiPage(other), false, other);
});

test('dist files with their types; nothing else', async () => {
  const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'ui-protocol-')), dist = path.join(outside, 'dist');
  await fs.mkdir(path.join(dist, 'pdfjs', 'wasm'), { recursive: true });
  await fs.writeFile(path.join(dist, 'index.html'), '<!doctype html><p>screen</p>');
  await fs.writeFile(path.join(dist, 'pdfjs', 'pdf.worker.mjs'), 'export {}');
  await fs.writeFile(path.join(dist, 'pdfjs', 'wasm', 'openjpeg.wasm'), Buffer.from([0, 97, 115, 109]));
  await fs.writeFile(path.join(dist, '.dev-reload.json'), '{}');
  await fs.writeFile(path.join(outside, 'secret.txt'), 'secret');
  const get = (address, method) => uiResponse(req(address, method), { dist });

  let res = await get('app://ui/index.html');
  assert.equal(res.status, 200); assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff'); assert.equal(await res.text(), '<!doctype html><p>screen</p>');
  assert.equal(await (await get('app://ui/')).text(), '<!doctype html><p>screen</p>', 'the root is the screen');
  assert.equal((await get('app://ui/pdfjs/pdf.worker.mjs')).headers.get('content-type'), 'text/javascript; charset=utf-8');
  assert.equal((await get('app://ui/pdfjs/wasm/openjpeg.wasm')).headers.get('content-type'), 'application/wasm');
  res = await get('app://ui/index.html', 'HEAD'); assert.equal(res.status, 200); assert.equal(await res.text(), '');
  assert.equal((await get('app://ui/index.html', 'POST')).status, 404);
  for (const address of ['app://ui/../secret.txt', 'app://ui/%2e%2e/secret.txt', 'app://ui/pdfjs/%2e%2e/%2e%2e/secret.txt', 'app://ui/..%2fsecret.txt',
    'app://ui/pdfjs%5c..%5c..%5csecret.txt', 'app://ui/.dev-reload.json', 'app://ui/pdfjs', 'app://ui/missing.js', 'app://ui/%E0%A4%A.js', 'app://ui/C:%2fWindows%2fwin.ini'])
    assert.equal((await get(address)).status, 404, address);
  assert.equal((await get('app://ui/blank')).status, 200);
  await fs.rm(outside, { recursive: true, force: true });
});

test('a page held for printing is served until it is let go', async () => {
  const page = printPage('<!doctype html><p>print me</p>');
  assert.match(page.url, /^app:\/\/ui\/print\/[0-9a-f]{32}$/);
  const res = await uiResponse(req(page.url));
  assert.equal(res.status, 200); assert.equal(await res.text(), '<!doctype html><p>print me</p>');
  assert.equal((await uiResponse(req('app://ui/print/' + '0'.repeat(32)))).status, 404, 'another token');
  page.done();
  assert.equal((await uiResponse(req(page.url))).status, 404, 'gone once printed');
});
