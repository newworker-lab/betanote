// The pages under a saved translation fit their share of what a save takes (core/pdf-view.js exportImages): a page
// that does not compress as PNG (a scan, a slide of photos; here thousands of coloured squares) comes as a JPEG within
// it. Run with a small budget so four pages stand for a scanned book.
const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises'), path = require('node:path'), os = require('node:os');
const { PDFDocument, rgb } = require('pdf-lib');
const root = path.resolve(__dirname, '..');
(async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'probe-')), vault = path.join(temp, 'vault'); await fs.mkdir(vault);
  const doc = await PDFDocument.create();
  let seed = 7; const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let p = 0; p < 4; p++) { const page = doc.addPage([600, 800]); for (let i = 0; i < 12000; i++) page.drawRectangle({ x: rand() * 600, y: rand() * 800, width: 4, height: 4, color: rgb(rand(), rand(), rand()) }); }
  await fs.writeFile(path.join(temp, 'noisy.pdf'), await doc.save());
  const app = await electron.launch({ executablePath: require('./app-executable.cjs')(root), args: [root, '--no-sandbox', '--ozone-platform=headless', '--disable-gpu', `--user-data-dir=${path.join(temp, 'profile')}`], env: { ...process.env, LC_ALL: 'C.UTF-8', LANG: 'C.UTF-8', APP_UPDATE_FEED: 'off', APP_UI_LANG: 'ko' } });
  try {
    const p = await app.firstWindow(); p.setDefaultTimeout(30000);
    await app.evaluate(({ dialog }) => { globalThis.q = []; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: globalThis.q.shift() }); });
    await app.evaluate((_, v) => globalThis.q.push([v]), vault); await p.locator('[data-action="storage"]').first().click();
    await app.evaluate((_, f) => globalThis.q.push([f]), path.join(temp, 'noisy.pdf')); await p.locator('[data-action="add-files"]').first().click();
    await p.locator('.paper-item').first().waitFor();
    const r = await p.evaluate(async () => {
      const engine = await pdfEngine(), paper = papers[0], images = await engine.exportImages(state.storageKey, paper.id, paper.primaryAttachmentId, 4 * 300000);
      const kinds = {}; for (const i of images) { const k = i.slice(5, 15); kinds[k] = (kinds[k] || 0) + 1; } return { pages: images.length, kinds, totalMB: Math.round(images.reduce((n, i) => n + i.length, 0) / 1e5) / 10, largestMB: Math.round(Math.max(...images.map(i => i.length)) / 1e4) / 100 };
    });
    assert.equal(r.pages, 4); assert.deepEqual(r.kinds, { 'image/jpeg': 4 }, 'each page within its share as a JPEG');
    // A page may take a quarter more than an even share (what it takes, the pages after it do not have); the whole stays within the budget.
    assert.ok(r.largestMB <= 0.38 && r.totalMB <= 1.2, JSON.stringify(r));
    console.log('Export images smoke passed: ' + JSON.stringify(r));
  } finally { await app.close(); await fs.rm(temp, { recursive: true, force: true }); }
})();
