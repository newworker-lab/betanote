'use strict';
// A name another computer recorded that this one cannot make. A PDF named on macOS or Linux ("BERT: Pre-training?.pdf",
// "Notes." , "con.pdf") is synced to Windows, which refuses < > : " | ? * and control characters, a name ending in a
// dot or a space, and the device names (CON, PRN, AUX, NUL, COM0–9, LPT0–9, also with an extension). On Windows such
// a name is written to disk in a form it takes, always the same one, so no table is needed and nothing else changes:
// the records keep the name as it was recorded (rewriting them would bounce the name between the devices), and every
// place that turns a recorded path into a file on this disk goes through localPath (storage.cjs resolvePath,
// directory and scan, sync.cjs, backup.cjs, transfer.cjs).
//   : → ：  ? → ？  * → ＊  < → ＜  > → ＞  " → ＂  | → ｜  (the same letters, full width), a control character → _
//   a trailing dot → ．, a trailing space → _, a device name → name_ ("con.pdf" → "con_.pdf")
// Applying it again changes nothing: a name already written this way is its own form. On macOS and Linux every name
// is its own form.
const path = require('node:path');
const SWAP = { '<': '＜', '>': '＞', ':': '：', '"': '＂', '|': '｜', '?': '？', '*': '＊' };
const DEVICE = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])$/i;

function localName(name) {
  let out = String(name).replace(/[<>:"|?*]/g, c => SWAP[c]).replace(/[\u0000-\u001f]/g, '_');
  out = out.replace(/[. ]+$/, tail => tail.replace(/\./g, '．').replace(/ /g, '_'));
  const dot = out.indexOf('.'), stem = dot < 0 ? out : out.slice(0, dot);
  if (DEVICE.test(stem.trimEnd())) out = stem + '_' + out.slice(stem.length);
  return out;
}

// The form of a vault-relative path ("folder/name.pdf", already checked by Library.relative) on this computer's disk.
function localPath(relative, platform = names.platform) {
  if (platform !== 'win32' || typeof relative !== 'string') return relative;
  return relative.split('/').map(part => part ? localName(part) : part).join('/');
}

// The file on this computer's disk that a recorded vault-relative path names, under root (the vault's folder).
function diskPath(root, relative) { return path.join(root, ...localPath(relative).split('/')); }
// Whether a path as the system gives it back (realpath) is the path that was asked for. macOS keeps a name as it was
// written (a Korean name from Finder decomposed, NFD) and finds it by either form, while a record holds it composed
// (NFC, storage.cjs scan): there the two are the same path when they are the same composed.
function samePath(real, asked, platform = names.platform) {
  return real === asked || (platform === 'darwin' && real.normalize('NFC') === asked.normalize('NFC'));
}

// Whose rules apply: this computer's (a test sets 'win32' or 'darwin' to try another system's).
const names = { platform: process.platform, localName, localPath, diskPath, samePath };
module.exports = names;
