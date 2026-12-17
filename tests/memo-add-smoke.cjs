// End-to-end check of 메모 추가 in the reader's tool row (renderer.js readerStatusControl, ink.js inkArmMemoPin): it sits
// left of 그림 설명; pressed, the pages wait for a pin (pressed button, crosshair, a hint); Esc stops that and leaves no
// memo; pressed again and a source page clicked, a new memo is pinned there and opens in the memo tab (the panel opened)
// with the cursor in it, and what is typed is saved; on a notebook page the same; after a restart the pin and the memo
// are there. In English at 800px the tool row fits. APP_TEST_SOURCE=1 runs the source; APP_PHOTO_DIR keeps pictures.
const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const appName = require('../core/app-name.cjs');
const root = path.resolve(__dirname, '..');
(async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), `${appName.id}-memo-add-e2e-`)), vault = path.join(temp, 'vault'); await fs.mkdir(vault);
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 2; i++) doc.addPage([600, 800]).drawText(`Page ${i} of a research paper.`, { x: 40, y: 740, size: 14, font });
  await fs.writeFile(path.join(temp, 'paper.pdf'), await doc.save());
  const env = /utf-?8/i.test(process.env.LC_ALL || process.env.LANG || '') ? process.env : { ...process.env, LC_ALL: 'C.UTF-8', LANG: 'C.UTF-8' };
  const photo = async (p, name) => { if (process.env.APP_PHOTO_DIR) await p.screenshot({ path: path.join(process.env.APP_PHOTO_DIR, name) }); };
  let app;
  const launch = async (lang = 'ko', width = 1400) => {
    app = await electron.launch({ env: { ...env, APP_UI_LANG: lang }, executablePath: require('./app-executable.cjs')(root), args: [...(process.env.APP_TEST_SOURCE === '1' ? [root] : []), '--no-sandbox', '--ozone-platform=headless', '--disable-gpu', `--user-data-dir=${path.join(temp, 'profile')}`], timeout: 20000 });
    const p = await app.firstWindow(); p.setDefaultTimeout(15000); await p.setViewportSize({ width, height: 900 });
    p.on('pageerror', e => { console.error(e); process.exitCode = 1; });
    await app.evaluate(({ dialog }) => { globalThis.openQueue = []; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: globalThis.openQueue.shift() }); });
    return p;
  };
  const memos = p => p.evaluate(() => memoKeysOf(state.selected).length);
  const reader = async p => { await p.locator('.shell').waitFor(); if (await p.evaluate(() => state.screen !== 'reader')) await p.locator('.paper-item').first().click(); await p.locator('.original-pages .page[data-page-number="1"] canvas').first().waitFor(); };
  try {
    let p = await launch();
    await app.evaluate((_, v) => globalThis.openQueue.push([v]), vault); await p.locator('[data-action="storage"]').first().click();
    await app.evaluate((_, f) => globalThis.openQueue.push([f]), path.join(temp, 'paper.pdf')); await p.locator('[data-action="add-files"]').first().click();
    await p.locator('.paper-item').first().click(); await reader(p);
    // Its place: right before 그림 설명.
    assert.deepEqual(await p.locator('.reader-annotate .pdf-tool').evaluateAll(list => list.map(b => b.dataset.action)), ['figure-open', 'new-annotation', 'memo-pin-new']);
    const add = p.locator('.reader-annotate [data-action="memo-pin-new"]');
    assert.equal(await add.textContent(), '메모 추가');
    await p.evaluate(() => { state.rightCollapsed = true; render(); }); await reader(p);
    const before = await memos(p);
    // 1. Pressed: waiting for a pin. Esc: no memo is left.
    await add.click(); assert.equal(await add.getAttribute('aria-pressed'), 'true');
    assert.ok(await p.evaluate(() => document.body.classList.contains('memo-pin-arming')), 'the pages wait for a pin');
    await p.locator('#toast').filter({ hasText: '핀을 꽂을 곳을 누르세요' }).waitFor();
    assert.equal(await p.locator('.original-pages .page[data-page-number="1"]').evaluate(n => getComputedStyle(n).cursor), 'crosshair');
    await photo(p, 'memo-add-armed.png');
    await p.keyboard.press('Escape');
    assert.equal(await add.getAttribute('aria-pressed'), 'false'); assert.equal(await memos(p), before, 'Esc: no memo left');
    // A second press stops waiting as well.
    await add.click(); await add.click(); assert.equal(await p.evaluate(() => document.body.classList.contains('memo-pin-arming')), false);
    // 2. Pressed and a page clicked: a memo pinned there, open in the memo tab with the cursor in it.
    await add.click(); const page1 = p.locator('.original-pages .page[data-page-number="1"]'), box = await page1.boundingBox();
    await p.mouse.click(box.x + box.width * .3, box.y + box.height * .4);
    await p.locator('.memo-card.open .field-live .cm-content').waitFor();
    const key = await p.evaluate(() => document.querySelector('.memo-card.open').dataset.memo), place = await p.evaluate(k => JSON.parse(notes[k + '#pin']), key);
    assert.equal(await memos(p), before + 1); assert.equal(place.page, 1); assert.ok(Math.abs(place.x - .3) < .02 && Math.abs(place.y - .4) < .02, `pinned where clicked (${place.x}, ${place.y})`);
    assert.ok(await p.evaluate(() => !state.rightCollapsed && state.tab === '메모' && !!document.querySelector('.reader-panel .memo-card.open')), 'the panel opened on the memo tab'); // i18n:keep — tab value
    await p.waitForFunction(() => !!document.activeElement?.closest('.memo-card.open .field-live'));
    await p.keyboard.type('핀으로 만든 메모'); await p.waitForFunction(k => notes[k] === '핀으로 만든 메모', key);
    await p.locator(`.original-pages [data-memo-pin-open="${key}"]`).waitFor(); await photo(p, 'memo-add-pinned.png');
    // The memo made this way shows the day it was made, the paper's first memo included (its key carries no time).
    assert.ok(await p.evaluate(k => memoMade(k) instanceof Date && Math.abs(memoMade(k) - Date.now()) < 120000, key), 'the new memo knows when it was made');
    await p.locator('.memo-card.open [data-memo-fold]').click(); await p.locator(`.memo-card[data-memo="${key}"]:not(.open) .memo-card-head small`).waitFor();
    // A folded card keeps 넓게 편집 · 새 창 · 휴지통 · ⋯ in its head line; AI and 핀 are under ⋯ whatever the width.
    // (the panel a little wider than it starts, so the line has room for them whatever the day's date takes)
    await p.evaluate(() => { document.querySelector('.shell').style.setProperty('--panel-width', '420px'); }); await p.waitForTimeout(300);
    await p.waitForFunction(k => !!document.querySelector(`.memo-card[data-memo="${CSS.escape(k)}"] .card-more`), key);
    assert.deepEqual(await p.evaluate(k => { const a = document.querySelector(`.memo-card[data-memo="${CSS.escape(k)}"] .memo-actions`), name = b => Object.keys(b.dataset).find(d => /^memo/.test(d)) || b.className.replace('row-more ', ''); return { row: [...a.querySelectorAll(':scope > button')].map(name), under: [...a.querySelectorAll('.card-overflow > button')].map(name) }; }, key), { row: ['memoWide', 'memoWindow', 'memoDelete', 'card-more'], under: ['memoAi', 'memoPin'] });
    // The pin dragged down to the pages' lower edge: the pages scroll, and let go over page 2 the pin is there.
    { const pin = p.locator(`.original-pages [data-memo-pin-open="${key}"]`), b = await pin.boundingBox(), pane = await p.locator('.original-pages').boundingBox();
      await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + 30, b.y + 60, { steps: 4 });
      const x = pane.x + pane.width / 2, y = pane.y + pane.height - 12; await p.mouse.move(x, y, { steps: 6 });
      assert.equal(await p.locator('body > .memo-pin[aria-hidden="true"]').count(), 1, 'a copy of the pin follows the pointer');
      await p.waitForFunction(([x, y]) => document.elementsFromPoint(x, y - 60).some(n => n.closest?.('.original-pages .page[data-page-number="2"]')), [x, y], { timeout: 20000 });
      await p.mouse.move(x, y - 60, { steps: 3 }); await p.mouse.up();
      await p.waitForFunction(k => JSON.parse(notes[k + '#pin']).page === 2, key);
      await p.locator(`.original-pages .page[data-page-number="2"] [data-memo-pin-open="${key}"]`).waitFor(); assert.equal(await p.locator(`.original-pages [data-memo-pin-open="${key}"]`).count(), 1, 'one pin, on page 2');
      assert.equal(await p.locator('body > .memo-pin').count(), 0); await photo(p, 'memo-pin-moved.png');
      // A press without moving opens the memo, its head line in view: a memo longer than the list's view is shown from
      // its top (not from the end of its text), and another memo that was open is folded as always.
      const where = k => p.evaluate(k => { const c = document.querySelector(`.memo-card[data-memo="${CSS.escape(k)}"]`), r = c.getBoundingClientRect(); let box = c.parentElement; while (box && !(/(auto|scroll)/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight)) box = box.parentElement; const b = box.getBoundingClientRect(), top = document.elementFromPoint(r.left + 20, r.top + 6); return { open: c.classList.contains('open'), top: Math.round(r.top), from: Math.round(r.top - b.top), tall: r.height > b.height, shown: !!top?.closest(`.memo-card[data-memo="${CSS.escape(k)}"]`) }; }, k);
      const extra = await p.evaluate(async k => { const made = []; for (let i = 0; i < 14; i++) { made.push(newMemo('채움 ' + i, '채움 메모 ' + i)); await new Promise(r => setTimeout(r, 2)); } notes[k] = Array.from({ length: 80 }, (_, i) => '긴 메모 줄 ' + i).join('\n\n'); openMemoKey = made[0]; refreshMemos(); return made; }, key);
      await p.evaluate(() => { const s = document.querySelector('.reader-panel'); s.scrollTop = s.scrollHeight; });
      await p.locator(`.original-pages [data-memo-pin-open="${key}"]`).click(); await p.locator(`.memo-card.open.flash[data-memo="${key}"]`).waitFor(); await p.waitForTimeout(300);
      let seen = await where(key); assert.ok(seen.open && seen.tall && seen.shown && seen.from >= 0 && seen.from < 140, 'the opened card is shown from its head: ' + JSON.stringify(seen));
      // Pressed open in the list, the card's head stays where it was pressed.
      await p.locator('.memo-card.open [data-memo-fold]').click(); await p.locator(`.memo-card[data-memo="${key}"]:not(.open)`).waitFor();
      await p.evaluate(k => { const s = document.querySelector('.reader-panel'), c = document.querySelector(`.memo-card[data-memo="${CSS.escape(k)}"]`); s.scrollTop += c.getBoundingClientRect().top - s.getBoundingClientRect().top - 260; }, key);
      const before = await where(key); await p.locator(`.memo-card[data-memo="${key}"] .memo-card-head`).click(); await p.locator(`.memo-card.open[data-memo="${key}"]`).waitFor(); await p.waitForTimeout(300);
      seen = await where(key); assert.ok(seen.open && seen.shown && Math.abs(seen.top - before.top) <= 3, 'the head stays in place: ' + JSON.stringify({ before, seen }));
      await photo(p, 'memo-pin-to-card.png');
      await p.evaluate(async ([made, k]) => { for (const m of made) { delete notes[m]; delete notes[m + '#title']; } notes[k] = '핀으로 만든 메모'; openMemoKey = null; refreshMemos(); await desktopNotes(); }, [extra, key]);
      await p.locator(`.memo-card[data-memo="${key}"]`).click(); await p.locator(`.memo-card.open[data-memo="${key}"]`).waitFor(); }
    // In a narrow panel the card's tools that do not fit go under ⋯ (open and folded cards alike), nothing sticks out of
    // the card, and a tool chosen there works; widened again, they are back in the row.
    { const heads = () => p.evaluate(() => [...document.querySelectorAll('.reader-panel .memo-card')].map(c => { const h = c.querySelector('.memo-card-head'), a = h.querySelector('.memo-actions'); return { open: c.classList.contains('open'), over: h.scrollWidth - h.clientWidth, out: Math.round(a.getBoundingClientRect().right - c.getBoundingClientRect().right), more: a.querySelector('.card-more') ? !a.querySelector('.card-more').hidden : false, under: a.querySelector('.card-overflow')?.children.length || 0 }; }));
      const wide = await p.evaluate(() => document.querySelector('.reader-panel').getBoundingClientRect().width);
      await p.evaluate(() => applyPanelWidth(240)); await p.waitForFunction(() => Math.abs(document.querySelector('.reader-panel').getBoundingClientRect().width - 240) < 2 && !!document.querySelector('.memo-card.open .card-more')); await p.waitForTimeout(300);
      let now = await heads(); assert.ok(now.every(h => h.over <= 1 && h.out <= 0), 'nothing sticks out of a card: ' + JSON.stringify(now)); assert.ok(now.find(h => h.open).under >= 2);
      await photo(p, 'memo-card-more.png');
      const card = p.locator(`.memo-card.open[data-memo="${key}"]`); await card.locator('.card-more').click(); await card.locator('.card-overflow').waitFor();
      assert.match(await card.locator('.card-overflow').innerText(), /AI에게 묻기/); assert.equal(await card.locator('.memo-actions > [data-memo-wide]').count(), 1, '넓게 편집 is the last tool left in the row'); await p.keyboard.press('Escape'); assert.equal(await card.locator('.card-overflow').isVisible(), false); assert.equal(await p.locator('.memo-card.open').count(), 1, 'Esc closes the list, not the card');
      // Folded, the card's line does not overflow either.
      await p.locator('.memo-card.open [data-memo-fold]').click(); await p.waitForFunction(() => !document.querySelector('.memo-card.open')); await p.waitForTimeout(200);
      now = await heads(); assert.ok(now.every(h => h.over <= 1 && h.out <= 0), 'a folded card too: ' + JSON.stringify(now));
      // A tool chosen in the list works as in the row — on a folded memo, the pin: taken out, then armed to be put in again.
      { const folded = `.memo-card[data-memo="${key}"]`, choose = async () => { await p.locator(folded + ' .card-more').evaluate(b => b.click()); await p.locator(folded + ' .card-overflow [data-memo-pin]').evaluate(b => b.click()); };
        const pinWas = await p.evaluate(k => notes[k + '#pin'], key); assert.ok(pinWas);
        await choose(); await p.waitForFunction(k => notes[k + '#pin'] === undefined, key); await p.waitForTimeout(150); assert.equal(await p.locator('.card-overflow:not([hidden])').count(), 0, 'the list closes after a choice');
        await p.locator(folded + ' .card-overflow [data-memo-pin]').waitFor({ state: 'attached' }); assert.match(await p.locator(folded + ' .card-overflow [data-memo-pin]').getAttribute('title'), /핀 꽂기/);
        await choose(); await p.waitForFunction(() => document.body.classList.contains('memo-pin-arming')); assert.equal(await p.locator('.memo-card.open').count(), 0, 'the memo stays folded');
        await p.evaluate(([k, pin]) => { inkDisarmMemoPin(); notes[k + '#pin'] = pin; refreshMemos(); inkRefreshAnnotationMarks(); return desktopNotes(); }, [key, pinWas]); }
      await p.evaluate(w => applyPanelWidth(w), Math.round(wide)); await p.waitForFunction(() => !document.querySelector('.reader-panel .memo-card.open .card-more')); await p.locator(`.memo-card[data-memo="${key}"]`).click(); await p.locator(`.memo-card.open[data-memo="${key}"]`).waitFor(); }
    // 모아 보기: one icon in the 메모 tab's head opens every memo in one large view, to read; the 요약 tab has the same, its four parts.
    { await p.locator('.memo-tab .memo-head [data-action="collect-memos"]').click(); await p.locator('#dialog[open] .note-collection').waitFor();
      assert.equal(await p.locator('#dialog .dialog-head').innerText().then(t => /메모 모아 보기/.test(t)), true); assert.match(await p.locator('#dialog .note-collection').innerText(), /핀으로 만든 메모/);
      assert.equal(await p.locator('#dialog .note-collection li').count(), await p.evaluate(() => memoKeysOf(state.selected).length)); assert.equal(await p.locator('#dialog .note-collection textarea, #dialog .note-collection input').count(), 0, 'for reading');
      assert.equal(await p.locator('#dialog [data-note-collection-window]').count(), 1); await photo(p.locator('#dialog'), 'memo-collection.png');
      // 새 창에서 보기: in a window wider than the list, the room left over is the same on both sides.
      { const [w] = await Promise.all([app.waitForEvent('window'), p.locator('#dialog [data-note-collection-window]').click()]); await w.locator('.note-collection').waitFor(); await w.setViewportSize({ width: 1400, height: 700 }); await w.waitForTimeout(150);
        const gap = await w.evaluate(() => { const m = document.querySelector('.annotation-window'), l = m.querySelector('.note-collection').getBoundingClientRect(), b = m.getBoundingClientRect(); return [Math.round(l.left - b.left), Math.round(b.right - l.right), Math.round(l.width)]; });
        assert.ok(gap[2] <= 860 && gap[0] > 100 && Math.abs(gap[0] - gap[1]) <= 2, 'centred: ' + gap); await photo(w, 'memo-collection-window.png'); await w.close(); }
      await p.evaluate(() => { if (dialog.open) dialog.close(); });
      await p.locator('[data-tab="요약"]').click(); await p.locator('.summary-tab .memo-head [data-action="collect-summary"]').click(); await p.locator('#dialog[open] .note-collection').waitFor();
      assert.equal(await p.locator('#dialog .note-collection li').count(), 4); assert.match(await p.locator('#dialog .note-collection').innerText(), /연구 질문[\s\S]*방법[\s\S]*결과[\s\S]*한계/);
      await p.evaluate(() => dialog.close());
      await p.locator('[data-tab="주석"]').click(); const all = p.locator('.annot-tab .memo-head [data-action="collect-annotations"]'); await all.waitFor(); assert.equal(await all.getAttribute('title'), '주석 모아 보기'); assert.equal(await all.locator('svg').count(), 1); assert.equal((await all.innerText()).trim(), '');
      // The two marks of the 주석 tab are icons that turn blue while on (no slide switch), without frames.
      { const mark = p.locator('.annot-tab [data-action="toggle-annotation-underlines"]'), was = await mark.getAttribute('aria-pressed'); assert.equal(await p.locator('.annot-tab .mark-switch').count(), 0);
        assert.equal(await mark.evaluate(b => getComputedStyle(b).borderTopWidth), '0px'); await mark.click(); assert.notEqual(await mark.getAttribute('aria-pressed'), was);
        const on = was === 'true' ? p.locator('.annot-tab [data-action="toggle-annotation-underlines"][aria-pressed="false"]') : mark; if (was === 'true') { await mark.click(); }
        assert.equal(await mark.getAttribute('aria-pressed'), 'true'); assert.deepEqual(await mark.evaluate(b => { const c = getComputedStyle(b), probe = document.createElement('i'); probe.style.color = 'var(--accent)'; document.body.append(probe); const accent = getComputedStyle(probe).color; probe.remove(); return c.color === accent; }), true, 'on, the icon is blue');
        await photo(p.locator('.annot-tab .memo-head'), 'head-annotations.png'); if (was !== 'true') await mark.click(); void on; }
      await p.locator('[data-tab="요약"]').click(); await photo(p.locator('.summary-tab .memo-head'), 'head-summary.png');
      // Every tab's head line tools are the same icon buttons (but for the AI pills): no frame, 28px, an 18px icon, a name on hover; and every tab's head line begins with its name as the same heading.
      { const tools = {}, pills = {}; for (const tab of ['서지', '첨부', '요약', 'AI', '주석', '메모', '태그']) { await p.locator(`.reader-panel [data-tab="${tab}"]`).click(); await p.waitForTimeout(120);
          pills[tab] = await p.locator('.reader-panel .head-tool.ai-pill').evaluateAll(n => n.map(b => [Math.round(b.getBoundingClientRect().height), getComputedStyle(b).borderTopWidth, b.textContent.trim()].join('/')));
          tools[tab] = await p.locator('.reader-panel .head-tool:not(.ai-pill)').evaluateAll(n => n.map(b => { const c = getComputedStyle(b), i = b.querySelector('.icon svg')?.getBoundingClientRect(); return [Math.round(b.getBoundingClientRect().width), Math.round(b.getBoundingClientRect().height), c.borderTopWidth, i ? Math.round(i.width) : 0, Boolean(b.title && b.getAttribute('aria-label')), b.textContent.trim()].join('/'); }));
          await photo(p.locator('.reader-panel'), `head-tab-${Object.keys(tools).length}.png`); }
        for (const [tab, list] of Object.entries(tools)) { assert.ok(list.length >= 1, tab + ' has head tools'); assert.deepEqual([...new Set(list)], ['28/28/0px/18/true/'], tab + ': ' + JSON.stringify(list)); }
        assert.deepEqual([tools['서지'].length, tools['첨부'].length, tools['태그'].length, tools['AI'].length], [4, 1, 1, 4]);
        // The summary and tag tabs' AI button is the named pill of the wide editors (AI 요약, AI 추천), on the same 28px line.
        assert.deepEqual(Object.fromEntries(Object.entries(pills).filter(([, list]) => list.length)), { '요약': ['28/0px/AI 요약'], '태그': ['28/0px/AI 추천'] });
        const heads = {}; for (const tab of ['서지', '첨부', '요약', '주석', '메모', '태그']) { await p.locator(`.reader-panel [data-tab="${tab}"]`).click(); await p.waitForTimeout(100); heads[tab] = await p.locator('.reader-panel h3').nth(1).evaluate(h => { const c = getComputedStyle(h); return [h.childNodes[0].textContent.trim(), c.fontSize, c.fontWeight, c.color].join('|'); }); }
        assert.deepEqual(Object.values(heads).map(h => h.split('|')[0]), ['서지정보', '첨부파일', '요약', '주석', '메모', '태그']); assert.equal(new Set(Object.values(heads).map(h => h.split('|').slice(1).join('|'))).size, 1, 'one heading style: ' + JSON.stringify(heads)); }
      await p.locator('[data-tab="메모"]').click(); await p.locator(`.memo-card[data-memo="${key}"]`).waitFor();
      // 메모 tab: 순서 · 모아 보기 · 새 메모, in that order; the order is chosen from a list under its icon.
      const second = await p.evaluate(() => { const k = newMemo('둘째', '둘째 메모'); openMemoKey = null; refreshMemos(); return k; });
      assert.deepEqual(await p.locator('.memo-tab .memo-head .memo-head-tools .head-tool').evaluateAll(n => n.map(b => b.dataset.action || (b.dataset.memoSortOpen !== undefined ? 'sort' : '?'))), ['sort', 'collect-memos', 'memo-new']);
      assert.equal(await p.locator('.memo-tab select').count(), 0); await p.locator('[data-memo-sort-open]').click(); await p.locator('.head-menu:not([hidden])').waitFor(); await photo(p.locator('.reader-panel'), 'head-memo-sort.png');
      assert.equal(await p.locator('.head-menu [aria-checked="true"]').getAttribute('data-memo-sort-choice'), 'custom'); await p.locator('.head-menu [data-memo-sort-choice="created-desc"]').click();
      assert.equal(await p.evaluate(() => localStorage.getItem('app-memo-sort')), 'created-desc'); assert.equal(await p.locator('.head-menu:not([hidden])').count(), 0);
      assert.deepEqual(await p.locator('.memo-card[data-memo]').evaluateAll(n => n.map(c => c.dataset.memo)), [second, key], 'the newest first');
      await p.locator('[data-memo-sort-open]').click(); await p.keyboard.press('Escape'); assert.equal(await p.locator('.head-menu:not([hidden])').count(), 0);
      await p.evaluate(async k => { localStorage.setItem('app-memo-sort', 'custom'); delete notes[k]; delete notes[k + '#title']; refreshMemos(); await desktopNotes(); }, second); }
    // 3. On a notebook page: the same.
    await p.locator('[data-mode="notebook"]').click(); await p.locator('.notebook-pane [data-action="nb-new"]').first().click();
    await p.locator('#nb-title').fill('핀 노트'); await p.locator('#dialog [data-action="nb-create"]').click(); await p.locator('.nb-page').first().waitFor();
    await add.click(); const nbBox = await p.locator('.nb-page').first().boundingBox(); await p.mouse.click(nbBox.x + nbBox.width * .5, nbBox.y + 120);
    await p.locator('.memo-card.open .field-live .cm-content').waitFor();
    const nbKey = await p.evaluate(() => document.querySelector('.memo-card.open').dataset.memo);
    assert.notEqual(nbKey, key); assert.equal(await p.evaluate(k => JSON.parse(notes[k + '#pin']).notebookId, nbKey), await p.evaluate(() => nb.doc.id), 'pinned on the notebook page');
    await p.waitForFunction(() => !!document.activeElement?.closest('.memo-card.open .field-live'));
    await p.keyboard.type('노트북 핀 메모'); await p.waitForFunction(k => notes[k] === '노트북 핀 메모', nbKey);
    await p.evaluate(() => desktopNotes()); await app.close();
    // 4. After a restart: the pin and the memo.
    p = await launch(); await reader(p);
    await p.locator('[data-mode="original"]').click().catch(() => {});
    await p.locator(`.original-pages [data-memo-pin-open="${key}"]`).waitFor(); assert.equal(await p.evaluate(k => notes[k], key), '핀으로 만든 메모');
    await app.close(); app = null;
    // 5. English at 800px: the tool row fits.
    p = await launch('en', 800); await reader(p);
    const fit = await p.evaluate(() => { const bar = document.querySelector('.reader-mode-toolbar'), b = bar.getBoundingClientRect(); return { label: document.querySelector('[data-action="memo-pin-new"]').getAttribute('aria-label'), inside: [...bar.querySelectorAll('.reader-annotate .pdf-tool')].every(t => { const r = t.getBoundingClientRect(); return r.right <= b.right + 1 && r.left >= b.left - 1; }), over: bar.scrollWidth - bar.clientWidth }; });
    assert.deepEqual(fit, { label: 'Add memo', inside: true, over: 0 }, 'fits in English at 800px');
    await photo(p, 'memo-add-en-800.png');
    await app.close(); app = null;
    console.log('Memo add smoke passed: 그림 설명 · 주석 추가 · 메모 추가 in that order; pressed, a pin is awaited and Esc leaves no memo; a click on a source or notebook page pins a new memo there, opened in the memo tab with the cursor in it, and the text is saved; kept after a restart; the tool row fits in English at 800px.');
  } catch (error) { console.error(error); process.exitCode = 1; try { await (await app?.firstWindow())?.screenshot({ path: path.join(os.tmpdir(), `${appName.id}-memo-add-failure.png`) }); } catch {} }
  finally { await app?.close().catch(() => {}); await fs.rm(temp, { recursive: true, force: true }); }
})();
