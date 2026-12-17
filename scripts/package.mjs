import { packager } from '@electron/packager';
import { fileURLToPath } from 'node:url';
import { readdir, readFile, mkdir, copyFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { initializeProxy } from '@electron/get';
if (process.env.HTTPS_PROXY || process.env.HTTP_PROXY) initializeProxy();
const platform = process.argv[2] || process.platform;
if (!['linux', 'win32', 'darwin'].includes(platform)) throw new Error('Supported targets: linux, win32, darwin');
// macOS is built for Apple silicon (arm64) and Intel (x64) apart: `node scripts/package.mjs darwin arm64`. Its icon
// (brand/<id>.icns) is made on the Mac that builds it (.github/workflows/mac.yml), from the 1024px PNG.
const arch = platform === 'darwin' ? (process.argv[3] || process.arch) : 'x64';
if (!['x64', 'arm64'].includes(arch)) throw new Error('Supported architectures: x64, arm64');
// The app needs only these at its top level; everything else in the repository
// (tests, docs, scripts, CI settings, agent notes, README) stays out of the package.
const APP_ENTRIES = ['core', 'desktop', 'dist', 'node_modules', 'package.json'];
// The app's name file (core/app-name.json): the folder and executable are its id, the settings folder its product name
// (package.json productName, checked against the name file by tests/app-name.test.cjs), Windows' file details its name.
const appName = JSON.parse(await readFile(new URL('../core/app-name.json', import.meta.url), 'utf8'));
const { NODE_MODULES_UNUSED } = createRequire(import.meta.url)('./package-ignore.cjs');
const outputs = await packager({
  dir: fileURLToPath(new URL('../', import.meta.url)),
  // No letter outside ASCII in a path: the id names the folder and the executable; the window, the menu and Windows'
  // file details show the name.
  name: appName.id, executableName: appName.id, icon: fileURLToPath(new URL(`../brand/${appName.id}`, import.meta.url)), platform, arch, out: 'release', overwrite: true,
  // macOS: the bundle's identifier and category; the name under the Dock and in the menu bar is the product name.
  ...(platform === 'darwin' ? { appBundleId: `io.github.newworker-lab.${appName.id}`, appCategoryType: 'public.app-category.productivity', extendInfo: { CFBundleDisplayName: appName.product, CFBundleName: appName.product } } : {}),
  win32metadata: { ProductName: appName.name, FileDescription: appName.name },
  ignore: [
    /^\/(release|tests|docs|scripts|brand|msix|\.git|\.github|\.claude|\.superpowers|\.vscode)(\/|$)/,
    /^\/[^/]+\.md$/,
    /^\/LICENSE$/, // the app's licence goes beside the executable (scripts/archive.py), not into app.asar
    /^\/\.(gitignore|gitattributes|editorconfig|npmrc|env[^/]*)$/,
    /^\/package-lock\.json$/,
    // Production packages the running app never loads from node_modules (they are a large part of the package):
    // what the build already copied or bundled into dist/ (PDF.js with its optional canvas binaries, the
    // CodeMirror editor), and inside the packages it does load, the builds, sources, type files and source maps
    // that `require` never reaches. OCR loads two of the four tesseract cores and the
    // 4.0.0_best_int data (scripts/package-ignore.cjs). tests/package-contents.test.cjs keeps this list and the app's own requires in step.
    ...NODE_MODULES_UNUSED,
  ],
  // OCR runs tesseract.js in a worker thread that loads its WASM core and
  // language data from disk; those cannot be read inside app.asar.
  prune: true, asar: { unpack: '**/node_modules/{tesseract.js,tesseract.js-core,@tesseract.js-data}/**' },
  // Checked before the app is sealed into app.asar, so a new repository file
  // never reaches a release unnoticed.
  afterPrune: [async ({ buildPath }) => {
    const extra = (await readdir(buildPath)).filter(name => !APP_ENTRIES.includes(name));
    if (extra.length) throw new Error(`Files not needed by the app would be packaged: ${extra.join(', ')}`);
  }],
});
// The licence and notices go into the app's resources folder, inside the .app on macOS, so every package carries
// them (the macOS zip holds the .app alone; the MSIX is this folder) and the app shows them (desktop/notices.cjs).
// Electron's own licence and Chromium's notices, which the packager leaves beside the app, are copied too.
const { NOTICES, NOTICE_DIR } = createRequire(import.meta.url)('../desktop/notices.cjs');
const repo = fileURLToPath(new URL('../', import.meta.url));
for (const out of outputs) {
  const resources = platform === 'darwin' ? path.join(out, `${appName.id}.app`, 'Contents', 'Resources') : path.join(out, 'resources');
  await mkdir(path.join(resources, NOTICE_DIR), { recursive: true });
  for (const notice of Object.values(NOTICES))
    await copyFile(notice.electron ? path.join(out, notice.electron) : path.join(repo, ...notice.source), path.join(resources, NOTICE_DIR, notice.packaged));
}
console.log(outputs.join('\n'));
