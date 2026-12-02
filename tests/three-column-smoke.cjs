// End-to-end check in the real Electron app (APP_TEST_SOURCE=1 runs the source): a page set in three columns is
// read column by column, each from the top (core/pdf-layout.js paragraphs). Until 1.1.9 the first two columns, both
// left of the page's middle, were read interleaved (P01, P04, P02, P05 …), so the model saw paragraphs out of order.
// The page is printed from HTML (CSS columns) and read through the app's own extraction (pdf-view.js extractPage).
const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const appName = require('../core/app-name.cjs');
const root = path.resolve(__dirname, '..');
const words = 'microbial growth curves were measured under several conditions and the estimates were compared across hierarchical models with shared variance terms ';
const page = (columns, count) => `<!doctype html><style>@page{size:A4;margin:0}body{margin:48px;font:10px/1.35 serif}h1{font-size:20px;text-align:center}
.cols{column-count:${columns};column-gap:22px;text-align:justify}p{margin:0 0 8px}</style><h1>A Study of Growth Curves</h1>
<div class="cols">${Array.from({ length: count }, (_, i) => `<p>P${String(i + 1).padStart(2, '0')} ${words.repeat(i % 3 + 3)}</p>`).join('')}</div>`;
(async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), `${appName.id}-three-column-`));
  const executable = require('./app-executable.cjs')(root);
  let app;
  try {
    app = await electron.launch({ executablePath: executable, args: [...(process.env.APP_TEST_SOURCE === '1' ? [root] : []), '--no-sandbox', '--ozone-platform=headless', '--disable-gpu', `--user-data-dir=${path.join(temp, 'profile')}`], timeout: 20000 });
    const p = await app.firstWindow(); p.setDefaultTimeout(20000);
    p.on('pageerror', e => { console.error(e); process.exitCode = 1; });
    await p.waitForFunction(() => document.querySelector('#app')?.children.length > 0);
    const read = async html => {
      const pdf = await app.evaluate(async ({ BrowserWindow }, html) => {
        const w = new BrowserWindow({ show: false });
        await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
        const bytes = await w.webContents.printToPDF({ preferCSSPageSize: true, margins: { top: 0, bottom: 0, left: 0, right: 0 } });
        await new Promise(done => { w.once('closed', done); w.close(); });
        return Buffer.from(bytes).toString('base64');
      }, html);
      return p.evaluate(async base64 => {
        const data = Uint8Array.from(atob(base64), c => c.charCodeAt(0)), pdfjs = await import('./pdfjs/pdf.mjs');
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('./pdfjs/pdf.worker.mjs', location.href).href;
        const doc = await pdfjs.getDocument({ data, cMapUrl: new URL('./pdfjs/cmaps/', location.href).href, cMapPacked: true, standardFontDataUrl: new URL('./pdfjs/standard_fonts/', location.href).href }).promise;
        const { extractPage } = await import('./pdf-view.js');
        return (await extractPage(doc, 1)).blocks.map(b => ({ text: b.text.slice(0, 3), x: Math.round(b.x) }));
      }, pdf);
    };
    const expected = count => ['A S', ...Array.from({ length: count }, (_, i) => 'P' + String(i + 1).padStart(2, '0'))];
    // Three columns of three paragraphs each, and two and four columns read the same way.
    for (const [columns, count] of [[3, 9], [2, 6], [4, 12]]) {
      const blocks = await read(page(columns, count));
      const edges = blocks.slice(1).map(b => b.x).sort((a, b) => a - b).filter((x, i, all) => !i || x - all[i - 1] > 20);
      assert.equal(edges.length, columns, `${columns} columns were printed: ${JSON.stringify(blocks)}`);
      assert.deepEqual(blocks.map(b => b.text), expected(count), `${columns} columns: ${JSON.stringify(blocks)}`);
    }
    console.log('PASS three (and two, four) columns read column by column, each from the top');
  } finally {
    await app?.close().catch(() => {});
    await fs.rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  }
})().catch(error => { console.error(error); process.exit(1); });
