// Dual view scrolling: the wheel moves both panes in the same frame, and while the pane rests the translation layers
// of the pages ahead are made beforehand and put on their pages as they are when the pages are drawn.
const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const appName = require('../core/app-name.cjs');
const root = path.resolve(__dirname, '..');
(async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), `${appName.id}-dual-scroll-`)), vault = path.join(temp, 'vault'); await fs.mkdir(vault);
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < 24; i++) { const page = doc.addPage([600, 800]); for (let k = 0; k < 6; k++) for (let l = 0; l < 3; l++) page.drawText(`Paragraph ${k + 1} of page ${i + 1}, line ${l + 1}: research text about layout and reading.`, { x: 40, y: 740 - k * 110 - l * 14, size: 10, font }); }
  await fs.writeFile(path.join(temp, 'paper.pdf'), await doc.save());
  const executable = require('./app-executable.cjs')(root); // before the environment is copied: it sets the screen's language
  const env = /utf-?8/i.test(process.env.LC_ALL || process.env.LANG || '') ? process.env : { ...process.env, LC_ALL: 'C.UTF-8', LANG: 'C.UTF-8' };
  const app = await electron.launch({ env, executablePath: executable, args: [...(process.env.APP_TEST_SOURCE === '1' ? [root] : []), '--no-sandbox', '--ozone-platform=headless', '--disable-gpu', `--user-data-dir=${path.join(temp, 'profile')}`], timeout: 20000 });
  try {
    const p = await app.firstWindow(); p.setDefaultTimeout(30000); await p.setViewportSize({ width: 1400, height: 900 });
    await app.evaluate(({ app, dialog }) => {
      globalThis.openQueue = []; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: globalThis.openQueue.shift() });
      const { ChatGPT } = process.getBuiltinModule('module').createRequire(app.getAppPath() + '/package.json')('./desktop/chatgpt.cjs');
      ChatGPT.prototype.status = () => ({ connected: true, usable: true, email: 'x@example.test', persistent: false });
      ChatGPT.prototype.models = async () => [{ id: 'm', name: 'model' }];
      ChatGPT.prototype.translate = async (_m, blocks) => blocks.map(b => ({ id: b.id, text: '번역된 문장입니다. 배치와 읽기에 관한 연구 글입니다.' })); // i18n:keep
    });
    await app.evaluate((_, v) => globalThis.openQueue.push([v]), vault); await p.locator('[data-action="storage"]').first().click();
    await app.evaluate((_, f) => globalThis.openQueue.push([f]), path.join(temp, 'paper.pdf')); await p.locator('[data-action="add-files"]').first().click();
    await p.locator('.paper-item').click(); await p.locator('.original-pages .page[data-page="1"] canvas').first().waitFor();
    await p.locator('[data-mode="dual"]').click(); await p.locator('#dialog [data-action="gpt-start"]').click(); await p.locator('[data-action="gpt-export"]').waitFor({ timeout: 100000 });
    await p.locator('.translated-pane .page[data-page="1"] .translation-layer[data-ready="true"]').waitFor();

    // 1. Layers beforehand: at rest on page 1, a page the viewer has not drawn has its layer made and kept.
    const pane = '.translated-pane .translated-pages';
    await p.waitForFunction(sel => { const c = document.querySelector(sel), layers = c.pdfController?.layers; return layers && [...layers.keys()].some(i => !c.pdfViewer.getPageView(i).canvas); }, pane, { timeout: 30000 });
    const made = await p.evaluate(sel => { const c = document.querySelector(sel), i = [...c.pdfController.layers.keys()].find(i => !c.pdfViewer.getPageView(i).canvas), layer = c.pdfController.layers.get(i); layer.dataset.madeAhead = 'true'; return { page: i + 1, ready: layer.dataset.ready, attached: layer.isConnected, hidden: layer.style.visibility }; }, pane);
    assert.deepEqual({ ready: made.ready, attached: made.attached, hidden: made.hidden }, { ready: 'true', attached: false, hidden: '' }, 'a layer made beforehand is finished and waits off the page');
    // Going to that page puts the same layer on it, with the page's button.
    await p.evaluate(page => goToPage(page), made.page);
    await p.locator(`.translated-pane .page[data-page="${made.page}"] .translation-layer[data-made-ahead="true"]`).waitFor();
    await p.locator(`.translated-pane .page[data-page="${made.page}"] > .page-retranslate`).waitFor();
    assert.equal(await p.locator(`.translated-pane .page[data-page="${made.page}"] > .translation-layer`).count(), 1);
    // A page left far behind and come back to has the layer it had.
    await p.evaluate(() => { document.querySelector('.translated-pane .page[data-page="1"] .translation-layer').dataset.first = 'true'; });
    // The viewer keeps the pages last drawn: enough others are shown for it to let page 1 go.
    for (let page = 4; page <= 24; page += 2) { await p.evaluate(n => goToPage(n), page); await p.locator(`.translated-pane .page[data-page="${page}"] .translation-layer[data-ready="true"]`).waitFor(); }
    await p.waitForFunction(sel => !document.querySelector(sel).pdfViewer.getPageView(0).canvas, pane, { timeout: 30000 });
    await p.evaluate(() => goToPage(1));
    await p.locator('.translated-pane .page[data-page="1"] .translation-layer[data-first="true"]').waitFor();

    // 2. The wheel: both panes are at the same place of the same page in every frame, and the wheel's distance is covered.
    await p.waitForTimeout(400);
    const watch = () => p.evaluate(() => {
      const a = document.querySelector('.original-pages'), b = document.querySelector('.translated-pane .translated-pages'), log = window.pairLog = { gap: 0, frames: 0, on: true, start: a.scrollTop };
      const place = c => { const top = c.getBoundingClientRect().top, s = [...c.querySelectorAll('[data-page]')].find(s => s.getBoundingClientRect().bottom > top + 2), r = s.getBoundingClientRect(); return Number(s.dataset.page) + (top - r.top) / r.height; };
      // Read after the frame's own work (a task after the animation frame), as the frame is drawn.
      (function tick() { setTimeout(() => { log.gap = Math.max(log.gap, Math.abs(place(a) - place(b))); log.frames++; }, 0); if (log.on) requestAnimationFrame(tick); })();
    });
    const result = () => p.evaluate(() => { const log = window.pairLog; log.on = false; return { gap: log.gap, frames: log.frames, moved: document.querySelector('.original-pages').scrollTop - log.start, other: document.querySelector('.translated-pane .translated-pages').scrollTop }; });
    for (const [selector, name] of [['.original-pages', 'original'], [pane, 'translation']]) {
      const box = await p.locator(selector).boundingBox(); await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await watch(); for (let i = 0; i < 30; i++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(10); } await p.waitForTimeout(700);
      const down = await result();
      assert.ok(down.frames > 10 && down.gap < .02, `wheel on the ${name}: the panes stay together while moving (${JSON.stringify(down)})`);
      assert.ok(Math.abs(down.moved - 3600) < 4, `wheel on the ${name}: 30 steps of 120 are covered (${down.moved})`);
      await watch(); for (let i = 0; i < 30; i++) { await p.mouse.wheel(0, -120); await p.waitForTimeout(10); } await p.waitForTimeout(700);
      const up = await result(); assert.ok(up.gap < .02 && Math.abs(up.moved + 3600) < 4, `wheel back on the ${name} (${JSON.stringify(up)})`);
    }
    // A pane moved by something else while the wheel's glide is still going keeps that place: the glide gives way.
    { const box = await p.locator('.original-pages').boundingBox(); await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.wheel(0, 600);
      await p.waitForFunction(() => document.querySelector('.original-pages').scrollTop > 100); await p.evaluate(() => { document.querySelector('.translated-pane .translated-pages').scrollTop = 0; });
      await p.waitForTimeout(600); assert.deepEqual(await p.evaluate(() => [document.querySelector('.original-pages').scrollTop, document.querySelector('.translated-pane .translated-pages').scrollTop].map(Math.round)), [0, 0]); }
    // 3. Zoom keeps the place being read: the buttons leave both panes on the page and place they were at, however
    // many times; after Ctrl+wheel (which keeps the place under the pointer) a fit keeps the place it ended at.
    const places = () => p.evaluate(() => [...document.querySelectorAll('.translated-pages')].map(c => { const s = currentSheet(c); return Number(s.dataset.page) + (c.scrollTop - pageTop(c, s)) / s.getBoundingClientRect().height; }));
    const near = (list, at, message) => assert.ok(list.length === 2 && list.every(v => Math.abs(v - at) < .03), `${message}: ${list.map(v => v.toFixed(2))} for ${at.toFixed(2)}`);
    await p.evaluate(() => goToPage(20)); await p.waitForTimeout(700); near(await places(), 20, 'page 20');
    for (const button of ['[data-reader-zoom=".1"]', '[data-reader-zoom=".1"]', '[data-reader-zoom=".1"]', '[data-reader-zoom="-.1"]', '[data-reader-zoom="-.1"]', '[data-reader-zoom="-.1"]', '[data-reader-zoom="-.1"]', '[data-reader-fit]']) { await p.locator('.original-pane ' + button).click(); await p.waitForTimeout(500); near(await places(), 20, `after ${button}`); }
    // A page gone to right after a zoom is the place kept by the next one.
    await p.locator('.original-pane [data-reader-zoom=".1"]').click(); await p.evaluate(() => goToPage(22)); await p.waitForTimeout(900);
    await p.locator('.original-pane [data-reader-fit]').click(); await p.waitForTimeout(500); near(await places(), 22, 'fit after going to page 22');
    { const box = await p.locator('.original-pages').boundingBox(); await p.mouse.move(box.x + box.width / 2, box.y + box.height - 60);
      await p.keyboard.down('Control'); for (let i = 0; i < 5; i++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(60); } await p.keyboard.up('Control'); await p.waitForTimeout(900);
      const [at] = await places(); assert.ok(await p.evaluate(() => readerZoom) < .9, 'Ctrl+wheel zoomed out'); near(await places(), at, 'both panes after Ctrl+wheel');
      await p.locator('.original-pane [data-reader-zoom=".1"]').click(); await p.waitForTimeout(500); near(await places(), at, 'a zoom step after Ctrl+wheel');
      await p.locator('.original-pane [data-reader-fit]').click(); await p.waitForTimeout(500); near(await places(), at, 'fit after Ctrl+wheel'); }
    // Ctrl+wheel still zooms, and the original alone scrolls as the browser does.
    await p.locator('[data-mode="original"]').click(); await p.locator('.original-pages .page[data-page="1"] canvas').first().waitFor();
    { const box = await p.locator('.original-pages').boundingBox(); await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); const before = await p.evaluate(() => document.querySelector('.original-pages').scrollTop); await p.mouse.wheel(0, 240); await p.waitForFunction(b => document.querySelector('.original-pages').scrollTop > b + 100, before); }
    console.log('Dual scroll smoke passed: layers made beforehand at rest and put on their pages, a page come back to keeps its layer, the wheel moves both panes together on either side, zoom keeps the place being read, single view scrolls as before.');
  } finally { await app.close(); await fs.rm(temp, { recursive: true, force: true }); }
})().catch(error => { console.error(error); process.exit(1); });
