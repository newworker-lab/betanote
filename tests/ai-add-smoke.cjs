// An AI answer added to a memo: the memo is then shown from its top, not from where it had been scrolled to.
const { _electron: electron } = require('playwright');
const fs = require('node:fs/promises'), path = require('node:path'), os = require('node:os');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'), appName = require('../core/app-name.cjs');
(async () => {
  const executable = require('./app-executable.cjs')(root);
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), `${appName.id}-aiadd-`)), vault = path.join(temp, 'vault'); await fs.mkdir(vault);
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 4; i++) doc.addPage([600, 800]).drawText(`A research paper connects ideas, page ${i}.`, { x: 40, y: 700, size: 14, font });
  await fs.writeFile(path.join(temp, 'paper.pdf'), await doc.save());
  const app = await electron.launch({ env: { ...process.env, LC_ALL: 'C.UTF-8', LANG: 'C.UTF-8' }, executablePath: executable, args: [...(process.env.APP_TEST_SOURCE === '1' ? [root] : []), '--no-sandbox', '--ozone-platform=headless', '--disable-gpu', `--user-data-dir=${path.join(temp, 'profile')}`], timeout: 20000 });
  const p = await app.firstWindow(); p.setDefaultTimeout(20000); await p.setViewportSize({ width: 1400, height: 900 });
  await app.evaluate(({ app, dialog }) => {
    globalThis.openQueue = []; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: globalThis.openQueue.shift() });
    const { ChatGPT } = process.getBuiltinModule('module').createRequire(app.getAppPath() + '/package.json')('./desktop/chatgpt.cjs');
    ChatGPT.prototype.status = () => ({ connected: true, usable: true, email: 'x@example.test', persistent: false });
    ChatGPT.prototype.models = async () => [{ id: 'm', name: 'model' }];
    ChatGPT.prototype.respond = async () => Array.from({ length: 25 }, (_, i) => `answer paragraph ${i + 1}: a sentence of some length.`).join('\n\n');
  });
  await app.evaluate((_, v) => globalThis.openQueue.push([v]), vault); await p.locator('[data-action="storage"]').first().click(); await p.locator('.library').waitFor();
  await app.evaluate((_, f) => globalThis.openQueue.push([f]), path.join(temp, 'paper.pdf')); await p.locator('[data-action="add-files"]').first().click();
  await p.locator('.paper-item').click(); await p.locator('.original-pages .page[data-page="1"] canvas').first().waitFor();
  await p.evaluate(() => { showPanelTab('메모'); // i18n:keep — tab value
  }); await p.locator('.memo-tab [data-action="memo-new"]').click(); await p.locator('.memo-card.open').waitFor();
  const key = await p.evaluate(() => openMemoKey);
  await p.evaluate(k => { setNote(k, Array.from({ length: 30 }, (_, i) => `memo paragraph ${i + 1}`).join('\n\n')); refreshMemos(); }, key);
  await p.locator('.memo-card.open .memo-card-head [data-memo-ai]').click(); await p.locator('#dialog .note-ai #editor-ai-instruction').fill('explain'); await p.locator('[data-editor-ai-send]').click(); await p.locator('.memo-ai-preview').waitFor();
  await p.evaluate(() => { const c = document.querySelector('#dialog .cm-scroller'); c.scrollTop = c.scrollHeight; const n = document.querySelector('#notes-panel'); n.scrollTop = n.scrollHeight; }); await p.waitForTimeout(200);
  await p.locator('[data-editor-ai-take="append"]').click();
  await p.waitForFunction(k => notes[k].includes('answer paragraph 25'), key);
  // The editor shows the memo from its top, and the panel behind it the memo's card from its head.
  await p.waitForFunction(() => document.querySelector('#dialog .cm-scroller').scrollTop === 0).catch(() => assert.fail('the wide editor stays where it was scrolled after the answer is added'));
  await p.waitForFunction(() => { const card = document.querySelector('.memo-card.open').getBoundingClientRect(), panel = document.querySelector('#notes-panel').getBoundingClientRect(); return card.top >= panel.top - 1 && card.top < panel.top + 200; }).catch(() => assert.fail('the panel does not show the head of the memo the answer went into'));
  console.log('AI add smoke passed: after an AI answer is added to a long memo read at its end, the wide editor and the memo card show the memo from its top.');
  await app.close();
})().catch(e => { console.error(e); process.exit(1); });
