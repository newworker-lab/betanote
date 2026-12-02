'use strict';
// A vault kept in a git repository (the vault folder, or a folder above it, committed and pulled on several computers).
// What the app keeps in .<id> for this computer alone must stay out of git, or every pull meets the other computer's:
// each computer writes its own metadata backups and prunes the old ones (backups/: added on one side, deleted on the
// other, the pull stops), its own sync state (sync/), a translation's work in progress (translation-*.chunks.json,
// which a sync does not carry either), a set-aside unreadable library.json (library.corrupt-*.json) and its lease.
//   gitignore(directory)  writes those names into .<id>/.gitignore: a missing file is made, one there keeps every
//                         line of the person's and gets the missing names once, after a comment of the app's.
//   localTracked(root)    whether git already tracks such files of this vault (a .gitignore does not untrack them):
//                         the repository's top and the vault's folder in it, or null. It reads git's index, nothing
//                         else, and runs no git.
const fs = require('node:fs/promises');
const path = require('node:path');
const { VAULT_DIR } = require('./legacy.cjs');
const appName = require('../core/app-name.cjs');

const LOCAL = ['writer.lock', 'writer.lock.*', 'backups/', 'sync/', 'translation-*.chunks.json', 'library.corrupt-*.json'];
const HEAD = `# ${appName.name}: files this computer keeps for itself (not to be committed)`;

async function gitignore(directory) {
  const file = path.join(directory, '.gitignore');
  let text = null;
  try { text = await fs.readFile(file, 'utf8'); } catch (error) { if (error.code !== 'ENOENT') return false; }
  const have = new Set((text || '').split(/\r?\n/).map(line => line.trim()));
  const missing = LOCAL.filter(name => !have.has(name) && !have.has('/' + name));
  if (!missing.length) return false;
  const lines = text === null ? missing : [...(text && !text.endsWith('\n') ? [''] : []), ...(have.has(HEAD) ? [] : [HEAD]), ...missing];
  try { await fs.writeFile(file, lines.join('\n') + '\n', { flag: text === null ? 'wx' : 'a' }); return true; } catch { return false; }
}

// The git directory of the repository a folder is in (walking up), and the repository's top; null outside one.
async function repository(folder) {
  for (let at = folder; ; at = path.dirname(at)) {
    const dotGit = path.join(at, '.git'), info = await fs.stat(dotGit).catch(() => null);
    if (info?.isDirectory()) return { top: at, gitDir: dotGit };
    if (info?.isFile()) { const link = /^gitdir:\s*(.+)$/m.exec(await fs.readFile(dotGit, 'utf8').catch(() => ''))?.[1]?.trim(); if (link) return { top: at, gitDir: path.resolve(at, link) }; }
    if (path.dirname(at) === at) return null;
  }
}

async function localTracked(root) {
  const repo = await repository(root); if (!repo) return null;
  const index = await fs.readFile(path.join(repo.gitDir, 'index')).catch(() => null); if (!index) return null;
  const vault = path.relative(repo.top, path.join(root, VAULT_DIR)).split(path.sep).join('/');
  // Index paths are stored whole (index versions 2 and 3, git's default); a v4 index shortens them and is not looked into.
  const names = index.toString('latin1'), at = Buffer.from(vault + '/', 'utf8').toString('latin1');
  const tracked = ['backups/', 'sync/'].some(name => names.includes(at + name)) || new RegExp(at.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(translation-[-a-zA-Z0-9]+\\.chunks\\.json|library\\.corrupt-[-a-f0-9]+\\.json)').test(names);
  return tracked ? { top: repo.top, vault } : null;
}

// The command that stops git tracking them, run in the repository's top (the files stay on this disk).
const untrackCommand = vault => `git rm -r --cached -q --ignore-unmatch ${['backups', 'sync', '*.chunks.json', 'library.corrupt-*.json'].map(name => `'${vault}/${name}'`).join(' ')} && git add '${vault}/.gitignore' && git commit -m "Keep ${appName.name}'s per-computer files out of git"`;

module.exports = { LOCAL, gitignore, localTracked, untrackCommand };
