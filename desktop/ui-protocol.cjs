'use strict';
// The screen is served from app://ui/ (the built dist/ folder), not from file://. On a file:// page the page's own
// origin ('self' in its Content-Security-Policy) is every file on the computer, and Electron gives such pages more
// than a browser would (fetching any file:// address); app://ui is one origin that holds only the app's own files, so
// the Electron fuse GrantFileProtocolExtraPrivileges can be turned off (scripts/fuses.mjs).
//   app://ui/<path>          a file of dist/ (GET and HEAD only; no "..", no hidden files)
//   app://ui/print/<token>   a page handed to the hidden print window (printPdf), held in memory while it prints
//   app://ui/blank           an empty page of this origin (moving the screen's settings, below)
// app://pdf/… and app://note-image/… (a vault's PDFs and memo pictures) stay as they were (main.cjs).
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const UI_HOST = 'ui';
const DIST = path.join(__dirname, '..', 'dist');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf',
};
const HEADERS = { 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache' };
const BLANK = '<!doctype html><meta charset="utf-8"><title></title>';

// The address of a page of the screen: uiUrl() is the app itself, uiUrl('index.html', {notebookWindow: '1', …}) a
// window of it.
function uiUrl(page = 'index.html', query = null) {
  const url = new URL(page, `app://${UI_HOST}/`);
  for (const [name, value] of Object.entries(query || {})) url.searchParams.set(name, String(value));
  return url.href;
}
// Whether an address is that page of the screen (any query, no other page or origin). Node's URL gives a custom
// scheme no origin, so the scheme and host are compared.
function isUiPage(address, page = 'index.html') {
  try { const url = new URL(address); return url.protocol === 'app:' && url.host === UI_HOST && url.pathname === '/' + page; } catch { return false; }
}

const notFound = () => new Response('Not found', { status: 404, headers: HEADERS });
const reply = (request, body, type) => new Response(request.method === 'HEAD' ? null : body, { headers: { 'content-type': type, ...HEADERS } });

// Pages waiting for the print window, by token.
const prints = new Map();
// Holds a page for the print window; the address it is served at and a function that lets it go.
function printPage(html) {
  const token = crypto.randomBytes(16).toString('hex');
  prints.set(token, String(html));
  return { url: uiUrl(`print/${token}`), done: () => prints.delete(token) };
}

// The answer to a request for app://ui/…: a file of dist (read through Electron's fs, so inside app.asar too), a
// page held for printing, or the blank page. Anything else, any other method, a path climbing out of dist or naming
// a hidden file (dist/.dev-reload.json) is "not found".
async function uiResponse(request, { dist = DIST } = {}) {
  if (!['GET', 'HEAD'].includes(request.method)) return notFound();
  let parts;
  try { parts = new URL(request.url).pathname.split('/').filter(Boolean).map(decodeURIComponent); } catch { return notFound(); }
  if (!parts.length) parts = ['index.html'];
  if (parts.some(part => part.startsWith('.') || /[\\/:\0]/.test(part))) return notFound();
  if (parts[0] === 'print' && parts.length === 2) { const html = prints.get(parts[1]); return html == null ? notFound() : reply(request, html, TYPES['.html']); }
  if (parts.length === 1 && parts[0] === 'blank') return reply(request, BLANK, TYPES['.html']);
  const root = path.resolve(dist), file = path.join(root, ...parts);
  if (!file.startsWith(root + path.sep)) return notFound();
  let body;
  try { body = await fs.readFile(file); } catch { return notFound(); }
  return reply(request, body, TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
}

// Until 1.1.9 the screen ran on file://, and what it keeps in localStorage (theme, panel sizes, sort orders, the
// notebook last open …) belongs to that origin (one storage for every file:// page). Once, before the screen first
// opens on app://ui, each key is copied across where app://ui has none yet; the file:// copy is left for an older
// version. It is done in the main window itself, which then goes on to the screen: a second window at start would
// be taken for the app's first by whatever drives it (the tests), and a window made straight after another was
// destroyed can fail to load. Returns how many keys were copied.
async function moveLocalStorage({ window, tmpdir }) {
  const temp = await fs.mkdtemp(path.join(tmpdir, 'storage-'));
  try {
    const page = path.join(temp, 'old.html'); await fs.writeFile(page, BLANK);
    await window.loadFile(page);
    const entries = await window.webContents.executeJavaScript('JSON.stringify(Object.keys(localStorage).map(key=>[key,localStorage.getItem(key)]))');
    if (JSON.parse(entries).length === 0) return 0;
    await window.loadURL(uiUrl('blank'));
    return await window.webContents.executeJavaScript(`(()=>{let n=0;for(const [key,value] of JSON.parse(${JSON.stringify(entries)}))if(localStorage.getItem(key)===null){localStorage.setItem(key,value);n++;}return n;})()`);
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
}

module.exports = { uiUrl, isUiPage, uiResponse, printPage, moveLocalStorage };
