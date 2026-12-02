// A PDF locked by a password or damaged is named when it is added, told in words when it is opened, and not offered
// for translation; a translation stopped by the reader says so and offers to go on (not "retry the failed part"),
// and the 번역 작업 window follows the stop. A mock model that never answers; no network.
const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises'), path = require('node:path'), os = require('node:os');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const appName = require('../core/app-name.cjs');
const root = path.resolve(__dirname, '..');
// Made with pypdf: one page, user password "secret".
const LOCKED = Buffer.from('JVBERi0xLjcKJeLjz9MKMSAwIG9iago8PAovUHJvZHVjZXIgPGQyMGU3NWIwNDE+Cj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9UeXBlIC9QYWdlcwovQ291bnQgMQovS2lkcyBbIDQgMCBSIF0KPj4KZW5kb2JqCjMgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBSCj4+CmVuZG9iago0IDAgb2JqCjw8Ci9UeXBlIC9QYWdlCi9SZXNvdXJjZXMgPDwKL0ZvbnQgPDwKL0hlbHZldGljYS03MDk4NDgwNzg5IDUgMCBSCj4+Ci9YT2JqZWN0IDw8Cj4+Ci9FeHRHU3RhdGUgPDwKPj4KPj4KL01lZGlhQm94IFsgMCAwIDYwMCA4MDAgXQovQW5ub3RzIFsgXQovQ29udGVudHMgWyA2IDAgUiBdCi9QYXJlbnQgMiAwIFIKPj4KZW5kb2JqCjUgMCBvYmoKPDwKL1R5cGUgL0ZvbnQKL1N1YnR5cGUgL1R5cGUxCi9CYXNlRm9udCAvSGVsdmV0aWNhCi9FbmNvZGluZyAvV2luQW5zaUVuY29kaW5nCj4+CmVuZG9iago2IDAgb2JqCjw8Ci9GaWx0ZXIgL0ZsYXRlRGVjb2RlCi9MZW5ndGggMTIzCj4+CnN0cmVhbQrltleN0XdpPxW9gdf0ZTGSx8VesFxR3G0hMEoFSJplTcWaYofL0lTbKLTYUOLTAdtKhThbswylZKzsxUbxPgvJu2jPHcnX03tYachaxl1Wp37u8REeD+IjlmB2+mRyi6nwtdzzx+czWKRvD8MD9fX13JtTlbj/thPnal8KZW5kc3RyZWFtCmVuZG9iago3IDAgb2JqCjw8Ci9WIDIKL1IgMwovTGVuZ3RoIDEyOAovUCA0Mjk0OTY3MjkyCi9GaWx0ZXIgL1N0YW5kYXJkCi9PIDwwZGI1ODU1ZmM1MzI2NTY5ZTc2NTkwNmNhZjY0ZTQ0MjlhNGMyMGQ2ZTk5NmZkZWY5NjNlOWI1MDgwZjllMDgzPgovVSA8ZmQ2YjFjMWI3MmYzNDQ0NGFiNmRiODRlMTZmNjdjMjIyOGJmNGU1ZTRlNzU4YTQxNjQwMDRlNTZmZmZhMDEwOD4KPj4KZW5kb2JqCnhyZWYKMCA4CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAxNSAwMDAwMCBuIAowMDAwMDAwMDU5IDAwMDAwIG4gCjAwMDAwMDAxMTggMDAwMDAgbiAKMDAwMDAwMDE2NyAwMDAwMCBuIAowMDAwMDAwMzYxIDAwMDAwIG4gCjAwMDAwMDA0NTggMDAwMDAgbiAKMDAwMDAwMDY1MyAwMDAwMCBuIAp0cmFpbGVyCjw8Ci9TaXplIDgKL1Jvb3QgMyAwIFIKL0luZm8gMSAwIFIKL0lEIFsgPDM0NjU2NjY1MzU2MTM0MzQzNDYyMzIzMzM3NjE2MjYzMzAzMTY0MzUzNDYzNjQzNDM0MzIzMDY1NjMzODM2NjQ+IDwzNDY1NjY2NTM1NjEzNDM0MzQ2MjMyMzMzNzYxNjI2MzMwMzE2NDM1MzQ2MzY0MzQzNDMyMzA2NTYzMzgzNjY0PiBdCi9FbmNyeXB0IDcgMCBSCj4+CnN0YXJ0eHJlZgo4NjgKJSVFT0YK', 'base64');
(async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), `${appName.id}-unopenable-`)), vault = path.join(temp, 'vault'); await fs.mkdir(vault);
  await fs.writeFile(path.join(temp, 'locked.pdf'), LOCKED); await fs.writeFile(path.join(temp, 'garbage.pdf'), '%PDF-1.4\n%garbage only\n');
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica);
  doc.addPage([600, 800]).drawText('A readable paper about reading speed.', { x: 40, y: 700, size: 14, font });
  await fs.writeFile(path.join(temp, 'readable.pdf'), await doc.save());
  const app = await electron.launch({ executablePath: require('./app-executable.cjs')(root), args: [...(process.env.APP_TEST_SOURCE === '1' ? [root] : []), '--no-sandbox', '--ozone-platform=headless', '--disable-gpu', `--user-data-dir=${path.join(temp, 'profile')}`], env: { ...process.env, LC_ALL: 'C.UTF-8', LANG: 'C.UTF-8' } });
  try {
    const p = await app.firstWindow(); p.setDefaultTimeout(15000);
    p.on('pageerror', e => { console.error(e); process.exitCode = 1; });
    await app.evaluate(({ app, dialog }) => {
      globalThis.q = []; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: globalThis.q.shift() });
      const { ChatGPT } = process.getBuiltinModule('module').createRequire(app.getAppPath() + '/package.json')('./desktop/chatgpt.cjs');
      ChatGPT.prototype.status = () => ({ connected: true, usable: true, email: 'fixture@example.test', persistent: false });
      ChatGPT.prototype.models = async () => [{ id: 'fixture-model', name: 'Fixture GPT' }];
      ChatGPT.prototype.translate = (_m, _b, signal) => new Promise((_, reject) => signal?.addEventListener('abort', () => reject(signal.reason), { once: true }));
    });
    await app.evaluate((_, v) => globalThis.q.push([v]), vault); await p.locator('[data-action="storage"]').first().click();
    await app.evaluate((_, f) => globalThis.q.push(f), ['locked.pdf', 'garbage.pdf', 'readable.pdf'].map(n => path.join(temp, n)));
    await p.locator('[data-action="add-files"]').first().click();
    // Named at once, with the reason; they stay in the list.
    const named = p.locator('#dialog').filter({ hasText: '열 수 없는 PDF' }); await named.waitFor();
    assert.match(await named.innerText(), /locked\.pdf: 암호가 걸린 PDF라 열 수 없습니다/); assert.match(await named.innerText(), /garbage\.pdf: PDF가 손상되었거나/);
    assert.doesNotMatch(await named.innerText(), /readable\.pdf/);
    await p.locator('#dialog [data-action="close"]').first().click(); assert.equal(await p.locator('.paper-item').count(), 3);
    // Opened: told in words, not "No password given"; translation is not offered and no model is asked.
    await p.evaluate(() => { const paper = papers.find(x => x.title === 'locked'); state.selected = paper.id; state.screen = 'reader'; state.mode = 'dual'; render(); });
    await p.locator('.pdf-open-error').filter({ hasText: '암호가 걸린 PDF라 열 수 없습니다' }).waitFor();
    assert.doesNotMatch(await p.locator('.original-pane').innerText(), /No password/);
    await p.locator('.translated-pane .pdf-empty').filter({ hasText: '이 PDF는 번역할 수 없습니다' }).waitFor();
    assert.equal(await p.locator('.translated-pane [data-action="gpt-prepare"]').count(), 0);
    // A translation stopped by the reader: said so, with 이어서 번역; the 번역 작업 window says 중단함.
    await p.evaluate(() => { const paper = papers.find(x => x.title === 'readable'); state.selected = paper.id; state.selectedAttachment = null; state.screen = 'reader'; state.mode = 'dual'; render(); });
    await p.locator('.original-pages canvas').first().waitFor();
    await p.locator('.translated-pane [data-action="gpt-prepare"]').click();
    await p.locator('#dialog [data-action="gpt-start"]').click();
    await p.locator('[data-action="gpt-stop"]').first().waitFor({ state: 'attached' });
    await p.evaluate(() => showGPTJobs()); await p.locator('#dialog').filter({ hasText: '진행 중' }).waitFor();
    await p.locator('#dialog [data-action="gpt-stop"]').click();
    await p.locator('#dialog').filter({ hasText: '중단함' }).waitFor(); assert.equal(await p.locator('#dialog [data-action="gpt-stop"]').count(), 0, 'the window follows the stop');
    await p.locator('#dialog [data-action="close"]').first().click();
    await p.locator('.translated-pane .pdf-empty').filter({ hasText: '번역을 중단했습니다' }).waitFor();
    assert.equal(await p.locator('.translated-pane .pdf-empty [data-action="gpt-retry"]').innerText(), '이어서 번역');
    assert.equal(await p.locator('.translated-pane [data-action="gpt-retry"]').filter({ hasText: '실패 부분 재시도' }).count(), 0);
    console.log('Unopenable PDF smoke passed: a locked and a damaged PDF named on import and told in words when opened, not offered for translation; a stopped translation says so and offers to go on, and its window follows.');
  } finally { await app.close().catch(() => {}); await fs.rm(temp, { recursive: true, force: true }).catch(() => {}); }
})().catch(error => { console.error(error); process.exitCode = 1; });
