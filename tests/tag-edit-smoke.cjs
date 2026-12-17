// End-to-end check of editing a tag from beside a paper (tags.js tagEditor, openTagMenu, applyTagSnapshot): the box
// that adds a tag is above the chips; a chip's name opens the tag's menu, which is the writing tools' colour panel
// (palette rows, colour wheel) with 색 없음, 이름 변경 and 태그 삭제 under it, as a sidebar row's ⋯ does;
// a colour, a new name and a delete from either place leave the page being read, the panel and the sidebar's tag list
// where they were. APP_TEST_SOURCE=1 runs the source; APP_PHOTO_DIR keeps pictures.
const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises'), path = require('node:path'), os = require('node:os');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const appName = require('../core/app-name.cjs');
const root = path.resolve(__dirname, '..');
(async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), `${appName.id}-tag-edit-e2e-`)), vault = path.join(temp, 'vault'); await fs.mkdir(vault);
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 6; i++) doc.addPage([600, 800]).drawText(`Page ${i} of a research paper.`, { x: 40, y: 740, size: 14, font });
  await fs.writeFile(path.join(temp, 'paper.pdf'), await doc.save());
  const env = { ...process.env, LC_ALL: 'C.UTF-8', LANG: 'C.UTF-8', APP_UI_LANG: 'ko' };
  const app = await electron.launch({ env, executablePath: require('./app-executable.cjs')(root), args: [root, '--no-sandbox', '--ozone-platform=headless', '--disable-gpu', `--user-data-dir=${path.join(temp, 'profile')}`], timeout: 20000 });
  const p = await app.firstWindow(); p.setDefaultTimeout(15000); await p.setViewportSize({ width: 1400, height: 700 });
  p.on('pageerror', e => { console.error(e); process.exitCode = 1; });
  await app.evaluate(({ dialog }) => { globalThis.openQueue = []; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: globalThis.openQueue.shift() }); });
  await app.evaluate((_, v) => globalThis.openQueue.push([v]), vault); await p.locator('[data-action="storage"]').first().click();
  await app.evaluate((_, f) => globalThis.openQueue.push([f]), path.join(temp, 'paper.pdf')); await p.locator('[data-action="add-files"]').first().click();
  await p.locator('.paper-item').first().click();
  const tags = Array.from({ length: 30 }, (_, i) => 'tag' + String(i).padStart(2, '0'));
  await p.evaluate(async tags => { const id = state.storageKey; const snap = await window.appApi.batchUpdate(id, [state.selected], { addTags: tags }); applyItemSnapshot(snap); }, tags);
  const photo = async name => { if (process.env.APP_PHOTO_DIR) await p.screenshot({ path: path.join(process.env.APP_PHOTO_DIR, name) }); };
  await p.locator('.original-pages .page[data-page-number="1"] canvas').first().waitFor();
  await p.evaluate(() => { state.tab = '태그'; render(); }); await p.locator('.original-pages .page[data-page-number="1"] canvas').first().waitFor(); await p.waitForTimeout(1200);
  // The box that adds a tag is above the chips.
  assert.ok(await p.evaluate(() => { const f = document.querySelector('#notes-panel [data-tag-form]'), c = document.querySelector('#notes-panel .tag-edit'); return f.getBoundingClientRect().bottom <= c.getBoundingClientRect().top; }), 'the add box above the chips');
  const place = async () => { await p.evaluate(() => { document.querySelector('.original-pages').scrollTop = 900; document.querySelector('#notes-panel').scrollTop = 90; document.querySelector('[data-view-body="tags"]').scrollTop = 150; }); await p.waitForTimeout(500); };
  const tops = () => p.evaluate(() => ['.original-pages', '#notes-panel', '[data-view-body="tags"]'].map(q => Math.round(document.querySelector(q).scrollTop)));
  const kept = async (what, before) => { await p.waitForTimeout(700); assert.deepEqual(await tops(), before, what + ' keeps every place'); assert.ok(before.every(v => v > 0), JSON.stringify(before)); };
  // A chip's name opens the menu: the colour panel of the writing tools, the tag's lines under it.
  await place(); let before = await tops();
  await p.locator('#notes-panel [data-tag-edit="tag03"]').click(); const menu = p.locator('.tag-color-menu.ink-text-pop[data-from="chip"]'); await menu.waitFor();
  assert.equal(await menu.locator('strong').textContent(), 'tag03');
  assert.deepEqual(await menu.locator('.ink-text-row').evaluateAll(rows => rows.map(r => r.querySelectorAll('[data-set-tag-color]').length)), [5, 5, 0]);
  assert.equal(await menu.locator('.ink-text-custom [data-tag-color-wheel]').count(), 1);
  assert.deepEqual(await menu.locator('[data-tag-action]').evaluateAll(list => list.map(b => b.dataset.tagAction)), ['rename', 'delete']);
  await photo('tag-menu-chip.png');
  await menu.locator('[data-set-tag-color="#30a46c"]').click(); await p.locator('#notes-panel .tag-chip[data-color="#30a46c"]').filter({ hasText: 'tag03' }).waitFor();
  await p.locator('[data-tag-row="tag03"] .tag-icon[data-color="#30a46c"]').waitFor({ state: 'attached' }); await kept('a colour from a chip', before);
  assert.ok(await p.evaluate(() => document.activeElement?.matches('[data-tag-edit="tag03"]')), 'the chip has the focus again');
  // The chosen colour is marked; Esc closes; the wheel gives any colour, which then sits in the last row.
  await p.locator('#notes-panel [data-tag-edit="tag03"]').click(); assert.equal(await menu.locator('[data-set-tag-color="#30a46c"]').getAttribute('aria-pressed'), 'true');
  await p.keyboard.press('ArrowRight'); assert.ok(await p.evaluate(() => document.activeElement?.dataset.setTagColor === '#12a594')); await p.keyboard.press('Escape'); assert.equal(await p.locator('.tag-color-menu').count(), 0);
  await p.locator('#notes-panel [data-tag-edit="tag04"]').click(); assert.equal(await menu.locator('.tag-color-hex').count(), 0); await p.locator('.tag-color-menu [data-tag-color-wheel]').evaluate((n, c) => { n.value = c; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); }, '#ffff00'); await p.locator('#notes-panel .tag-chip[data-color="#ffff00"]').waitFor(); await kept('a colour from the wheel', before);
  await p.locator('#notes-panel [data-tag-edit="tag03"]').click(); assert.equal(await menu.locator('.ink-text-row').last().locator('[data-set-tag-color="#ffff00"]').count(), 1);
  // 색 없음, then a new name and a delete from the chip.
  await menu.locator('.tag-menu-clear').click(); await p.locator('#notes-panel .tag-chip[data-color=""]').filter({ hasText: 'tag03' }).waitFor(); await kept('no colour', before);
  await p.locator('#notes-panel [data-tag-edit="tag05"]').click(); await menu.locator('[data-tag-action="rename"]').click(); await p.locator('#tag-rename').fill('tag05b'); await p.locator('[data-action="rename-tag"]').click();
  await p.locator('#notes-panel [data-tag-edit="tag05b"]').waitFor(); await kept('a new name', before);
  await p.locator('#notes-panel [data-tag-edit="tag06"]').click(); await menu.locator('[data-tag-action="delete"]').click(); await p.locator('[data-action="confirm-tag-delete"]').click();
  await p.waitForFunction(() => !document.querySelector('[data-tag-edit="tag06"]') && !document.querySelector('[data-tag-row="tag06"]')); await kept('a delete', before);
  assert.ok(await p.evaluate(() => !papers.find(x => x.id === state.selected).tags.includes('tag06')));
  // The sidebar's ⋯ opens the same panel; × on a chip and a new tag keep the places too.
  await p.locator('[data-tag-row="tag10"]').click({ button: 'right' }); const rowMenu = p.locator('.tag-color-menu.ink-text-pop[data-from="row"]'); await rowMenu.waitFor(); await photo('tag-menu-row.png'); before = await tops(); // the press itself brought the row into view
  await rowMenu.locator('[data-set-tag-color="#e5484d"]').click(); await p.locator('#notes-panel .tag-chip[data-color="#e5484d"]').filter({ hasText: 'tag10' }).waitFor(); await kept('a colour from the sidebar', before);
  await p.locator('#notes-panel [data-remove-tag="tag07"]').click(); await p.waitForFunction(() => !document.querySelector('[data-remove-tag="tag07"]')); await p.waitForTimeout(700); assert.equal((await tops())[0], before[0], 'a tag taken off keeps the page'); before = await tops(); // a chip row and its sidebar row are gone, so those two lists are shorter
  await p.locator('#notes-panel [data-tag-form] input').fill('zz-new'); await p.locator('#notes-panel [data-tag-form] input').press('Enter'); await p.locator('#notes-panel [data-tag-edit="zz-new"]').waitFor(); await kept('a tag added', before);
  // 태그 지정 (the head's button): a tag taken off and a new one given there keep the places too.
  await p.locator('#notes-panel [data-tag-assign]').click(); await p.locator('#tag-assign-list').waitFor(); await place(); before = await tops();
  await p.locator('[data-assign-tag="tag08"]').uncheck(); await p.locator('#tag-assign-search').fill('zz-assigned'); await p.locator('#tag-assign-create').click(); await p.locator('[data-assign-tag="zz-assigned"]:checked').waitFor();
  await p.locator('[data-action="apply-tag-assign"]').click(); await p.locator('#notes-panel [data-tag-edit="zz-assigned"]').waitFor(); assert.equal(await p.locator('#notes-panel [data-tag-edit="tag08"]').count(), 0);
  await p.waitForTimeout(700); assert.deepEqual(await tops(), before, '태그 지정 keeps every place'); assert.ok(before[0] > 0 && before[1] > 0, JSON.stringify(before));
  // In the list screen the detail panel and the list keep their place as well.
  await p.evaluate(() => { state.screen = 'library'; render(); }); await p.locator('.detail [data-tag-edit="tag12"]').waitFor();
  await p.evaluate(() => { document.querySelector('#notes-panel').scrollTop = 120; document.querySelector('[data-view-body="tags"]').scrollTop = 150; }); await p.waitForTimeout(300);
  const lib = () => p.evaluate(() => ['#notes-panel', '[data-view-body="tags"]'].map(q => Math.round(document.querySelector(q).scrollTop))); await p.locator('.detail [data-tag-edit="tag12"]').click(); await menu.waitFor(); const libBefore = await lib(); assert.ok(libBefore.every(v => v > 0), JSON.stringify(libBefore));
  await menu.locator('[data-set-tag-color="#8e4ec6"]').click(); await p.locator('.detail .tag-chip[data-color="#8e4ec6"]').waitFor(); await p.locator('.paper-item .pill').first().waitFor();
  await p.waitForTimeout(500); assert.deepEqual(await lib(), libBefore, 'the list screen keeps its places');
  // A tag pressed in the sidebar lists its papers; 뒤로, where the reader has 라이브러리, goes back to the list before it.
  assert.equal(await p.locator('.topbar-back').count(), 0); const title = await p.locator('.library h1').textContent();
  await p.locator('[data-desktop-tag="tag12"]').click(); await p.locator('.library h1').filter({ hasText: 'tag12' }).waitFor();
  const back = p.locator('.topbar-leading .topbar-back[data-action="tag-back"]'); assert.equal((await back.textContent()).trim(), '뒤로'); await photo('tag-back.png');
  await p.locator('[data-desktop-tag="tag13"]').click(); await p.locator('.library h1').filter({ hasText: 'tag13' }).waitFor(); // another tag: still back to the first list
  await back.click(); await p.waitForFunction(t => document.querySelector('.library h1').textContent === t && !document.querySelector('.topbar-back') && state.desktopTag === null, title);
  console.log('tag edit smoke passed');
  await app.close();
})().catch(e => { console.error(e); process.exit(1); });
