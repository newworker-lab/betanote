// End-to-end check in the real Electron app (APP_TEST_SOURCE=1 runs the source): on Windows and Linux the main window's
// title bar is drawn by the screen (desktop/titlebar.js, main.cjs customTitleBar). Its menus are the app menu's: a menu
// pressed opens that menu's submenu under its button (stubbed here to record where), Alt with a menu's letter opens it,
// Alt alone moves to the menus, their names follow the screen's language, the window buttons are the bar's own, and the
// bar goes in full screen. With
// APP_NATIVE_TITLEBAR=1 the system's bar and menu row stay and nothing is drawn. (Without a display the bar is drawn only
// when APP_TEST_TITLEBAR=1 asks, as here; the other tests keep the app's height they were measured for.) 
const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const appName = require('../core/app-name.cjs');
const root = path.resolve(__dirname, '..');
(async () => {
  if (process.platform === 'darwin') { console.log('SKIP titlebar: macOS keeps its menus in the system bar'); return; }
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), `${appName.id}-titlebar-`));
  const executable = require('./app-executable.cjs')(root);
  const launch = async (env = {}) => {
    const app = await electron.launch({ executablePath: executable, env: { ...process.env, APP_TEST_TITLEBAR: '1', ...env }, args: [...(process.env.APP_TEST_SOURCE === '1' ? [root] : []), '--no-sandbox', '--ozone-platform=headless', '--disable-gpu', `--user-data-dir=${path.join(temp, 'profile')}`], timeout: 20000 });
    const p = await app.firstWindow(); p.setDefaultTimeout(15000);
    p.on('pageerror', e => { console.error(e); process.exitCode = 1; });
    await p.waitForFunction(() => document.querySelector('#app')?.children.length > 0);
    return { app, p };
  };
  let app;
  try {
    let p; ({ app, p } = await launch());
    const menus = p.locator('.app-titlebar .titlebar-menus [data-titlebar-menu]');
    await menus.first().waitFor();
    assert.deepEqual(await menus.allTextContents(), ['파일', '편집', '보기', '자료', '도움말']);
    assert.equal(await p.locator('.titlebar-title').textContent(), appName.name);
    assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isMenuBarVisible()), false, 'no menu row of the system');
    const geom = await p.evaluate(() => ({ bar: Math.round(document.querySelector('.app-titlebar').getBoundingClientRect().height), app: Math.round(document.querySelector('#app > *').getBoundingClientRect().top), drag: getComputedStyle(document.querySelector('.app-titlebar')).webkitAppRegion, button: getComputedStyle(document.querySelector('[data-titlebar-menu]')).webkitAppRegion }));
    assert.deepEqual(geom, { bar: 34, app: 34, drag: 'drag', button: 'no-drag' }, 'the app under the bar; the bar drags the window, its menus do not');
    // The library under the bar: its 자료 목록으로 건너뛰기 is out of sight (no edge of it over the menus) until it has
    // the focus, and then below the bar.
    const vault = path.join(temp, 'vault'); await fs.mkdir(vault);
    await app.evaluate(({ dialog }, v) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [v] }); }, vault);
    await p.locator('[data-action="storage"]').first().click(); await p.locator('.library').waitFor();
    const skip = () => p.locator('.skip-link').evaluate(n => { const r = n.getBoundingClientRect(), s = getComputedStyle(n); return { bottom: Math.round(r.bottom), top: Math.round(r.top), clipped: s.clipPath !== 'none' }; });
    const hidden = await skip(); assert.ok(hidden.bottom <= 0 && hidden.clipped, JSON.stringify(hidden));
    await p.locator('.skip-link').focus(); const shown = await skip(); assert.ok(shown.top >= 34 && !shown.clipped, JSON.stringify(shown));
    await p.evaluate(() => document.activeElement?.blur());
    // The window buttons are the bar's own (no box of Electron's over it): they minimize, maximize or restore, and close.
    assert.deepEqual(await p.locator('.titlebar-room [data-window-control]').evaluateAll(list => list.map(b => b.dataset.windowControl)), ['minimize', 'maximize', 'close']);
    assert.equal(await p.locator('.titlebar-room').evaluate(n => getComputedStyle(n).webkitAppRegion), 'no-drag');
    await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; globalThis.calls = []; for (const k of ['minimize', 'maximize', 'unmaximize', 'close']) w[k] = () => globalThis.calls.push(k); w.isMaximized = () => globalThis.calls.includes('maximize'); });
    await p.locator('[data-window-control="minimize"]').click(); await p.locator('[data-window-control="maximize"]').click(); await p.waitForTimeout(150);
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.send('window-maximized', true));
    await p.locator('[data-window-control="maximize"][aria-label="이전 크기로"]').waitFor();
    await p.locator('[data-window-control="maximize"]').click(); await p.locator('[data-window-control="close"]').click(); await p.waitForTimeout(150);
    assert.deepEqual(await app.evaluate(() => globalThis.calls), ['minimize', 'maximize', 'unmaximize', 'close']);
    // A menu pressed opens the app menu's own submenu, under its button.
    await app.evaluate(({ Menu }) => { globalThis.popped = []; Menu.getApplicationMenu().items.forEach((item, i) => { if (item.submenu) item.submenu.popup = options => { globalThis.popped.push({ i, x: options.x, y: options.y }); setTimeout(() => options.callback?.(), 50); }; }); });
    const box = await menus.nth(2).boundingBox();
    await menus.nth(2).click();
    await p.waitForFunction(() => document.querySelector('[data-titlebar-menu="2"]').getAttribute('aria-expanded') === 'false');
    assert.deepEqual(await app.evaluate(() => globalThis.popped), [{ i: 2, x: Math.round(box.x), y: Math.round(box.y + box.height) }]);
    // Alt and a menu's letter opens it; Alt alone moves to the menus, ← → between them, Enter opens one.
    await p.keyboard.press('Alt+f'); await p.waitForTimeout(150); assert.deepEqual((await app.evaluate(() => globalThis.popped)).map(x => x.i), [2, 0], 'Alt+F: 파일');
    await p.keyboard.press('Alt+h'); await p.waitForTimeout(150); assert.equal((await app.evaluate(() => globalThis.popped)).at(-1).i, 4, 'Alt+H: 도움말');
    await p.evaluate(() => document.activeElement?.blur()); // (the menu pressed above kept the focus: Alt would leave)
    await p.keyboard.down('Alt'); await p.keyboard.up('Alt');
    assert.equal(await p.evaluate(() => document.activeElement?.dataset.titlebarMenu), '0', 'Alt alone: to the menus');
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); assert.equal(await p.evaluate(() => document.activeElement?.dataset.titlebarMenu), '2');
    await p.keyboard.press('Enter'); await p.waitForTimeout(150); assert.equal((await app.evaluate(() => globalThis.popped)).at(-1).i, 2);
    await p.keyboard.press('Escape'); assert.equal(await p.evaluate(() => Boolean(document.activeElement?.dataset.titlebarMenu)), false, 'Esc leaves the menus');
    await p.keyboard.down('Alt'); await p.keyboard.up('Alt'); await p.keyboard.down('Alt'); await p.keyboard.up('Alt');
    assert.equal(await p.evaluate(() => Boolean(document.activeElement?.dataset.titlebarMenu)), false, 'Alt again leaves them');
    // The names follow the screen's language (the app menu is built again).
    await app.close(); app = null;
    ({ app, p } = await launch({ APP_UI_LANG: 'en' }));
    await p.locator('[data-titlebar-menu]').first().waitFor();
    assert.deepEqual(await p.locator('[data-titlebar-menu]').allTextContents(), ['File', 'Edit', 'View', 'Items', 'Help']);
    // Full screen: the bar goes and the app has the whole height.
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.send('window-full-screen', true));
    await p.waitForFunction(() => getComputedStyle(document.querySelector('.app-titlebar')).display === 'none' && document.querySelector('#app > *').getBoundingClientRect().top === 0);
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.send('window-full-screen', false));
    await p.waitForFunction(() => document.querySelector('#app > *').getBoundingClientRect().top === 34);
    await app.close(); app = null;
    // The system's bar kept (APP_NATIVE_TITLEBAR=1): nothing drawn, the app from the top.
    ({ app, p } = await launch({ APP_NATIVE_TITLEBAR: '1' }));
    assert.equal(await p.locator('.app-titlebar').count(), 0); assert.equal(await p.evaluate(() => document.querySelector('#app > *').getBoundingClientRect().top), 0);
    await app.close(); app = null;
    console.log('PASS title bar drawn by the screen: the app menu\'s submenus under their buttons, Alt and the menu letters, the language, full screen, and the system bar when asked');
  } finally {
    await app?.close().catch(() => {});
    await fs.rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  }
})().catch(error => { console.error(error); process.exit(1); });
