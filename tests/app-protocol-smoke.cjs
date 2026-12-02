// End-to-end check in the real Electron app (APP_TEST_SOURCE=1 runs the source): the screen runs on app://ui
// (desktop/ui-protocol.cjs), not file://. A script or a fetch reaching for another file on the computer is refused
// (on file:// the page's own origin was every file), and the screen's settings kept by 1.1.8 under file:// are
// carried over once, without overwriting what the new origin already has.
const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const appName = require('../core/app-name.cjs');
const root = path.resolve(__dirname, '..');
(async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), `${appName.id}-app-protocol-`)), profile = path.join(temp, 'profile');
  const elsewhere = path.join(temp, 'elsewhere'); await fs.mkdir(elsewhere);
  await fs.writeFile(path.join(elsewhere, 'planted.js'), 'window.planted=true;');
  await fs.writeFile(path.join(elsewhere, 'secret.txt'), 'secret');
  await fs.writeFile(path.join(elsewhere, 'old.html'), '<!doctype html><title></title>');
  const executable = require('./app-executable.cjs')(root);
  const launch = async () => {
    const app = await electron.launch({ executablePath: executable, args: [...(process.env.APP_TEST_SOURCE === '1' ? [root] : []), '--no-sandbox', '--ozone-platform=headless', '--disable-gpu', `--user-data-dir=${profile}`], timeout: 20000 });
    const p = await app.firstWindow(); p.setDefaultTimeout(20000);
    p.on('pageerror', e => { console.error(e); process.exitCode = 1; });
    await p.waitForFunction(() => document.querySelector('#app')?.children.length > 0);
    return { app, p };
  };
  let app;
  try {
    let p;
    ({ app, p } = await launch());
    assert.equal(await p.evaluate(() => location.href), 'app://ui/index.html');
    const probe = await p.evaluate(async ({ planted, secret }) => {
      const out = {};
      await new Promise(done => { const s = document.createElement('script'); s.src = 'file://' + planted; s.onload = s.onerror = done; document.head.append(s); setTimeout(done, 2000); });
      out.planted = window.planted === true;
      const tryFetch = async url => { try { const res = await fetch(url); return res.status; } catch { return 'refused'; } };
      out.secret = await tryFetch('file://' + secret);
      out.system = await tryFetch('file:///etc/hostname');
      out.climb = await tryFetch('app://ui/%2e%2e/package.json');
      out.worker = (await fetch('pdfjs/pdf.worker.mjs')).headers.get('content-type');
      return out;
    }, { planted: path.join(elsewhere, 'planted.js'), secret: path.join(elsewhere, 'secret.txt') });
    assert.deepEqual(probe, { planted: false, secret: 'refused', system: 'refused', climb: 404, worker: 'text/javascript; charset=utf-8' });
    // The settings file says the move was made; the new origin already holds a value of its own.
    const settings = path.join(profile, 'settings.json');
    assert.equal(JSON.parse(await fs.readFile(settings, 'utf8')).screenOrigin, 'app');
    await p.evaluate(() => localStorage.setItem('app-memo-sort', 'custom'));
    // What 1.1.8 left under file:// (one storage for every file:// page).
    await app.evaluate(async ({ BrowserWindow }, page) => {
      const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true } });
      await w.loadFile(page);
      await w.webContents.executeJavaScript(`localStorage.setItem('app-theme','dark');localStorage.setItem('app-memo-sort','title');localStorage.setItem('app-view-tree','0');localStorage.setItem('app-note-view','한국어 값')`);
      await new Promise(done => { w.once('closed', done); w.close(); });
    }, path.join(elsewhere, 'old.html'));
    await app.close(); app = null;
    // An install upgraded from 1.1.8: the settings file has no screenOrigin yet.
    const { screenOrigin: _moved, ...before } = JSON.parse(await fs.readFile(settings, 'utf8'));
    await fs.writeFile(settings, JSON.stringify(before));
    ({ app, p } = await launch());
    const kept = await p.evaluate(() => ['app-theme', 'app-memo-sort', 'app-view-tree', 'app-note-view'].map(key => localStorage.getItem(key)));
    assert.deepEqual(kept, ['dark', 'custom', '0', '한국어 값'], 'carried over, without overwriting the new origin\'s own value');
    assert.ok(await p.evaluate(() => document.body.classList.contains('dark')), 'the dark theme kept from 1.1.8 is in use');
    assert.equal(JSON.parse(await fs.readFile(settings, 'utf8')).screenOrigin, 'app');
    await app.close(); app = null;
    console.log('PASS the screen on app://ui: no other file reached by script or fetch, settings carried over from file:// once');
  } finally {
    await app?.close().catch(() => {});
    await fs.rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  }
})().catch(error => { console.error(error); process.exit(1); });
