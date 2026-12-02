// End-to-end check in the real Electron app (APP_TEST_SOURCE=1 runs the source) of a slide's layout as the translation
// keeps it (core/pdf-layout.js): lines ended on purpose are paragraphs of their own (a contents slide's entries),
// lines set about one middle are centred (a box's label over two lines, one line in its frame), the translation takes
// the colour its source is set in (a dimmed entry, a title in blue, a green or grey label), and the mask leaves a line
// drawn past the text as it is (a diamond's edges over its label). The slides are printed from HTML and read through
// the app's own extraction and layout (pdf-view.js extractPage; expandLayoutBlocks, maskPads, backgroundSample).
const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises'), os = require('node:os'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const css = `@page{size:364pt 273pt;margin:0}body{margin:0;font:11pt/1.3 Helvetica,Arial,sans-serif;color:#111}.slide{width:364pt;height:273pt;position:relative;page-break-after:always;overflow:hidden}
h1{font-size:16pt;font-weight:400;color:#2a3f9d;margin:0;position:absolute;left:8pt;top:8pt}.abs{position:absolute}`;
const toc = `<div class="slide"><h1>Contents</h1>
<div class="abs" style="left:10pt;top:38pt;color:#c9cbe0">1. Watching a Run</div>
<div class="abs" style="left:10pt;top:62pt;color:#2a3f9d">2. What a Trace Tells</div>
<div class="abs" style="left:34pt;top:76pt;line-height:1.25">Coverage<br>Taint<br>More Analyses</div>
<div class="abs" style="left:10pt;top:130pt;color:#c9cbe0">3. Generating Inputs</div>
<div class="abs" style="left:10pt;top:154pt;color:#c9cbe0">4. Concolic Execution</div>
<div class="abs" style="left:34pt;top:168pt;line-height:1.25;color:#c9cbe0">Flip and Solve<br>Hybrid Fuzzing</div></div>`;
const box = (l, t, w, a, b, bold) => `<div class="abs" style="left:${l}pt;top:${t}pt;width:${w}pt;border:1pt solid #000;border-radius:2pt;text-align:center;font-size:8pt;line-height:1.2;padding:2pt 0">${bold ? `<b>${a}</b>` : a}<br>${b}</div>`;
const fuzz = `<div class="slide"><h1>Coverage-Guided Fuzzing</h1>${box(24, 44, 68, 'corpus', 'inputs kept so far', true)}${box(136, 44, 66, 'pick one,', 'change it a little')}${box(248, 44, 62, 'run it,', 'record coverage')}
<svg class="abs" style="left:240pt;top:96pt" width="80pt" height="36pt" viewBox="0 0 80 36"><polygon points="40,1 79,18 40,35 1,18" fill="none" stroke="#000" stroke-width="1"/></svg>
<div class="abs" style="left:240pt;top:104pt;width:80pt;text-align:center;font-size:8pt;line-height:1.15">new<br>coverage?</div>
<div class="abs" style="left:150pt;top:108pt;width:40pt;border:1pt solid #999;color:#999;text-align:center;font-size:8pt;padding:2pt 0">drop it</div>
<div class="abs" style="left:212pt;top:100pt;font-size:8pt">no</div>
<div class="abs" style="left:170pt;top:146pt;font-size:8pt;color:#2e8b3d">yes: keep it</div>
<div class="abs" style="left:24pt;top:180pt">Keep an input only if it reached something new.</div></div>`;
const taint = `<div class="slide"><h1>Taint at Runtime</h1>
<div class="abs" style="left:200pt;top:40pt;width:150pt">Every value carries a <b>label</b>.<br><b style="color:#b3261e">Red</b>: it came from a parameter.</div>
<div class="abs" style="left:214pt;top:96pt;width:136pt">Red in, red out: a result is red if an operand is.</div>
<div class="abs" style="left:214pt;top:136pt;width:136pt">Red at <code style="font-family:monospace">return</code>: a <b>leak</b>.</div></div>`;
const html = `<!doctype html><style>${css}</style>${toc}${fuzz}${taint}`;
(async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'slides-'));
  const app = await electron.launch({ executablePath: require('./app-executable.cjs')(root), args: [...(process.env.APP_TEST_SOURCE === '1' ? [root] : []), '--no-sandbox', '--ozone-platform=headless', '--disable-gpu', `--user-data-dir=${path.join(temp, 'profile')}`], env: { ...process.env, APP_UPDATE_FEED: 'off', APP_UI_LANG: 'ko' }, timeout: 20000 });
  try {
    const p = await app.firstWindow(); p.setDefaultTimeout(30000);
    await p.waitForFunction(() => document.querySelector('#app')?.children.length > 0);
    const pdf = await app.evaluate(async ({ BrowserWindow }, html) => { const w = new BrowserWindow({ show: false }); await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html)); const bytes = await w.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true, margins: { top: 0, bottom: 0, left: 0, right: 0 } }); await new Promise(d => { w.once('closed', d); w.close(); }); return Buffer.from(bytes).toString('base64'); }, html);
    const out = await p.evaluate(async base64 => {
      const data = Uint8Array.from(atob(base64), c => c.charCodeAt(0)), pdfjs = await import('./pdfjs/pdf.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('./pdfjs/pdf.worker.mjs', location.href).href;
      const doc = await pdfjs.getDocument({ data, cMapUrl: new URL('./pdfjs/cmaps/', location.href).href, cMapPacked: true, standardFontDataUrl: new URL('./pdfjs/standard_fonts/', location.href).href, fontExtraProperties: true }).promise;
      const { extractPage } = await import('./pdf-view.js'), L = globalThis.appPdfLayout, pages = [];
      for (let n = 1; n <= doc.numPages; n++) {
        const page = await extractPage(doc, n), pg = await doc.getPage(n), vp = pg.getViewport({ scale: 3 }), canvas = document.createElement('canvas'); canvas.width = vp.width; canvas.height = vp.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); await pg.render({ canvasContext: ctx, viewport: vp }).promise;
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const translated = { ...page, blocks: page.blocks.map(b => ({ ...b, translation: '가나다라 ' + '번역문 '.repeat(Math.ceil(b.text.length / 5)) })) };
        const blocks = L.maskPads(translated, L.expandLayoutBlocks({ ...translated, blocks: L.markSame(translated.blocks, translated.width) }, pixels), pixels);
        pages.push(blocks.map(b => { const s = L.backgroundSample(pixels, { x: b.x * pixels.width / page.width, y: b.y * pixels.height / page.height, width: b.width * pixels.width / page.width, height: b.height * pixels.height / page.height }), o = page.blocks.find(x => x.id === b.id);
          return { marks: (b.marks || []).map(m => m.kind + ':' + m.text).join('|'), markInk: L.markInk(pixels, page, b) || '', text: b.text.replace(/\n/g, '⏎'), align: b.align, x: [Math.round(o.x), Math.round(o.width)], grown: [Math.round(b.x), Math.round(b.width)], ink: L.textInk(pixels, page, o) || s.ink || '', safe: s.safe, pad: b.maskPad ? Object.values(b.maskPad).map(v => Math.round(v * 10) / 10).join('/') : '', src: b.sourceOnly ? 'S' : '' }; }));
      }
      return pages;
    }, pdf);
    const [contents, fuzzing, tainted] = out, by = (page, text) => page.find(b => b.text === text) || assert.fail(`no paragraph "${text}": ${JSON.stringify(page.map(b => b.text))}`);
    const near = (ink, rgb) => (ink.match(/\d+/g) || []).map(Number).length === 3 && ink.match(/\d+/g).map(Number).every((v, k) => Math.abs(v - rgb[k]) <= 14);
    // 1. Each entry is a paragraph of its own.
    for (const text of ['Coverage', 'Taint', 'More Analyses', 'Flip and Solve', 'Hybrid Fuzzing']) by(contents, text);
    // 2. The colour the source is set in.
    assert.ok(near(by(contents, 'Contents').ink, [42, 63, 157]), JSON.stringify(by(contents, 'Contents')));
    assert.ok(near(by(contents, '1. Watching a Run').ink, [201, 203, 224]) && near(by(contents, 'Hybrid Fuzzing').ink, [201, 203, 224]), JSON.stringify(contents));
    assert.equal(by(contents, 'Coverage').ink, '', 'black text keeps the default');
    assert.ok(near(by(fuzzing, 'yes: keep it').ink, [46, 139, 61]) && near(by(fuzzing, 'drop it').ink, [153, 153, 153]), JSON.stringify(fuzzing));
    // 4. Centred: a box's two lines, a line in its frame; a line set from the left is not.
    for (const text of ['corpus', 'inputs kept so far', 'pick one,', 'change it a little', 'run it,', 'record coverage', 'new', 'coverage?', 'drop it']) assert.equal(by(fuzzing, text).align, 'center', text);
    for (const text of ['Coverage-Guided Fuzzing', 'yes: keep it', 'Keep an input only if it reached something new.']) assert.equal(by(fuzzing, text).align, 'start', text);
    assert.ok(contents.every(b => b.align === 'start'), JSON.stringify(contents.map(b => [b.text, b.align])));
    // A centred paragraph that grew keeps its middle.
    { const b = by(fuzzing, 'pick one,'), was = b.x[0] + b.x[1] / 2, now = b.grown[0] + b.grown[1] / 2; assert.ok(b.grown[1] > b.x[1] && Math.abs(was - now) <= 1.5, JSON.stringify(b)); }
    // 3. The mask does not reach for the diamond's edges above and below its label.
    assert.ok(by(fuzzing, 'new').pad.split('/')[0] <= 1 && by(fuzzing, 'coverage?').pad.split('/')[1] <= 1, JSON.stringify([by(fuzzing, 'new'), by(fuzzing, 'coverage?')]));
    // 2 (words set apart). Bold and a typewriter face inside a paragraph are named for the model; a label's bold head
    // keeps its place for its colour; the bold words' colour is read where they stand.
    assert.equal(by(tainted, 'Every value carries a label.').marks, 'b:label');
    assert.equal(by(tainted, 'Red at return: a leak.').marks, 'tt:return|b:leak');
    { const red = tainted.find(b => b.text.startsWith('Red: it came')) || assert.fail(JSON.stringify(tainted.map(b => b.text))); assert.equal(red.marks, 'label:Red'); assert.ok(near(red.markInk, [179, 38, 30]), JSON.stringify(red)); }
    assert.equal(by(tainted, 'Red in, red out: a result is red if an operand is.').marks, '');
    assert.ok(near(by(tainted, 'Taint at Runtime').ink, [42, 63, 157]), 'a title that grew down an empty slide keeps its colour');
    console.log('PASS slide layout: entries apart, centred labels, the source\'s colours, a diamond left whole');
  } finally { await app.close().catch(() => {}); await fs.rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {}); }
})().catch(e => { console.error(e); process.exit(1); });
