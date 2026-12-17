// End-to-end check of K-07 in the real Electron app with a simulated model:
// confirm-before-send, checked evidence, jumping to the cited paragraph,
// adopting into notes without replacing them, and results kept across restart.
// Model quality (whether a claim is really supported) needs a real model and
// human review; this test only covers the app's side of the contract.
const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const appName = require('../core/app-name.cjs');
const root = path.resolve(__dirname, '..');
(async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), `${appName.id}-ai-e2e-`)), vault = path.join(temp, 'vault'); await fs.mkdir(vault);
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica);
  for (const text of ['We study how layout affects reading speed.', 'Participants read two-column papers on tablets.', 'Reading speed rose by twelve percent with preserved layout.']) doc.addPage([600, 800]).drawText(text, { x: 40, y: 700, size: 12, font });
  await fs.writeFile(path.join(temp, 'study.pdf'), await doc.save());
  const doc2 = await PDFDocument.create(), font2 = await doc2.embedFont(StandardFonts.Helvetica); doc2.addPage([600, 800]).drawText('A second study found no difference in speed.', { x: 40, y: 700, size: 12, font: font2 });
  await fs.writeFile(path.join(temp, 'second.pdf'), await doc2.save());
  const executable = require('./app-executable.cjs')(root);
// Memos are folded until chosen: the first one is opened when a step needs the memo field.
const openNote = async p => { await p.locator('#note, .memo-card[data-memo], .memo-tab [data-action="memo-new"]').first().waitFor(); if (!await p.locator('#note').count()) await (await p.locator('.memo-card[data-memo]').count() ? p.locator('.memo-card[data-memo]').first() : p.locator('.memo-tab [data-action="memo-new"]')).click(); await p.locator('#note').waitFor({ state: 'attached' }); return p.locator('#note'); };
  const env = /utf-?8/i.test(process.env.LC_ALL || process.env.LANG || '') ? process.env : { ...process.env, LC_ALL: 'C.UTF-8', LANG: 'C.UTF-8' };
  let app;
  async function launch() {
    app = await electron.launch({ env, executablePath: executable, args: [...(process.env.APP_TEST_SOURCE === '1' ? [root] : []), '--no-sandbox', '--ozone-platform=headless', '--disable-gpu', `--user-data-dir=${path.join(temp, 'profile')}`], timeout: 20000 });
    const p = await app.firstWindow(); p.setDefaultTimeout(15000);
    p.on('pageerror', e => { console.error(e); process.exitCode = 1; }); p.on('console', m => { if (m.type() === 'error') console.error('renderer:', m.text()); });
    await app.evaluate(({ app, dialog }) => {
      globalThis.openQueue = []; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: globalThis.openQueue.shift() });
      const { ChatGPT } = process.getBuiltinModule('module').createRequire(app.getAppPath() + '/package.json')('./desktop/chatgpt.cjs');
      globalThis.requests = [];
      ChatGPT.prototype.status = () => ({ connected: true, usable: true, email: 'fixture@example.test', persistent: false });
      ChatGPT.prototype.models = async () => [{ id: 'fixture-model', name: 'Fixture GPT' }];
      // Cites the first block it was sent, plus one id that does not exist.
      ChatGPT.prototype.respond = async (_model, input, instructions, signal, onDelta) => {
        // A question comes as the paper (text and page pictures) and then the question: read as one.
        const body = input.reduce((all, m) => { const c = m.content, t = typeof c === 'string' ? c : (c.find(x => x.type === 'input_text') || {}).text; try { Object.assign(all, JSON.parse(t)); } catch { /* not JSON */ } if (Array.isArray(c)) all.sentImages = (all.sentImages || 0) + c.filter(x => x.type === 'input_image').length; return all; }, {});
        // A question asked about a result (the AI panel's 질문하기): a plain Markdown answer.
        if (/Answer the researcher's question\. paperTitle/.test(instructions)) { globalThis.requests.push(body); return '이어서 답합니다: 12%는 평균입니다.'; } if (body.paperSample) { globalThis.requests.push(body); return JSON.stringify({ keywords: [] }); } const blocks = body.blocks || body.context || body.evidence || body.papers[0].blocks; globalThis.requests.push(body);
        const first = blocks[0].id, last = blocks.at(-1).id;
        // A slow answer: its first statement comes, then nothing until it is cancelled.
        if (/천천히/.test(body.question || '')) { onDelta?.(`{"answer":[{"text":"먼저 온 문장입니다.","basis":"paper","evidence":["${last}"]},{"text":"쓰는 중`); return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })); }
        if (/Compare the research papers/.test(instructions)) { const [a, b] = body.papers; return JSON.stringify({ rows: [{ aspect: '결과', cells: [{ paper: 'P1', text: '속도 증가', basis: 'paper', evidence: [a.blocks.at(-1).id] }, { paper: 'P2', text: '차이 없음', basis: 'paper', evidence: [b.blocks[0].id, a.blocks[0].id] }] }] }); }
        if (/Summarize/.test(instructions)) return JSON.stringify({ question: [{ text: '레이아웃이 읽기 속도에 미치는 영향', basis: 'paper', evidence: [first] }], result: [{ text: '읽기 속도 12% 증가', basis: 'paper', evidence: [last, 'p99-b9'] }, { text: '근거 없는 주장', basis: 'paper', evidence: [] }] });
        if (/selected passage/.test(instructions)) return JSON.stringify({ translation: '참가자는 태블릿에서 읽었다.', explanation: [{ text: '태블릿 환경입니다.', basis: 'paper', evidence: [first] }] });
        // A question the paper does not answer: an answer from the field's knowledge, with its source.
        if (/표본 크기/.test(body.question)) return JSON.stringify({ answer: [{ text: '표본은 $n = 48$ 명이고, 효과 크기는 $\\frac{\\bar{x}_1 - \\bar{x}_2}{s}$ 로 잽니다.', basis: 'paper', evidence: [last] }], insufficient: false });
        if (/quantum/.test(body.question)) return JSON.stringify({ answer: [{ text: '양자 색역학은 이 논문의 주제가 아닙니다.', basis: 'model', evidence: [], source: 'Peskin & Schroeder (1995)' }], insufficient: true });
        return JSON.stringify({ answer: [{ text: '12% 빨라졌습니다.', basis: 'paper', evidence: [last] }], insufficient: false });
      };
    });
    return p;
  }
  try {
    let p = await launch();
    await app.evaluate((_, v) => globalThis.openQueue.push([v]), vault); await p.locator('[data-action="storage"]').first().click();
    await app.evaluate((_, f) => globalThis.openQueue.push([f]), path.join(temp, 'study.pdf')); await p.locator('[data-action="add-files"]').first().click();
    await p.locator('.paper-item').click(); await p.locator('.original-pages .page[data-page="1"] .textLayer span').first().waitFor();
    await (await openNote(p)).fill('내가 쓴 메모'); await p.locator('#saved').filter({ hasText: '저장소에 저장됨' }).waitFor();
    await p.locator('[data-tab="요약"]').click(); await p.locator('.insight-panel').waitFor({ state: 'attached' });

    // The 요약 tab: AI 요약 · ⓘ and the 연결·모델 chip (which says where the text goes) over the four summary parts; the
    // questions are in the AI tab. Nothing is sent before a request; AI 요약 then goes at once with the chip's choice
    // (no confirmation dialog).
    assert.deepEqual(await p.locator('.reader-panel .tabs button').evaluateAll(n => n.map(b => b.textContent)), ['서지', '첨부', '요약', 'AI', '주석', '메모', '태그']);
    assert.equal(await p.locator('.summary-tab #insight-question, .insight-panel #insight-question').count(), 0, 'no question box in the 요약 tab');
    // The head line's tools: the AI 요약 icon and 모아 보기, without frames. The icon opens the form (a request box, ⓘ, send, the chip under it); pressed again it closes.
    assert.deepEqual(await p.locator('.summary-tab .memo-head .memo-head-tools > *').evaluateAll(n => n.map(x => x.dataset.action)), ['ai-summary-open', 'collect-summary']);
    assert.equal(await p.locator('.summary-tab .memo-head .head-tool').first().evaluate(b => getComputedStyle(b).borderTopWidth), '0px'); assert.equal(await p.locator('.insight-summary-form').count(), 0);
    await p.locator('[data-action="ai-summary-open"]').click(); await p.locator('#insight-summary-request').waitFor(); assert.equal(await p.locator('[data-action="ai-summary-open"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await p.evaluate(() => document.activeElement?.id), 'insight-summary-request'); await p.locator('[data-action="ai-summary-open"]').click(); assert.equal(await p.locator('.insight-summary-form').count(), 0);
    await p.locator('[data-action="ai-summary-open"]').click();
    const chip = p.locator('[data-model-chip="ask-model"]'); await chip.waitFor();
    assert.match(await chip.innerText(), /Fixture GPT[\s\S]*ChatGPT 웹 계정/); await p.waitForFunction(() => /fixture@example\.test\)로 보냅니다/.test(document.querySelector('[data-model-chip="ask-model"]')?.title || ''));
    assert.equal(await app.evaluate(() => globalThis.requests.length), 0);
    // What is asked of the summary goes with the paper, and is kept with the result.
    await p.locator('#insight-summary-request').fill('방법을 자세히'); await p.keyboard.press('Enter'); await p.locator('.insight-card').waitFor();
    assert.equal(await app.evaluate(() => globalThis.requests.find(b => b.request)?.request), '방법을 자세히'); assert.equal(await p.evaluate(() => insightState.results.get(targetKey())[0].request), '방법을 자세히');
    assert.equal(await p.locator('.insight-summary-form').count(), 0, 'sent, the form closes'); assert.equal(await p.evaluate(() => insightState.summaryRequest.size), 0);
    assert.equal(await p.locator('#dialog[open]').count(), 0, 'no confirmation dialog');
    const card = await p.locator('.insight-card').first().textContent();
    assert.match(card, /전체 3쪽/); assert.match(card, /근거 부족/); assert.match(card, /존재하지 않는 근거 1개는 제외/);
    assert.deepEqual(await p.locator('.insight-card .evidence').allTextContents(), ['p.1', 'p.3']);
    await p.locator('.insight-card .evidence').last().click(); await p.locator('.original-pages .page[data-page="3"] .ai-evidence').waitFor();
    // An AI summary goes into the tab's four summary parts as it comes when they are empty (they are here), and they
    // show it at once. Parts with writing are left alone (tests/language-smoke.cjs).
    await p.locator('#toast').filter({ hasText: '요약 칸' }).waitFor();
    assert.match(await p.locator('.summary-card[data-summary="0"] .memo-line').innerText(), /레이아웃이 읽기 속도에 미치는 영향/, 'the parts are filled and drawn again at once');
    assert.equal((await p.evaluate(() => notes[`${state.selected}-summary-0`])).match(/\[AI 요약/g).length, 1, 'once');
    assert.deepEqual(await p.locator('.insight-card.open footer button').allTextContents(), ['요약 칸에 넣기', '메모로 저장'], 'a summary can still be put in again, or saved as a memo');
    // 메모로 저장 always makes a memo of its own (the whole result, its parts named), and says where it went.
    const memosBefore = await p.evaluate(() => memoKeysOf(state.selected).length);
    await p.locator('.insight-card.open [data-ai-adopt]').click(); await p.locator('#toast').filter({ hasText: '새 메모로 저장했습니다' }).waitFor();
    assert.equal(await p.evaluate(() => memoKeysOf(state.selected).length), memosBefore + 1, 'one new memo');
    const saved = await p.evaluate(() => { const keys = memoKeysOf(state.selected); return { title: notes[keys.at(-1) + '#title'], text: notes[keys.at(-1)] }; });
    assert.equal(saved.title, 'AI 요약'); assert.match(saved.text, /\*\*연구 질문\*\*\n• 레이아웃이 읽기 속도에 미치는 영향 \[p\.1\]/); assert.match(saved.text, /\*\*결과\*\*/);
    await p.locator('#toast [data-open-memo]').click(); await p.locator('.reader-panel [data-tab="메모"].active').waitFor();
    await p.locator('[data-tab="요약"]').click();
    // The summary shows its four parts as cards; a card shows its first line (not the AI tag) and opens on a click.
    assert.equal(await p.locator('.summary-card').count(), 4); assert.equal(await p.locator('.summary-tab textarea').count(), 0, 'all folded');
    assert.match(await p.locator('.summary-card[data-summary="0"] .memo-line').innerText(), /레이아웃이 읽기 속도에 미치는 영향/);
    // A folded summary card shows what a folded memo does: 넓게 편집 · 새 창 in the row, AI under ⋯.
    { const tools = c => c.evaluate(card => [...card.querySelectorAll('.memo-actions>button')].map(b => b.matches('.card-more') ? 'more' : b.matches('[data-summary-wide],[data-insight-wide]') ? 'wide' : b.matches('[data-memo-window],[data-insight-window]') ? 'window' : b.matches('[data-ai-remove]') ? 'trash' : 'other'));
      const sc = p.locator('.summary-card[data-summary="1"]'); await sc.locator('.card-more').waitFor(); assert.deepEqual(await tools(sc), ['wide', 'window', 'more']);
      assert.equal(await sc.locator('.card-overflow [data-memo-ai]').count(), 1, 'AI under ⋯');
      if (await p.locator('.insight-results-panel .insight-card:not(.open)').count()) { const ic = p.locator('.insight-results-panel .insight-card:not(.open)').first(); await ic.locator('.card-more').waitFor(); assert.deepEqual(await tools(ic), ['wide', 'window', 'trash', 'more'], 'a folded AI summary too'); assert.equal(await ic.locator('.card-overflow [data-insight-ai]').count(), 1); }
      const [win] = await Promise.all([app.waitForEvent('window'), sc.locator('[data-memo-window]').click()]); await win.waitForLoadState(); await win.close(); assert.equal(await p.locator('.summary-card.open').count(), 0, 'the window button does not open the card'); }
    await p.locator('.summary-card[data-summary="0"]').click(); await p.locator('.summary-card.open[data-summary="0"] .field-live').waitFor();
    assert.match(await p.locator('#summary-0').inputValue(), /레이아웃이 읽기 속도에 미치는 영향 \[p\.1\]/);
    await p.locator('.summary-card[data-summary="2"]').click(); await p.locator('.summary-card.open[data-summary="2"]').waitFor(); assert.equal(await p.locator('.summary-card.open').count(), 1, 'one open at a time');
    assert.match(await p.locator('#summary-2').inputValue(), /\(근거 부족\)/);
    await p.keyboard.press('Escape'); await p.locator('.summary-card.open').waitFor({ state: 'detached' });
    await p.locator('[data-tab="메모"]').click(); assert.equal(await p.evaluate(() => notes[`${state.selected}-메모`]), '내가 쓴 메모', 'adoption never touches other notes');

    // A passage is asked about from its annotation: select, 주석 추가 (N), then AI에게 묻기 in the form.
    // There is no 선택 설명 button in the 요약 tab and no AI 설명 in the selection's bar any more.
    await p.locator('[data-tab="요약"]').click(); assert.equal(await p.locator('[data-action="ai-explain"]').count(), 0); assert.equal(await p.evaluate(() => INK_TEXT_ITEMS.some(item => item[0] === 'explain') || 'KeyE' in INK_TEXT_KEYS), false);
    await p.evaluate(() => { const span = document.querySelector('.original-pages .page[data-page="2"] .textLayer span'), range = document.createRange(); range.selectNodeContents(span); getSelection().removeAllRanges(); getSelection().addRange(range); });
    await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press('e'); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => document.querySelector('#dialog').open), false, 'E does nothing now');
    await p.keyboard.press('n'); await p.locator('#annotation-quote').waitFor(); assert.match(await p.locator('#annotation-quote').inputValue(), /Participants read two-column/);
    await p.locator('#dialog [data-action="save-annotation-ask"]').click();
    // The annotation is saved with its passage (no text of its own yet) and opens in the wide editor with the AI panel.
    await p.locator('.annotation-editor-dialog .note-ai:not([hidden]) #editor-ai-instruction').waitFor();
    // The form's own close event may arrive after the editor opened (it is queued; how late depends on the machine): such
    // a late close of an earlier opening leaves the editor and its AI panel as they are.
    await p.evaluate(() => document.querySelector('#dialog').dispatchEvent(new Event('close'))); await p.waitForTimeout(150);
    assert.equal(await p.evaluate(() => document.querySelector('#dialog').open && document.querySelector('#dialog').classList.contains('annotation-editor-dialog')), true, 'a late close leaves the editor open');
    await p.locator('.annotation-editor-dialog .note-ai:not([hidden]) #editor-ai-instruction').waitFor({ timeout: 2000 });
    assert.equal(await p.locator('.annotation-editor-dialog #editor-ai-selection').isChecked(), true, 'the quoted passage goes with the question');
    await p.locator('#editor-ai-instruction').fill('이 문장을 설명해 줘'); await p.locator('[data-editor-ai-send]').click(); await p.locator('[data-editor-ai-take="append"]').click();
    const passageRequest = await app.evaluate(() => globalThis.requests.at(-1));
    assert.match(passageRequest.selection, /Participants read two-column/); assert.equal(passageRequest.page, 2); assert.equal(passageRequest.question, '이 문장을 설명해 줘');
    assert.ok(passageRequest.passages.some(x => x.page === 2 && /Participants read/.test(x.text)), 'the open paper\'s paragraphs for the question go along, with their pages');
    await p.waitForFunction(() => itemAnnotations.some(a => a.page === 2 && /Participants read/.test(a.quote) && /이어서 답합니다/.test(a.body)));
    // 내보내기 from a dialog's title row, as Markdown (the save dialog answered with a file in the test's folder).
    const exported = async name => { const out = path.join(temp, name + '.md'); await app.evaluate(({ dialog }, out) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: out }); }, out);
      await p.locator('#dialog .dialog-head [data-export-toggle]').click(); await p.locator('#dialog .export-menu [data-export="md"]').click();
      await p.waitForFunction(() => /마크다운으로 저장했습니다/.test(document.querySelector('#toast')?.textContent || '')); await p.evaluate(() => { document.querySelector('#toast').textContent = ''; }); return fs.readFile(out, 'utf8'); };
    { const text = await exported('annotation'); assert.ok(/^# /.test(text) && /> .*Participants read/.test(text) && /\(p\. 2\)/.test(text) && /이어서 답합니다/.test(text), 'an annotation is written with its quote, its page and its note: ' + text.slice(0, 300)); }
    await p.locator('.annotation-editor-dialog [data-md-view="live"]').click(); await p.locator('#dialog [data-action="close"]').first().click();
    // A card's head line in a narrow panel (240px): nothing overflows the line or sticks out of the card, and the tools
    // that do not fit are under ⋯, where one chosen works. `cards` picks the cards; the width is put back after.
    const narrowHeads = async (cards, what) => {
      const size = await p.evaluate(() => ({ width: innerWidth, height: innerHeight })); await p.setViewportSize({ width: 1300, height: size.height }); await p.waitForTimeout(300); // wide enough for the panel's width to be its own (under 950px it is fixed)
      const wide = await p.evaluate(() => document.querySelector('.reader-panel').getBoundingClientRect().width);
      await p.evaluate(() => applyPanelWidth(240)); await p.waitForTimeout(450); const at = await p.evaluate(() => [innerWidth, Math.round(document.querySelector('.reader-panel').getBoundingClientRect().width)]); assert.ok(at[1] <= 250, 'the panel is narrow: ' + at);
      const heads = await p.evaluate(sel => [...document.querySelectorAll(sel)].map(c => { const h = c.querySelector('.memo-card-head'), a = h.querySelector('.memo-actions'); return { open: c.classList.contains('open'), over: h.scrollWidth - h.clientWidth, out: Math.round(a.getBoundingClientRect().right - c.getBoundingClientRect().right), row: [...a.children].filter(x => !x.matches('.card-overflow')).length, under: a.querySelector('.card-overflow')?.children.length || 0 }; }), cards);
      assert.ok(heads.length && heads.every(h => h.over <= 1 && h.out <= 0), what + ': nothing sticks out at 240px: ' + JSON.stringify(heads));
      if (process.env.APP_PHOTO_DIR) await p.screenshot({ path: path.join(process.env.APP_PHOTO_DIR, 'narrow-' + what + '.png') });
      return { heads, back: async () => { await p.evaluate(w => applyPanelWidth(w), Math.round(wide)); await p.setViewportSize(size); await p.waitForTimeout(350); } };
    };
    // An annotation card, folded and open, in a narrow panel; the open one's ⋯ holds its last tools, and 넓게 편집 chosen there opens the editor.
    { await p.locator('[data-tab="주석"]').click(); await p.locator('.memo-card.annot').first().waitFor(); if (await p.locator('.memo-card.annot.open').count()) await p.locator('.memo-card.annot.open [data-annot-fold]').click();
      let n = await narrowHeads('.reader-panel .memo-card.annot', 'annotation-folded'); await n.back();
      await p.locator('.memo-card.annot').first().click(); await p.locator('.memo-card.annot.open').waitFor();
      n = await narrowHeads('.reader-panel .memo-card.annot', 'annotation-open'); const open = n.heads.find(h => h.open); assert.ok(open.under >= 2, 'an open annotation card has tools under ⋯: ' + JSON.stringify(open));
      await p.locator('.memo-card.annot.open .card-more').click(); assert.match(await p.locator('.memo-card.annot.open .card-overflow').innerText(), /삭제/);
      await p.locator('.memo-card.annot.open .card-overflow [data-annot-window], .memo-card.annot.open .card-overflow [data-edit-annotation]').first().evaluate(b => b.dataset.editAnnotation !== undefined);
      await p.keyboard.press('Escape'); assert.equal(await p.locator('.card-overflow:not([hidden])').count(), 0);
      await n.back(); assert.equal(await p.locator('.reader-panel .memo-card.open .card-more').count(), 0, 'widened, the tools are back in the row');
      // Its pin on the page opens the card (a folded one too), with what was typed kept.
      const id = await p.locator('.memo-card.annot.open').getAttribute('data-annotation-card'), body = await p.evaluate(id => itemAnnotations.find(a => a.id === id).body, id);
      await p.locator('.memo-card.annot.open [data-annot-fold]').click(); await p.locator('.memo-card.annot.open').waitFor({ state: 'detached' });
      await p.locator(`.original-pages [data-annotation-pin="${id}"]`).first().click();
      await p.waitForFunction(id => { const c = document.querySelector(`[data-annotation-card="${CSS.escape(id)}"]`); return c && c.classList.contains('open') && c.classList.contains('flash'); }, id);
      assert.equal(await p.evaluate(id => itemAnnotations.find(a => a.id === id).body, id), body); }
    await p.locator('.memo-card.annot').filter({ has: p.locator('[data-annotation-page="2"]') }).waitFor();

    // The AI tab: a conversation with the paper. The memo AI's composer (the box, ⤢ and send under it, the chip under
    // that) stays at the panel's foot, the conversation above it, newest at the bottom.
    await p.locator('[data-tab="AI"]').click(); await p.locator('.insight-chat').waitFor();
    // Opening the tab makes the page pictures in the background (nothing shows); the first question then uses them.
    await p.waitForFunction(() => insightState.pageImages?.images?.length === 3 && !insightState.pageJob, null, { timeout: 15000 });
    assert.equal(await p.locator('.insight-chat .insight-status').count(), 0, 'made quietly');
    await p.evaluate(() => { window.prefetchedPictures = insightState.pageImages.images; });
    assert.match(await p.locator('.chat-empty').first().textContent(), /무엇이든 물어보세요/); assert.equal(await p.locator('.chat-note').count(), 0, 'no long note under it'); assert.equal(await p.locator('.chat-title').textContent(), '새 대화');
    assert.equal(await p.locator('.chat-compose .insight-ask + .insight-under [data-model-chip="ask-model"]').count(), 1, 'the chip right under the box');
    // A connection whose models could not be listed (a key that no longer works) shows no notice, under the chip or in its list.
    await p.evaluate(() => { modelGroupsShown = [...modelGroupsShown, { id: 'claude-api', label: 'Claude API', kind: 'api', models: [], error: 'Claude API 키가 올바르지 않거나 권한이 없습니다. 설정에서 키를 확인하세요.' }]; refreshInsightChip(); });
    assert.doesNotMatch(await p.locator('.insight-chat').innerText(), /키가 올바르지 않거나/);
    await p.locator('[data-model-chip="ask-model"]').click(); await p.locator('.note-ai-menu').waitFor(); assert.doesNotMatch(await p.locator('.note-ai-menu').innerText(), /Claude API|키가 올바르지 않거나/);
    await p.keyboard.press('Escape'); await p.evaluate(() => { modelGroupsShown = modelGroupsShown.filter(g => g.id !== 'claude-api'); refreshInsightChip(); });
    assert.deepEqual(await p.locator('.insight-ask > *').evaluateAll(n => n.map(x => x.tagName === 'TEXTAREA' ? 'textarea' : x.className)), ['textarea', 'note-ai-composer-bar']);
    assert.deepEqual(await p.locator('.insight-ask .note-ai-composer-bar > *').evaluateAll(n => n.map(x => x.matches('[data-insight-ask-wide]') ? 'wide' : x.className)), ['wide', 'composer-icon composer-send']);
    assert.equal(await p.locator('#insight-question').getAttribute('maxlength'), null, 'no character cap in the box');
    // The composer's bottom line drags the box taller (no corner grip: over the line the pointer is the up-down arrow); the height is kept (typing does not shrink it, a redraw keeps it), and dragged back it is small again.
    { const box = p.locator('#insight-question'), frame = p.locator('.chat-compose .insight-ask.note-ai-composer'), drag = async by => { const b = await frame.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height - 3; await p.mouse.move(x, y); assert.equal(await frame.evaluate(f => f.classList.contains('edge-resize') && getComputedStyle(f).cursor), 'ns-resize'); await p.mouse.down(); await p.mouse.move(x, y + by, { steps: 5 }); await p.mouse.up(); return (await box.boundingBox()).height; };
      assert.equal(await box.evaluate(a => getComputedStyle(a).resize), 'none'); { const b = await frame.boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + 14); assert.equal(await frame.evaluate(f => f.classList.contains('edge-resize')), false, 'only the bottom line'); }
      const small = (await box.boundingBox()).height, tall = await drag(120); assert.ok(tall > small + 90, `the line drags the box taller (${small} -> ${tall})`);
      await box.fill('짧은 질문'); assert.ok(Math.abs((await box.boundingBox()).height - tall) < 3, 'typing keeps the chosen height');
      await p.evaluate(() => refreshInsightPanel()); assert.ok(Math.abs((await p.locator('#insight-question').boundingBox()).height - tall) < 3, 'drawn again at the chosen height');
      await box.fill(''); const back = await drag(-200); assert.ok(back < small + 12, `dragged back, it is small again (${back})`);
      await p.evaluate(() => refreshInsightPanel()); assert.ok((await p.locator('#insight-question').boundingBox()).height < small + 12); }
    assert.equal(await p.locator('[data-chat-new]').isDisabled(), true, 'nothing to start over from'); assert.equal(await p.locator('[data-chat-memo=""]').isDisabled(), true);
    // The box takes several lines (Shift+Enter) and grows with them; Enter sends. The paper goes whole, so a question the
    // paper does not answer is still answered, from the field's knowledge with its source.
    const before = await app.evaluate(() => globalThis.requests.length), ask = p.locator('#insight-question');
    const twoLines = await ask.evaluate(n => n.offsetHeight);
    await ask.fill('1\n2\n3\n4'); assert.ok(await ask.evaluate(n => n.offsetHeight) > twoLines, 'the box grows with its lines'); await ask.fill('');
    await ask.click(); await p.keyboard.type('quantum'); await p.keyboard.press('Shift+Enter'); await p.keyboard.type('chromodynamics');
    assert.equal(await ask.inputValue(), 'quantum\nchromodynamics');
    await p.evaluate(() => refreshInsightPanel()); assert.equal(await ask.inputValue(), 'quantum\nchromodynamics', 'a redraw keeps what is written');
    await p.locator('[data-tab="메모"]').click(); await p.locator('[data-tab="AI"]').click(); assert.equal(await ask.inputValue(), 'quantum\nchromodynamics', 'and so does another tab');
    await ask.focus(); await p.keyboard.press('Enter');
    await p.locator('.chat-turn').filter({ hasText: '직접적인 답이 없어' }).filter({ hasText: '출처: Peskin & Schroeder (1995)' }).waitFor();
    assert.equal(await ask.inputValue(), '', 'a question sent leaves the box');
    assert.equal(await p.evaluate(() => { const panel = document.querySelector('.reader-panel'); return panel.scrollWidth <= panel.clientWidth; }), true, 'the conversation fits the panel\'s width (the notice wraps)');
    assert.equal(await p.locator('.chat-turn .chat-q').first().textContent(), 'quantum\nchromodynamics', 'its lines are kept');
    assert.equal(await app.evaluate(() => globalThis.requests.length), before + 1, 'no search-word round: the paper went whole');
    const first = await app.evaluate(() => globalThis.requests.at(-1)); assert.deepEqual([...new Set(first.evidence.map(b => b.page))], [1, 2, 3]); assert.equal(first.conversation, undefined, 'nothing earlier to send');
    // Every page goes as a picture too (as Claude reads a PDF), with the paper's text; the answer says so.
    assert.deepEqual(first.pageImages, [1, 2, 3]); assert.equal(first.sentImages, 3); assert.equal(await p.evaluate(() => insightState.pageImages.images === window.prefetchedPictures), true, 'the pictures made when the tab opened, not made again'); assert.match(await p.locator('.chat-turn').first().textContent(), /쪽 그림 3장/);
    assert.deepEqual(await p.locator('.chat-title').evaluate(n => [n.value, n.placeholder]), ['', 'quantum chromodynamics'], 'the conversation is named by its first question');
    // Pressed, the title field takes the name it goes by (selected) so it is edited, not typed anew; left as it was, it is not saved as a title.
    await p.locator('.chat-title').focus(); assert.deepEqual(await p.locator('.chat-title').evaluate(n => [n.value, n.selectionStart, n.selectionEnd]), ['quantum chromodynamics', 0, 22]);
    await p.locator('.chat-title').press('Enter'); await p.waitForTimeout(200); assert.deepEqual(await p.locator('.chat-title').evaluate(n => [n.value, n.placeholder]), ['', 'quantum chromodynamics']); assert.equal(await p.evaluate(() => (insightState.results.get(targetKey()) || []).some(r => r.title)), false);
    // An answer shows as it is written; 취소 stops it without an error, and the question goes back to its box.
    await ask.fill('천천히 답해 주세요'); await ask.focus(); await p.keyboard.press('Enter');
    await p.locator('.chat-turn.pending .chat-live').filter({ hasText: '먼저 온 문장입니다.' }).waitFor();
    assert.match(await p.locator('.chat-turn.pending .chat-progress').textContent(), /답변을 받는 중… \d+자/);
    await p.locator('.chat-turn.pending [data-action="ai-cancel"]').click(); await p.locator('.chat-turn.pending').waitFor({ state: 'detached' });
    assert.equal(await p.evaluate(() => insightState.error), '', 'a cancel is not an error'); assert.doesNotMatch(await p.locator('.insight-chat').innerText(), /aborted/i);
    assert.equal(await ask.inputValue(), '천천히 답해 주세요'); await ask.fill('');
    // ⤢ 넓게 쓰기: the same composer and chip in a large dialog, in step with the panel's box; closing keeps the draft,
    // Enter there sends it with that chip's choice, as the box does.
    await ask.fill('reading'); await p.locator('[data-insight-ask-wide]').click();
    const wide = p.locator('#dialog.insight-question-dialog #insight-question-wide'); await wide.waitFor();
    assert.equal(await wide.inputValue(), 'reading'); assert.ok(await p.evaluate(() => dialog.getBoundingClientRect().width) > 500, 'a wide dialog');
    assert.equal(await p.evaluate(() => getComputedStyle(dialog).resize), 'both');
    await wide.press('End'); await p.keyboard.type(' speed'); assert.equal(await ask.inputValue(), 'reading speed', 'the panel\'s box follows');
    assert.match(await p.locator('#dialog [data-model-chip="ask-model-wide"]').innerText(), /Fixture GPT/); assert.equal(await wide.getAttribute('maxlength'), null);
    assert.equal(await p.locator('#dialog .insight-question-wide .note-ai-composer [data-insight-wide-send]').count(), 1);
    await p.keyboard.press('Escape'); await p.waitForFunction(() => !dialog.open); assert.equal(await ask.inputValue(), 'reading speed', 'closing keeps the draft');
    await p.waitForFunction(() => !dialog.classList.contains('insight-question-dialog') && !dialog.style.width, null, { timeout: 3000 }); // the close event comes a moment after the dialog closes
    await p.locator('[data-insight-ask-wide]').click(); await wide.waitFor(); assert.equal(await wide.inputValue(), 'reading speed');
    // Sent from the large view, the answer comes in it (the dialog stays, the conversation above its box), and in the panel.
    await p.keyboard.press('Enter'); await p.locator('#dialog .chat-wide-thread .chat-turn:not(.pending)').filter({ hasText: '12% 빨라졌습니다' }).waitFor();
    assert.ok(await p.evaluate(() => dialog.open), 'the large view stays open for the answer'); assert.equal(await wide.inputValue(), '', 'its box is emptied');
    await p.waitForFunction(() => !document.querySelector('#insight-question-wide').disabled);
    assert.ok(await p.evaluate(() => { const t = document.querySelector('#dialog .chat-wide-thread'); return t.scrollHeight - t.scrollTop - t.clientHeight < 48; }), 'the answer in view');
    await p.keyboard.press('Escape'); await p.waitForFunction(() => !dialog.open);
    await p.waitForFunction(() => !dialog.classList.contains('insight-question-dialog'), null, { timeout: 3000 });
    assert.equal(await p.evaluate(() => dialog.classList.contains('insight-question-dialog')), false, 'the dialog is back to its usual size');
    await p.locator('.chat-turn').filter({ hasText: '12% 빨라졌습니다' }).waitFor();
    // The second question goes with the first turn (question and answer, with its source), after the paper and before
    // the question, so the paper is the same opening each time (prompt cache).
    const second = await app.evaluate(() => globalThis.requests.at(-1));
    assert.deepEqual(second.conversation.map(t => t.question), ['quantum\nchromodynamics']); assert.match(second.conversation[0].answer, /양자 색역학은 이 논문의 주제가 아닙니다\. \[background: Peskin & Schroeder \(1995\)\]/);
    assert.deepEqual(Object.keys(second).slice(0, 3), ['title', 'pageImages', 'evidence']); assert.equal(Object.keys(second).at(-1), 'question'); assert.equal(second.sentImages, 3, 'the pictures made once go again');
    assert.deepEqual(await p.locator('.chat-turn .chat-q').allTextContents(), ['quantum\nchromodynamics', 'reading speed'], 'oldest first');
    assert.match(await p.locator('.chat-turn').last().textContent(), /전체 3쪽/);
    // The head's tools: 지난 대화 · 메모로 보내기 · 새 대화 · 새 창에서 보기 (the conversation in a window of its own).
    assert.deepEqual(await p.locator('.chat-head .chat-tools > *').evaluateAll(n => n.map(x => Object.keys(x.dataset)[0])), ['chatThreads', 'chatMemo', 'chatNew', 'chatWindow']);
    { const [own] = await Promise.all([app.waitForEvent('window'), p.locator('.chat-head [data-chat-window]').click()]); await own.locator('.chat-turn').first().waitFor(); assert.equal(await own.locator('.chat-turn').count(), 2); await own.close(); }
    // The conversation's name is typed over its title, kept in the record of its first question, and shown in 지난 대화; emptied, the question names it again.
    await p.locator('.chat-title').fill('색역학 대화'); await p.locator('.chat-title').press('Enter'); await p.waitForFunction(() => (insightState.results.get(targetKey()) || []).some(r => r.title === '색역학 대화'));
    assert.equal(await p.locator('.chat-title').inputValue(), '색역학 대화'); await p.locator('[data-chat-threads]').click(); assert.match(await p.locator('.chat-thread-item.active').textContent(), /색역학 대화/); await p.locator('[data-chat-threads]').click();
    assert.equal(JSON.parse(await fs.readFile((await fs.readdir(path.join(vault, appName.vaultDir, 'ai'))).map(n => path.join(vault, appName.vaultDir, 'ai', n))[0], 'utf8')).results.filter(r => r.title === '색역학 대화').length, 1, 'saved in the vault');
    await p.locator('.chat-title').fill(''); await p.locator('.chat-title').press('Enter'); await p.waitForFunction(() => !(insightState.results.get(targetKey()) || []).some(r => r.title)); assert.equal(await p.locator('.chat-title').getAttribute('placeholder'), 'quantum chromodynamics');
    // 메모로: a turn goes into a new memo (the AI head, the question, the statements with their pages).
    const memoCount = () => p.evaluate(() => memoKeysOf(state.selected).length), lastMemo = () => p.evaluate(() => { const keys = memoKeysOf(state.selected); return { key: keys.at(-1), title: notes[keys.at(-1) + '#title'], text: notes[keys.at(-1)] }; });
    const memos0 = await memoCount();
    await p.locator('.chat-turn').last().locator('[data-chat-memo]').click(); await p.locator('#toast').filter({ hasText: '새 메모로 보냈습니다' }).waitFor();
    assert.equal(await memoCount(), memos0 + 1); let sent = await lastMemo();
    assert.equal(sent.title, 'Q. reading speed'); assert.match(sent.text, /^\[AI 질문 · fixture-model · [^\]]+\]\n\*\*Q\.\*\* reading speed\n• 12% 빨라졌습니다\. \[p\.3\]$/);
    // 메모 보기 on that notice: the memo tab shows the memo from its head, wherever the panel was scrolled for the conversation.
    { const text = sent.text; await p.evaluate(([k, long]) => { setNote(k, long); const panel = document.querySelector('#notes-panel'); panel.scrollTop = panel.scrollHeight; }, [sent.key, Array.from({ length: 40 }, (_, i) => `line ${i + 1}`).join('\n\n')]);
      await p.locator('#toast [data-open-memo]').click(); await p.locator(`.memo-card.open[data-memo="${sent.key}"]`).waitFor();
      await p.waitForFunction(k => { const card = document.querySelector(`.memo-card[data-memo="${k}"]`).getBoundingClientRect(), panel = document.querySelector('#notes-panel').getBoundingClientRect(); return card.top >= panel.top - 1 && card.top < panel.top + 200; }, sent.key).catch(() => assert.fail('메모 보기 does not show the memo from its head'));
      await p.evaluate(([k, text]) => { setNote(k, text); showPanelTab('AI'); }, [sent.key, text]); await p.locator('.chat-turn').first().waitFor(); }
    // Part of an answer selected: only that part goes; this conversation's memo is offered too, and the part is added there.
    await p.evaluate(() => { const li = document.querySelector('.chat-turn .chat-a li .claim-text'), node = [...li.childNodes].find(n => n.nodeType === 3 && /양자/.test(n.textContent)), range = document.createRange(); range.selectNodeContents(node); getSelection().removeAllRanges(); getSelection().addRange(range); });
    await p.locator('.chat-turn').first().locator('[data-chat-memo]').click(); await p.locator('.chat-memo-menu').waitFor();
    assert.deepEqual(await p.locator('.chat-memo-menu button').allTextContents(), ['새 메모로', '‘Q. reading speed’ 끝에 추가']);
    await p.locator('.chat-memo-menu button').nth(1).click(); await p.locator('#toast').filter({ hasText: '끝에 추가했습니다' }).waitFor();
    assert.equal(await memoCount(), memos0 + 1, 'no new memo'); sent = await lastMemo();
    assert.match(sent.text, /\n\n\[AI 질문 · fixture-model · [^\]]+\]\n\*\*Q\.\*\* quantum\nchromodynamics\n> 양자 색역학은 이 논문의 주제가 아닙니다\.$/);
    // The whole conversation into one memo.
    await p.locator('.chat-head [data-chat-memo=""]').click(); await p.locator('.chat-memo-menu').waitFor(); await p.locator('.chat-memo-menu button').first().click();
    await p.locator('#toast').filter({ hasText: '새 메모로 보냈습니다' }).waitFor(); sent = await lastMemo();
    assert.equal(sent.title, 'Q. quantum chromodynamics'); assert.match(sent.text, /\*\*Q\.\*\* quantum\nchromodynamics\n• 양자 색역학[^\n]*\(모델 해석\) — Peskin & Schroeder \(1995\)\n\n\*\*Q\.\*\* reading speed\n• 12%/);
    await p.locator('#toast [data-open-memo]').click(); await p.locator('.reader-panel [data-tab="메모"].active').waitFor();
    assert.equal(await p.evaluate(() => notes[`${state.selected}-메모`]), '내가 쓴 메모', 'other memos are left as they were');

    // 새 대화 starts without the earlier turns. A question that names a page takes that page's text along; one that
    // pastes a passage takes its page and the pages beside it.
    await p.locator('[data-tab="AI"]').click(); await p.locator('[data-chat-new]').click(); await p.locator('.chat-empty').first().waitFor();
    assert.equal(await p.locator('.chat-title').textContent(), '새 대화'); assert.equal(await p.locator('#insight-question').evaluate(n => n === document.activeElement), true, 'ready to type');
    await p.locator('#insight-question').fill('3쪽 내용을 설명해 줘'); await p.locator('[data-insight-ask] .composer-send').click();
    await p.locator('.chat-turn').filter({ hasText: '3쪽 본문 포함' }).waitFor(); assert.equal(await p.locator('.chat-turn').count(), 1);
    let pageAsk = await app.evaluate(() => globalThis.requests.at(-1)); assert.deepEqual(pageAsk.pagesAsked, [3]); assert.ok(pageAsk.evidence.some(e => e.page === 3)); assert.equal(pageAsk.conversation, undefined, 'a new conversation');
    await p.locator('#insight-question').fill('이 문장을 설명해 줘: Participants read two-column papers on tablets.'); await p.locator('[data-insight-ask] .composer-send').click();
    await p.locator('.chat-turn').nth(1).filter({ hasText: '붙여 넣은 문장이 있는 1·2·3쪽 본문 포함' }).waitFor();
    // The box and its model chip sit on the panel's foot while the conversation scrolls under them: no strip below
    // them where the answers show through (the panel's padding, before 1.1.9).
    { const size = p.viewportSize() || await p.evaluate(() => ({ width: innerWidth, height: innerHeight })); await p.setViewportSize({ width: 1300, height: 520 });
      const foot = await p.evaluate(() => { const panel = document.querySelector('.insight-chat').closest('.reader-panel'); return [0, (panel.scrollHeight - panel.clientHeight) / 2].map(top => { panel.scrollTop = top; return { overflow: panel.scrollHeight > panel.clientHeight, gap: Math.round(panel.getBoundingClientRect().bottom - document.querySelector('.chat-compose').getBoundingClientRect().bottom) }; }); });
      assert.deepEqual(foot, [{ overflow: true, gap: 0 }, { overflow: true, gap: 0 }], 'the box reaches the panel\'s foot');
      await p.setViewportSize(size); }
    // A turn's ⤢ opens the conversation large at that turn (its own ⤢ not shown there): the same turns, in a larger type.
    await p.locator('.insight-chat .chat-turn').first().locator('[data-chat-wide]').click();
    await p.locator('#dialog .chat-wide-thread .chat-turn-shown').waitFor();
    assert.equal(await p.locator('#dialog .chat-wide-thread .chat-turn').count(), await p.locator('.insight-chat .chat-turn').count());
    assert.equal(await p.locator('#dialog .chat-turn-shown').getAttribute('data-insight'), await p.locator('.insight-chat .chat-turn').first().getAttribute('data-insight'));
    assert.equal(await p.locator('#dialog [data-chat-wide]').first().isVisible(), false);
    { const text = await exported('conversation'), asked = await p.locator('#dialog .chat-wide-thread .chat-q').first().textContent(); assert.ok(/^# /.test(text) && text.includes(asked.trim()) && text.length > asked.length + 20, 'a conversation is written with its questions and answers: ' + text.slice(0, 300)); }
    assert.ok(parseFloat(await p.locator('#dialog .chat-wide-thread .chat-a').first().evaluate(n => getComputedStyle(n).fontSize)) > parseFloat(await p.locator('.insight-chat .chat-a').first().evaluate(n => getComputedStyle(n).fontSize)), 'a larger type');
    await p.keyboard.press('Escape'); await p.waitForFunction(() => !dialog.open);
    pageAsk = await app.evaluate(() => globalThis.requests.at(-1)); assert.equal(pageAsk.quotedBlocks.length, 1); assert.deepEqual([...new Set(pageAsk.evidence.map(e => e.page))].sort(), [1, 2, 3], 'the passage\'s page with the one before and after');
    assert.deepEqual(pageAsk.conversation.map(t => t.question), ['3쪽 내용을 설명해 줘']);
    // An answer's page number still opens the cited place.
    await p.locator('.chat-turn').last().locator('.evidence').first().click(); await p.locator('.original-pages .ai-evidence').waitFor();
    // A turn can be deleted.
    await p.locator('.chat-turn').last().locator('[data-ai-remove]').click(); await p.waitForFunction(() => document.querySelectorAll('.chat-turn').length === 1);
    // 지난 대화 lists the conversations, the latest first; choosing one shows it, and the next question goes on with it.
    await p.locator('[data-chat-threads]').click(); await p.locator('.chat-threads').waitFor();
    assert.deepEqual(await p.locator('.chat-thread-item span').allTextContents(), ['3쪽 내용을 설명해 줘', 'quantum chromodynamics']);
    assert.match(await p.locator('.chat-thread-item').nth(1).textContent(), /질문 2개/);
    await p.locator('.chat-thread-item').nth(1).click(); await p.waitForFunction(() => document.querySelectorAll('.chat-turn').length === 2);
    assert.equal(await p.locator('.chat-threads').count(), 0, 'the list closes');
    await p.locator('#insight-question').fill('표본 크기는?'); await p.locator('[data-insight-ask] .composer-send').click(); await p.waitForFunction(() => document.querySelectorAll('.chat-turn:not(.pending)').length === 3);
    assert.deepEqual((await app.evaluate(() => globalThis.requests.at(-1))).conversation.map(t => t.question), ['quantum\nchromodynamics', 'reading speed']);
    // Math in an answer is drawn from its LaTeX (KaTeX), not shown as $...$.
    const mathTurn = p.locator('.chat-turn').last(); assert.ok(await mathTurn.locator('.claim-text .katex').count() >= 2); assert.doesNotMatch(await mathTurn.locator('.claim-text').innerText(), /\$|\\frac/);

    // In the 요약 tab the AI 요약 cards keep their tools, in the memo cards' order: AI · 넓게 보기 · 새 창 · 휴지통 (the
    // open one also folds; a folded one keeps AI under ⋯); its corner changes the height; ▴ and Esc fold it.
    await p.locator('[data-tab="요약"]').click(); const summaryCard = p.locator('.insight-card').first();
    assert.equal(await p.locator('.insight-card').count(), 1, 'the questions are in the AI tab'); assert.match(await p.locator('.insight-results-panel .memo-head').textContent(), /AI 요약 기록\s*1/);
    await summaryCard.click(); await p.locator('.insight-card.open').waitFor();
    assert.deepEqual(await p.locator('.insight-card.open .memo-actions button').evaluateAll(n => n.map(b => Object.keys(b.dataset)[0])), ['insightFold', 'insightAi', 'insightWide', 'insightWindow', 'aiRemove']);
    // The AI result card in a narrow panel: open, its tools go under ⋯ (AI first; 넓게 보기 is the last one left in the row and opens the large view); folded, nothing sticks out.
    { let n = await narrowHeads('.reader-panel .insight-card', 'insight-open'); const open = n.heads.find(h => h.open); assert.ok(open.under >= 2, 'an open AI result card has tools under ⋯: ' + JSON.stringify(open));
      /* pressed in the page: the open card's head stays at the panel's top, and the test driver's own scroll towards it would close the list as any scroll does */ await p.locator('.insight-card.open .card-more').evaluate(b => b.click()); await p.locator('.insight-card.open .card-overflow').waitFor(); assert.match(await p.locator('.insight-card.open .card-overflow').innerText(), /AI에게 이어서 묻기[\s\S]*삭제/); await p.locator('.insight-card.open .memo-actions > [data-insight-wide]').evaluate(b => b.click()); await p.locator('#dialog[open] .dialog-head').waitFor(); await p.evaluate(() => dialog.close());
      assert.equal(await p.locator('.card-overflow:not([hidden])').count(), 0); await n.back();
      await p.locator('.insight-card.open [data-insight-fold]').click(); await p.waitForFunction(() => !document.querySelector('.insight-card.open'));
      n = await narrowHeads('.reader-panel .insight-card', 'insight-folded'); await n.back();
      await p.locator('.insight-card').first().click(); await p.locator('.insight-card.open').waitFor(); }
    const body = p.locator('.insight-card.open .insight-body'), h0 = await body.evaluate(n => n.offsetHeight), grip = await p.locator('.insight-card.open [data-insight-grip]').boundingBox();
    await p.mouse.move(grip.x + 9, grip.y + 9); await p.mouse.down(); await p.mouse.move(grip.x + 9, grip.y + 129, { steps: 5 }); await p.mouse.up();
    assert.ok(await body.evaluate(n => n.offsetHeight) >= h0 + 100, 'the corner makes the open result taller');
    await p.locator('[data-insight-fold]').click(); assert.equal(await p.locator('.insight-card.open').count(), 0);
    await summaryCard.locator('.card-more').waitFor(); assert.deepEqual(await summaryCard.locator('.memo-actions > button').evaluateAll(n => n.map(b => b.matches('.card-more') ? 'more' : Object.keys(b.dataset)[0])), ['insightWide', 'insightWindow', 'aiRemove', 'more'], 'folded: 넓게 보기 · 새 창 · 휴지통 · ⋯ with AI under it');
    await summaryCard.click(); await p.locator('.insight-card.open').focus(); await p.keyboard.press('Escape'); assert.equal(await p.locator('.insight-card.open').count(), 0);
    // ⤢ reads a result large.
    await summaryCard.locator('[data-insight-wide]').click();
    await p.locator('#dialog.insight-wide-dialog .insight-wide').filter({ hasText: '전체 3쪽' }).waitFor(); assert.ok((await p.locator('#dialog').boundingBox()).width > 600);
    await p.locator('#dialog [data-action="close"]').first().click(); await p.waitForFunction(() => !document.querySelector('#dialog').open && !document.querySelector('#dialog').classList.contains('insight-wide-dialog'));
    // AI on a result: 질문하기 only (nothing to rewrite), with the result as context; the answer is kept under it.
    await summaryCard.click(); await p.locator('.insight-card.open [data-insight-ai]').click(); await p.locator('#dialog.insight-wide-dialog .note-ai #editor-ai-instruction').waitFor();
    assert.equal(await p.locator('#dialog [data-memo-ai-mode="edit"]').count(), 0, 'a result is asked about, not rewritten');
    assert.match(await p.locator('#dialog .memo-ai-hint').textContent(), /이 결과 끝에 추가/);
    // The question box: Shift+Enter breaks the line, an Enter that ends a syllable's composition sends nothing, Enter sends.
    const box = p.locator('#editor-ai-instruction'); await box.fill('평균인가요?'); await box.press('Shift+Enter');
    assert.equal(await box.inputValue(), '평균인가요?\n', 'Shift+Enter breaks the line'); await box.press('Backspace');
    await box.evaluate(node => node.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true })));
    assert.equal(await box.inputValue(), '평균인가요?', 'an Enter of the input method sends nothing'); assert.equal(await box.isEditable(), true);
    await box.press('Enter');
    await p.locator('#dialog [data-editor-ai-take="append"]').filter({ hasText: '결과에 추가' }).click(); await p.locator('#toast').filter({ hasText: '결과 아래에 추가' }).waitFor();
    const follow = await app.evaluate(() => globalThis.requests.at(-1)); assert.equal(follow.question, '평균인가요?'); assert.match(follow.earlierResult, /연구 질문: 레이아웃이 읽기 속도에 미치는 영향/); assert.equal(follow.note, undefined);
    await p.locator('#dialog .insight-follow').filter({ hasText: '12%는 평균입니다' }).waitFor(); assert.match(await p.locator('#dialog .insight-follow').textContent(), /Q\. 평균인가요\?/);
    // The same result in a window of its own, with its follow-up; asking there is the same panel.
    const [resultWindow] = await Promise.all([app.waitForEvent('window'), p.locator('#dialog [data-insight-window]').click()]);
    await resultWindow.locator('.insight-window .insight-follow').filter({ hasText: '12%는 평균입니다' }).waitFor(); assert.equal(await p.evaluate(() => dialog.open), false, 'the dialog gives way to the window');
    await resultWindow.locator('[data-editor-ai]').click(); await resultWindow.locator('#editor-ai-instruction').fill('표본은?'); await resultWindow.locator('[data-editor-ai-send]').click();
    await resultWindow.locator('[data-editor-ai-take="append"]').click(); await resultWindow.locator('.insight-follow').nth(1).waitFor();
    assert.equal(await p.evaluate(() => insightState.results.get(targetKey()).find(r => r.kind === 'summary').followUps.length), 2);
    await resultWindow.close();

    // Results and adoption history survive a restart.
    // The AI's last model is remembered apart from the translation's, and kept across the restart: the questions above
    // set the AI's, the translation's is as it was, and a model then chosen for the AI alone comes back as the AI's.
    const memory = await p.evaluate(() => ({ ai: desktopPreferences.ai, connection: desktopPreferences.connection, models: desktopPreferences.models }));
    assert.equal(memory.ai?.connection, 'gpt-web', 'asking set the AI\'s own memory'); assert.ok(memory.ai.models['gpt-web']);
    assert.deepEqual(await p.evaluate(async () => { const b = await window.appApi.bootstrap(); return { ai: b.ai, connection: b.connection, models: b.models }; }), { ai: memory.ai, connection: 'gpt-web', models: memory.models || {} }, 'asking did not write the translation\'s memory');
    await p.evaluate(() => rememberChoice({ connection: 'gpt-web', model: 'ai-only-model' }, 'ai'));
    await p.waitForFunction(async () => (await window.appApi.bootstrap()).ai?.models?.['gpt-web'] === 'ai-only-model');
    await app.close(); p = await launch();
    await p.waitForFunction(() => typeof desktopPreferences === 'object' && desktopPreferences.features);
    assert.equal(await p.evaluate(() => desktopPreferences.ai?.models?.['gpt-web']), 'ai-only-model', 'the AI\'s model is kept across a restart'); assert.notEqual(await p.evaluate(() => desktopPreferences.models?.['gpt-web']), 'ai-only-model', 'and is not the translation\'s');
    assert.equal(await p.evaluate(() => modelMemory('translation').models['gpt-web']), memory.models?.['gpt-web']); assert.equal(await p.evaluate(() => modelMemory('ai').models['gpt-web']), 'ai-only-model');
    await (await openNote(p)).waitFor(); await p.locator('[data-tab="AI"]').click();
    // The AI tab opens on the latest conversation, the others under 지난 대화.
    await p.waitForFunction(() => document.querySelectorAll('.chat-turn').length === 3); assert.equal(await p.locator('.chat-title').getAttribute('placeholder'), 'quantum chromodynamics');
    await p.locator('[data-chat-threads]').click(); assert.equal(await p.locator('.chat-thread-item').count(), 2);
    await p.locator('[data-tab="요약"]').click();
    await p.locator('.insight-card').first().waitFor(); assert.equal(await p.locator('.insight-card').count(), 1); assert.equal(await p.evaluate(() => itemAnnotations.filter(a => /Participants read/.test(a.quote) && /이어서 답합니다/.test(a.body)).length), 1, 'the annotation and its AI answer are kept'); assert.equal(await p.locator('.insight-card.open').count(), 0, 'after a restart every result is folded');
    await p.locator('.insight-card').last().click(); assert.match(await p.locator('.insight-card.open [data-ai-adopt]').textContent(), /메모로 저장 \(1\)/);
    // Two papers side by side from the library selection.
    await p.locator('[data-action="back"]').click(); await app.evaluate((_, f) => globalThis.openQueue.push([f]), path.join(temp, 'second.pdf')); await p.locator('[data-action="add-files"]').first().click();
    await p.locator('[data-batch-paper]').nth(0).check(); await p.locator('[data-batch-paper]').nth(1).check();
    await p.locator('[data-action="ai-compare"]').click(); await p.locator('#compare-question').fill('결과'); await p.locator('[data-action="ai-compare-send"]').click();
    await p.locator('.compare-table').waitFor();
    assert.deepEqual(await p.locator('.compare-table td .evidence').allTextContents(), ['p.3', 'p.1']);
    assert.match(await p.locator('#dialog').textContent(), /다른 자료나 없는 문단을 가리킨 근거 1개는 제외/);
    await p.locator('[data-action="compare-adopt"]').click(); await p.locator('#toast').filter({ hasText: '각 자료의 메모' }).waitFor();
    await p.locator('.paper-item').filter({ hasText: 'second' }).click(); await (await openNote(p)).waitFor();
    assert.match(await (await openNote(p)).inputValue(), /결과: 차이 없음 \[p\.1\]/);
    // 새 창에서 보기 in the large view: the conversation in a window of its own; a question asked there goes on with it,
    // and its answer comes in the window and in the panel; 메모로 there makes a memo in the app.
    await p.locator('[data-tab="AI"]').click(); await p.locator('.insight-chat').waitFor();
    await p.locator('[data-insight-ask-wide]').click(); await p.locator('#dialog .insight-chat-wide').waitFor();
    const [chatWindow] = await Promise.all([app.waitForEvent('window'), p.locator('#dialog [data-chat-window]').click()]);
    await chatWindow.locator('.chat-window .chat-window-question').waitFor(); assert.equal(await p.evaluate(() => dialog.open), false, 'the large view gives way to the window');
    assert.equal(await chatWindow.locator('.chat-window .chat-turn').count(), await p.locator('.insight-chat .chat-turn').count(), 'the same conversation');
    await chatWindow.locator('.chat-window-question').fill('창에서 묻기'); await chatWindow.locator('.chat-window-question').press('Enter');
    await chatWindow.locator('.chat-window .chat-turn:not(.pending)').filter({ hasText: '창에서 묻기' }).waitFor();
    await p.locator('.insight-chat .chat-turn:not(.pending)').filter({ hasText: '창에서 묻기' }).waitFor();
    assert.equal(await chatWindow.locator('.chat-window [data-chat-wide]').first().isVisible(), false);
    assert.equal(await chatWindow.title(), 'AI · 창에서 묻기', 'a new conversation\'s window takes its first question as its title');
    const memosThen = await p.evaluate(() => memoKeysOf(state.selected).length);
    await chatWindow.locator('.chat-window .chat-turn').last().locator('[data-chat-memo]').click(); await chatWindow.locator('.chat-window-note').filter({ hasText: '새 메모로 보냈습니다' }).waitFor();
    assert.equal(await p.evaluate(() => memoKeysOf(state.selected).length), memosThen + 1, 'a memo in the app');
    await chatWindow.close();
    await app.close(); app = null;
    console.log('AI smoke passed: 요약 and AI tabs, a conversation that carries its earlier turns, 새 대화 and 지난 대화, turns, parts and whole conversations sent to memos, the chip\'s model sent when asked, checked evidence and jump, unsupported marking, partial-scope labels, adoption without replacing notes, results kept across restart.');
  } catch (error) { try { await (await app.firstWindow()).screenshot({ path: path.join(os.tmpdir(), `${appName.id}-ai-failure.png`) }); } catch {} throw error; }
  finally { if (app) await app.close(); await fs.rm(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }).catch(error => console.warn(`임시 폴더를 다 지우지 못했습니다(${error.code}). 테스트 결과와는 무관합니다: ${temp}`)); }
})().catch(error => { console.error(error); process.exit(1); });
