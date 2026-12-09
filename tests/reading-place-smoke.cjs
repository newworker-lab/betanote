// End-to-end check that the place being read stays put in the real app: the page under the pane's top edge, and how far
// into it, is the same after a sidebar is closed and opened, a sidebar's edge is dragged and the window is resized
// (원문, 번역 and 동시보기; in 노트북 view the original and the notebook's pages), and after the app is closed and started
// again (the view as well). APP_TEST_SOURCE=1 runs the source.
const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const appName = require('../core/app-name.cjs');
const root = path.resolve(__dirname, '..');
(async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), `${appName.id}-reading-place-e2e-`)), vault = path.join(temp, 'vault'); await fs.mkdir(vault);
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < 12; i++) { const page = doc.addPage([600, 800]); for (let line = 0; line < 12; line++) page.drawText(`Long paper, page ${i + 1}, paragraph ${line + 1} of the text to read.`, { x: 40, y: 740 - line * 56, size: 13, font }); }
  const file = path.join(temp, 'long.pdf'); await fs.writeFile(file, await doc.save());
  const env = /utf-?8/i.test(process.env.LC_ALL || process.env.LANG || '') ? process.env : { ...process.env, LC_ALL: 'C.UTF-8', LANG: 'C.UTF-8' };
  let app;
  const launch = async () => {
    app = await electron.launch({ env: { ...env, APP_UI_LANG: 'ko', APP_UPDATE_FEED: 'off' }, executablePath: require('./app-executable.cjs')(root), args: [...(process.env.APP_TEST_SOURCE === '1' ? [root] : []), '--no-sandbox', '--ozone-platform=headless', '--disable-gpu', `--user-data-dir=${path.join(temp, 'profile')}`], timeout: 20000 });
    const p = await app.firstWindow(); p.setDefaultTimeout(20000); await p.setViewportSize({ width: 1400, height: 900 });
    p.on('pageerror', e => { console.error(e); process.exitCode = 1; }); p.on('console', m => { if (m.type() === 'error') { console.error('renderer:', m.text()); process.exitCode = 1; } });
    await app.evaluate(({ app, dialog }) => {
      globalThis.openQueue = []; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: globalThis.openQueue.shift() });
      const { ChatGPT } = process.getBuiltinModule('module').createRequire(app.getAppPath() + '/package.json')('./desktop/chatgpt.cjs');
      ChatGPT.prototype.status = () => ({ connected: true, usable: true, email: 'fixture@example.test', persistent: false });
      ChatGPT.prototype.models = async () => [{ id: 'fixture-model', name: 'Fixture GPT' }];
      ChatGPT.prototype.translate = async (_m, blocks) => blocks.map(b => ({ id: b.id, text: '긴 논문의 한 문단입니다.' }));
    });
    return p;
  };
  // Every pane that is shown: the page under its top edge and how far into the page that edge is.
  const where = p => p.evaluate(() => [...document.querySelectorAll('.translated-pages')].filter(c => c.offsetParent).map(c => {
    const top = c.getBoundingClientRect().top, sheet = [...c.querySelectorAll('[data-page]')].find(s => s.getBoundingClientRect().bottom > top + 2), box = sheet.getBoundingClientRect();
    return { pane: c.classList.contains('original-pages') ? 'original' : 'translation', page: Number(sheet.dataset.page), ratio: (top - box.top) / box.height };
  }));
  const same = (now, before, what) => {
    assert.equal(now.length, before.length, what);
    for (const [i, pane] of now.entries()) { assert.equal(pane.page, before[i].page, `${what}: ${pane.pane} stays on page ${before[i].page}`); assert.ok(Math.abs(pane.ratio - before[i].ratio) < .02, `${what}: ${pane.pane} stays ${before[i].ratio.toFixed(3)} into the page, is ${pane.ratio.toFixed(3)}`); }
  };
  const settle = p => p.waitForTimeout(700);
  // 40% into page 7, by the reader's own scrolling.
  const seek = async p => {
    await p.evaluate(() => { for (const c of document.querySelectorAll('.translated-pages')) { if (!c.offsetParent) continue; const s = c.querySelector('[data-page="7"]'), box = s.getBoundingClientRect(); c.scrollTop += box.top - c.getBoundingClientRect().top + box.height * .4; } });
    await settle(p);
  };
  const done = [];
  try {
    let p = await launch();
    await app.evaluate((_, v) => globalThis.openQueue.push([v]), vault); await p.locator('[data-action="storage"]').first().click();
    await app.evaluate((_, f) => globalThis.openQueue.push([f]), file); await p.locator('[data-action="add-files"]').first().click();
    await p.locator('.paper-item').first().dblclick(); await p.locator('.original-pages [data-page="1"][data-ready]').waitFor();
    // A translation, so that 번역 and 동시보기 have pages of their own.
    await p.locator('[data-mode="translated"]').click(); await p.locator('#dialog [data-action="gpt-start"]').click();
    await p.locator('.translated-pane [data-page="12"]').waitFor(); await p.locator('[data-action="gpt-export"]').waitFor(); await settle(p);
    for (const mode of ['original', 'translated', 'dual']) {
      await p.locator(`[data-mode="${mode}"]`).click(); await p.locator(`.translated-pages [data-page="7"]`).first().waitFor(); await p.waitForTimeout(1500); await seek(p);
      const before = await where(p); assert.equal(before.length, mode === 'dual' ? 2 : 1); assert.equal(before[0].page, 7); assert.ok(Math.abs(before[0].ratio - .4) < .02);
      const step = async (what, change) => { await change(); await p.mouse.move(700, 500); await settle(p); same(await where(p), before, `${mode}, ${what}`); };
      await step('navigation closed', () => p.locator('[data-action="close-left"]').click());
      await step('navigation opened', () => p.locator('.topbar [data-sidebar-open="left"]').click());
      await step('panel closed', () => p.locator('[data-action="close-right"]').click());
      await step('panel opened', () => p.locator('.topbar [data-sidebar-open="right"]').click());
      await step('navigation dragged wider', async () => { const grip = await p.locator('.navigation-resize').boundingBox(); await p.mouse.move(grip.x + grip.width / 2, grip.y + 300); await p.mouse.down(); await p.mouse.move(grip.x + 70, grip.y + 300, { steps: 8 }); await p.mouse.up(); });
      await step('panel dragged wider', async () => { const grip = await p.locator('.panel-resize').first().boundingBox(); await p.mouse.move(grip.x + grip.width / 2, grip.y + 300); await p.mouse.down(); await p.mouse.move(grip.x - 80, grip.y + 300, { steps: 8 }); await p.mouse.up(); });
      await step('navigation and panel back', async () => { await p.locator('.navigation-resize').dblclick(); await p.locator('.panel-resize').first().dblclick(); });
      await step('window narrower', () => p.setViewportSize({ width: 1200, height: 900 }));
      await step('window as before', () => p.setViewportSize({ width: 1400, height: 900 }));
      done.push(`${mode}: the place stays through sidebars closed, opened and dragged and the window resized`);
    }
    // Closed and started again: the same file, view and place.
    for (const mode of ['dual', 'translated', 'original']) {
      await p.locator(`[data-mode="${mode}"]`).click(); await p.locator(`.translated-pages [data-page="7"]`).first().waitFor(); await p.waitForTimeout(1500); await seek(p); await p.waitForTimeout(500);
      const before = await where(p); await app.close();
      p = await launch(); await p.locator('.translated-pages [data-page="7"]').first().waitFor(); await p.waitForFunction(() => !readingRestore && !resumePlace); await settle(p);
      assert.equal(await p.evaluate(() => state.mode), mode, `${mode}: the view comes back`); same(await where(p), before, `${mode}, after a restart`);
      done.push(`${mode}: the app starts again at the place and view it was closed in`);
    }
    // The vault renamed (its folder with it) while the paper is read: the paper stays open at its place.
    const kept = await where(p); await p.locator('[data-vault-switch]').click(); await p.locator('.vault-menu [data-action="rename-vault"]').click();
    await p.locator('#vault-rename').fill('읽던 곳'); await p.keyboard.press('Enter'); await p.waitForFunction(() => state.name === '읽던 곳'); await p.waitForTimeout(600); await p.waitForFunction(() => !readingRestore); await settle(p);
    assert.equal(await p.evaluate(() => state.screen), 'reader', 'the paper stays open when the vault is renamed'); same(await where(p), kept, 'vault renamed');
    assert.deepEqual((await fs.readdir(temp)).filter(n => n === 'vault' || n === '읽던 곳'), ['읽던 곳']);
    done.push('the vault renamed while reading: the paper stays open at its place');
    // 노트북 view: the original beside it and the notebook's own pages each keep their place, and come back to it.
    await p.locator('[data-mode="notebook"]').click(); await p.locator('.notebook-pane [data-action="nb-new"]').first().click();
    await p.locator('#nb-title').fill('읽던 자리'); await p.locator('#dialog [data-action="nb-create"]').click(); await p.locator('.nb-page').first().waitFor();
    for (let i = 0; i < 5; i++) { const n = await p.locator('.nb-page').count(); await p.locator('.nb-add-same').click(); await p.waitForFunction(n => document.querySelectorAll('.nb-page').length === n + 1, n); }
    const both = () => p.evaluate(() => [['original', '.original-pages', '[data-page]'], ['notebook', '.notebook-pane .nb-pages', '.nb-page']].map(([pane, list, item]) => {
      const c = document.querySelector(list), top = c.getBoundingClientRect().top, all = [...c.querySelectorAll(item)], i = all.findIndex(s => s.getBoundingClientRect().bottom > top + 2), box = all[i].getBoundingClientRect();
      return { pane, page: i + 1, ratio: (top - box.top) / box.height };
    }));
    await p.evaluate(() => { for (const [list, item, n] of [['.original-pages', '[data-page]', 6], ['.notebook-pane .nb-pages', '.nb-page', 3]]) { const c = document.querySelector(list), box = c.querySelectorAll(item)[n].getBoundingClientRect(); c.scrollTop += box.top - c.getBoundingClientRect().top + box.height * .4; } });
    await p.waitForTimeout(1000);
    const held = await both(); assert.deepEqual(held.map(x => x.page), [7, 4]); for (const x of held) assert.ok(Math.abs(x.ratio - .4) < .02, `${x.pane} starts 40% into its page`);
    const turn = async (what, change) => { await change(); await p.mouse.move(700, 500); await settle(p); same(await both(), held, `notebook, ${what}`); };
    await turn('navigation closed', () => p.locator('[data-action="close-left"]').click());
    await turn('navigation opened', () => p.locator('.topbar [data-sidebar-open="left"]').click());
    await turn('panel closed', () => p.locator('[data-action="close-right"]').click());
    await turn('panel opened', () => p.locator('.topbar [data-sidebar-open="right"]').click());
    await turn('window narrower', () => p.setViewportSize({ width: 1200, height: 900 }));
    await turn('window as before', () => p.setViewportSize({ width: 1400, height: 900 }));
    done.push('notebook: the original and the notebook pages stay through sidebars closed and opened and the window resized');
    await p.waitForTimeout(600); await app.close();
    p = await launch(); await p.locator('.notebook-pane .nb-page').nth(5).waitFor(); await p.waitForFunction(() => !readingRestore && !resumePlace && !nbResume); await settle(p);
    assert.equal(await p.evaluate(() => state.mode), 'notebook', 'the notebook view comes back'); same(await both(), held, 'notebook, after a restart');
    done.push('notebook: the app starts again in the notebook view, both at their place');
    console.log('PASS reading place: ' + done.join('; ') + '.');
  } finally { await app?.close().catch(() => {}); await fs.rm(temp, { recursive: true, force: true }); }
})().catch(error => { console.error(error); process.exit(1); });
