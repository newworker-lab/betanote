'use strict';
// The licence and notices every package carries, and where the app reads them for 설정 → 알림·도움말 → 라이선스.
// scripts/package.mjs copies them into the app's resources folder (on macOS inside the .app), so a macOS zip and
// an MSIX carry them as the Windows and Linux archives do. From the source they are read where they are.
const path = require('node:path');
const NOTICES = {
  app: { packaged: 'LICENSE.txt', source: ['LICENSE'] },
  notices: { packaged: 'THIRD_PARTY_NOTICES.md', source: ['THIRD_PARTY_NOTICES.md'] },
  commercial: { packaged: 'COMMERCIAL.md', source: ['COMMERCIAL.md'] },
  electron: { packaged: 'LICENSE-electron.txt', source: ['node_modules', 'electron', 'dist', 'LICENSE'], electron: 'LICENSE' },
  chromium: { packaged: 'LICENSES.chromium.html', source: ['node_modules', 'electron', 'dist', 'LICENSES.chromium.html'], electron: 'LICENSES.chromium.html' }
};
const NOTICE_DIR = 'notices';
// The file of a notice, or null for a name that is not one.
function noticeFile(name, { packaged, resourcesPath, appPath }) {
  const notice = Object.hasOwn(NOTICES, name) ? NOTICES[name] : null;
  if (!notice) return null;
  return packaged ? path.join(resourcesPath, NOTICE_DIR, notice.packaged) : path.join(appPath, ...notice.source);
}
module.exports = { NOTICES, NOTICE_DIR, noticeFile };
