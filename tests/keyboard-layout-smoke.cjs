// The library by keyboard and in a small window: 자료 목록으로 건너뛰기 is the first Tab stop and lands on a row;
// one row takes Tab and the arrows move between rows; at 1024×640 nothing runs past the library's edge and the batch
// bar keeps to three lines; the shortcuts dialog fits at 1440; on a dark screen the reader's tool labels and the star
// read at 4.5:1 or more. No model, no network.
const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises'), path = require('node:path'), os = require('node:os');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const appName = require('../core/app-name.cjs');
const root = path.resolve(__dirname, '..');
const contrast = page => page.evaluate(selector => {
  const rgb = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(',').map(Number); return { r: v[0], g: v[1], b: v[2], a: v[3] ?? 1 }; };
  const lum = ({ r, g, b }) => { const f = x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const bgOf = el => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c && c.a > .5) return c; } return { r: 255, g: 255, b: 255 }; };
  return [...document.querySelectorAll(selector)].filter(el => el.offsetParent).map(el => {
    const cs = getComputedStyle(el), fg = rgb(cs.color), bg = bgOf(el), a = fg.a;
    const mix = { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a) }, L1 = lum(mix), L2 = lum(bg);
    return [el.className.toString(), el.textContent.trim().slice(0, 12), Math.round((Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05) * 100) / 100];
  });
}, '.reader-annotate .pdf-tool-label, .paper-item.selected .star');
(async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), `${appName.id}-keys-`)), vault = path.join(temp, 'vault'); await fs.mkdir(vault);
  const files = [];
  for (let i = 0; i < 4; i++) { const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica); d.addPage([600, 800]).drawText('Paper ' + i, { x: 40, y: 700, size: 14, font: f }); const file = path.join(temp, `A rather long file name for a research paper number ${i} about reading layouts.pdf`); await fs.writeFile(file, await d.save()); files.push(file); }
  const app = await electron.launch({ executablePath: require('./app-executable.cjs')(root), args: [...(process.env.APP_TEST_SOURCE === '1' ? [root] : []), '--no-sandbox', '--ozone-platform=headless', '--disable-gpu', `--user-data-dir=${path.join(temp, 'profile')}`], env: { ...process.env, LC_ALL: 'C.UTF-8', LANG: 'C.UTF-8' } });
  try {
    const p = await app.firstWindow(); p.setDefaultTimeout(15000); await p.setViewportSize({ width: 1400, height: 900 });
    p.on('pageerror', e => { console.error(e); process.exitCode = 1; });
    await app.evaluate(({ dialog }) => { globalThis.q = []; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: globalThis.q.shift() }); });
    await app.evaluate((_, v) => globalThis.q.push([v]), vault); await p.locator('[data-action="storage"]').first().click();
    await app.evaluate((_, f) => globalThis.q.push(f), files); await p.locator('[data-action="add-files"]').first().click();
    await p.locator('.paper-item').nth(3).waitFor(); await p.keyboard.press('Escape');
    // Keyboard: the first stop of the screen is the skip link; it lands on a row; one row takes Tab; arrows move.
    assert.equal(await p.evaluate(() => [...document.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')].find(e => e.tabIndex >= 0 && !e.disabled)?.dataset.skipList), '', 'the skip link comes first');
    await p.locator('[data-skip-list]').focus(); await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(() => document.activeElement?.matches('.paper-item[data-paper]')), true, 'it lands on a row');
    assert.equal(await p.evaluate(() => [...document.querySelectorAll('#paper-list .paper-item')].filter(r => r.tabIndex === 0).length), 1, 'one row takes Tab');
    const at = () => p.evaluate(() => [...document.querySelectorAll('#paper-list .paper-item')].indexOf(document.activeElement));
    const start = await at(); await p.keyboard.press('ArrowDown'); assert.equal(await at(), Math.min(3, start + 1));
    await p.keyboard.press('End'); assert.equal(await at(), 3); await p.keyboard.press('Home'); assert.equal(await at(), 0);
    assert.equal(await p.evaluate(() => [...document.querySelectorAll('#paper-list .paper-item:not([tabindex="0"]) button, #paper-list .paper-item:not([tabindex="0"]) input')].every(c => c.tabIndex === -1)), true, 'other rows\' controls stay out of Tab');
    // A small window.
    await p.setViewportSize({ width: 1024, height: 640 }); await p.waitForTimeout(300);
    const over = () => p.evaluate(() => { const lib = document.querySelector('.library'); return [lib.scrollWidth - lib.clientWidth, document.documentElement.scrollWidth - innerWidth]; });
    assert.deepEqual(await over(), [0, 0], 'nothing runs past the library at 1024');
    await p.locator('.batch-check').nth(0).check(); await p.locator('.batch-check').nth(1).check();
    const barHeight = await p.locator('.batch-bar').evaluate(b => b.getBoundingClientRect().height); assert.ok(barHeight <= 120, `the batch bar keeps to three lines (${barHeight}px)`);
    assert.deepEqual(await over(), [0, 0]);
    await p.locator('[data-action="batch-clear"]').click();
    await p.setViewportSize({ width: 1440, height: 900 }); await p.evaluate(() => showShortcuts()); await p.locator('#dialog .shortcut-help').waitFor();
    assert.equal(await p.evaluate(() => dialog.scrollWidth - dialog.clientWidth), 0, 'the shortcuts dialog shows all of itself');
    await p.keyboard.press('Escape');
    // Dark: the reader's tool labels and a selected row's star.
    await p.evaluate(() => { document.body.classList.add('dark'); });
    for (const [cls, text, ratio] of await contrast(p)) assert.ok(ratio >= 4.5, `${cls} ${text}: ${ratio}:1 on the dark library`);
    await p.locator('.paper-item').first().dblclick(); await p.locator('.original-pages canvas').first().waitFor(); await p.evaluate(() => { document.body.classList.add('dark'); });
    const labels = await contrast(p); assert.ok(labels.length >= 3, JSON.stringify(labels));
    for (const [cls, text, ratio] of labels) assert.ok(ratio >= 4.5, `${cls} ${text}: ${ratio}:1 on the dark reader`);
    console.log('Keyboard and layout smoke passed: skip link first and onto a row, one row in Tab with arrow keys, no overflow at 1024×640, a three-line batch bar, the shortcuts dialog whole at 1440, dark tool labels and star at 4.5:1 or more.');
  } finally { await app.close().catch(() => {}); await fs.rm(temp, { recursive: true, force: true }).catch(() => {}); }
})().catch(error => { console.error(error); process.exitCode = 1; });
