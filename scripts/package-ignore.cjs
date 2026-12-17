// Paths under node_modules that a release leaves out (scripts/package.mjs `ignore`): see the note there.
// Each is matched against the path from the repository's root, with a leading slash.
const NODE_MODULES_UNUSED = [
  /^\/node_modules\/(pdfjs-dist|@napi-rs|@codemirror|@lezer|@marijn|style-mod|w3c-keyname|crelt)(\/|$)/,
  // KaTeX: the main process typesets a memo's math for its PDF (markdown.js) from dist/katex.js; the screen's copy is in dist/.
  /^\/node_modules\/katex\/(src|contrib|types)(\/|$)/,
  /^\/node_modules\/katex\/dist\/(fonts|contrib)(\/|$)/,
  /^\/node_modules\/katex\/dist\/katex\.(min\.js|mjs|css|min\.css)$/,
  /^\/node_modules\/pdf-lib\/(dist|es|src|ts3\.4)(\/|$)/,
  /^\/node_modules\/pdf-lib\/yarn\.lock$/,
  /^\/node_modules\/@anthropic-ai\/sdk\/src(\/|$)/,
  // tesseract.js 5.1.1 hands its core loader a true/false where the loader compares engine modes, so the cores it
  // loads are the plain ones (tesseract-core-simd, or tesseract-core without SIMD), never the -lstm builds.
  /^\/node_modules\/tesseract\.js-core\/tesseract-core(-simd)?-lstm\.(js|wasm|wasm\.js)$/,
  /^\/node_modules\/@tesseract\.js-data\/eng\/4\.0\.0(\/|$)/,
  /^\/node_modules\/.*\.(map|d\.ts|d\.mts|d\.cts)$/,
];
// The packages the app's own code loads from node_modules at run time; none of them may be left out whole.
const RUNTIME_PACKAGES = ['@anthropic-ai/sdk', 'jose', 'katex', 'pdf-lib', 'tesseract.js', 'tesseract.js-core', '@tesseract.js-data/eng'];
module.exports = { NODE_MODULES_UNUSED, RUNTIME_PACKAGES };
