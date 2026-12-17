// What a release leaves out of node_modules (scripts/package-ignore.cjs) against what the app loads from it:
// nothing the app requires is left out, and a package newly required by the app's code is named there first.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { builtinModules } = require('node:module');
const { NODE_MODULES_UNUSED, RUNTIME_PACKAGES } = require('../scripts/package-ignore.cjs');
const root = path.resolve(__dirname, '..');
const ignored = file => { const rel = '/' + path.relative(root, file).split(path.sep).join('/'); return NODE_MODULES_UNUSED.some(re => re.test(rel)); };
const packageOf = name => name.startsWith('@') ? name.split('/').slice(0, 2).join('/') : name.split('/')[0];

test('the packages the app requires are the ones named as loaded at run time', () => {
  const found = new Set();
  for (const dir of ['desktop', 'core']) for (const file of fs.readdirSync(path.join(root, dir)).filter(f => /\.(cjs|js)$/.test(f))) {
    const text = fs.readFileSync(path.join(root, dir, file), 'utf8');
    for (const m of text.matchAll(/\brequire(?:\.resolve)?\(\s*'([^'.][^']*)'\s*\)|\bimport\(\s*'([^'.][^']*)'\s*\)/g)) {
      const name = m[1] || m[2]; if (name === 'electron' || name.startsWith('node:') || builtinModules.includes(name)) continue;
      found.add(packageOf(name));
    }
  }
  assert.deepEqual([...found].filter(n => !RUNTIME_PACKAGES.includes(n)), [], 'a package the app loads is missing from RUNTIME_PACKAGES (scripts/package-ignore.cjs): check it is not left out of the release');
});

test('nothing the app loads is left out of the release', () => {
  const kept = ['@anthropic-ai/sdk', 'katex', 'pdf-lib', 'tesseract.js', 'tesseract.js-core/tesseract-core-simd', 'tesseract.js-core/tesseract-core', 'tesseract.js-core/tesseract-core-simd.wasm', 'tesseract.js-core/tesseract-core.wasm'].map(name => require.resolve(name));
  kept.push(path.join(root, 'node_modules', '@tesseract.js-data', 'eng', '4.0.0_best_int', 'eng.traineddata.gz'));
  for (const sub of ['dist/webapi/index.js', 'dist/webapi/jwt/verify.js']) kept.push(path.join(root, 'node_modules', 'jose', sub));
  for (const name of RUNTIME_PACKAGES) kept.push(path.join(root, 'node_modules', name, 'package.json'));
  for (const file of kept) { assert.ok(fs.existsSync(file), file); assert.equal(ignored(file), false, path.relative(root, file) + ' would be left out'); }
});

test('what the build copies or bundles into dist/ is left out of node_modules', () => {
  for (const file of ['node_modules/pdfjs-dist/build/pdf.mjs', 'node_modules/@napi-rs/canvas/index.js', 'node_modules/katex/dist/katex.min.js', 'node_modules/katex/dist/fonts/KaTeX_Main-Regular.ttf', 'node_modules/@codemirror/view/dist/index.js', 'node_modules/pdf-lib/es/index.js', 'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm', 'node_modules/@tesseract.js-data/eng/4.0.0/eng.traineddata.gz', 'node_modules/@anthropic-ai/sdk/index.js.map'])
    assert.equal(ignored(path.join(root, file)), true, file);
});
