// A vault kept in git (desktop/vault-git.cjs): the files each computer keeps for itself are named in .<id>/.gitignore,
// and files of those git already tracks are found from git's index, so the app can say how to stop it.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const { localTracked, untrackCommand } = require('../desktop/vault-git.cjs');
const appName = require('../core/app-name.cjs');
const hasGit = (() => { try { execFileSync('git', ['--version'], { stdio: 'ignore' }); return true; } catch { return false; } })();

async function folder(t) { const dir = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), `${appName.id}-git-`))); t.after(() => fs.rm(dir, { recursive: true, force: true })); return dir; }
const write = async (file, text = '{}') => { await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(file, text); };

test('outside a repository, or with git\'s index naming none of those files, nothing is found', async t => {
  const dir = await folder(t), vault = path.join(dir, 'papers'); await write(path.join(vault, appName.vaultDir, 'library.json'));
  assert.equal(await localTracked(vault), null);
  await write(path.join(dir, '.git', 'index'), `DIRC....${appName.vaultDir}/library.json\0papers/x.pdf\0`);
  assert.equal(await localTracked(vault), null, 'the index names papers/.<id>/library.json only');
});

test('a backup, sync state, translation in progress or set-aside record in the index is found, the vault in a subfolder too', async t => {
  const dir = await folder(t), vault = path.join(dir, 'papers'), at = `papers/${appName.vaultDir}`;
  for (const name of ['backups/1795432376453-ee2ea2b3-1d38-4d1b-b29c-405550cce25b.json', 'sync/state-a.json', 'translation-1793776317648692.chunks.json', 'library.corrupt-0bc72b5d-5bc7-47c5-98b8-5c3d9dbef204.json']) {
    await write(path.join(dir, '.git', 'index'), `DIRC....${at}/library.json\0${at}/${name}\0`);
    assert.deepEqual(await localTracked(vault), { top: dir, vault: at }, name);
  }
  // A worktree's .git is a file naming the git directory.
  const other = await folder(t), work = path.join(other, 'work'); await fs.mkdir(work);
  await write(path.join(other, 'store', 'index'), `DIRC....${appName.vaultDir}/backups/1-a.json\0`); await fs.writeFile(path.join(work, '.git'), 'gitdir: ../store\n');
  assert.deepEqual(await localTracked(work), { top: work, vault: appName.vaultDir });
});

test('with git: the command takes those files out of git and keeps them on disk; a pull then meets no backups', { skip: !hasGit && 'git is not installed' }, async t => {
  const dir = await folder(t), git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@example.test', GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@example.test' } });
  git('init', '-q');
  const vault = path.join(dir, appName.vaultDir), backup = path.join(vault, 'backups', '1795432376453-ee2ea2b3-1d38-4d1b-b29c-405550cce25b.json');
  await write(path.join(vault, 'library.json')); await write(backup); await write(path.join(vault, 'translation-1.chunks.json'));
  git('add', '-A'); git('commit', '-q', '-m', 'vault');
  assert.deepEqual(await localTracked(dir), { top: dir, vault: appName.vaultDir });
  // The .gitignore the app writes when it opens the vault, then the command it gives.
  const { gitignore } = require('../desktop/vault-git.cjs'); await gitignore(vault);
  execFileSync('sh', ['-c', untrackCommand(appName.vaultDir)], { cwd: dir, env: { ...process.env, GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@example.test', GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@example.test' } });
  assert.deepEqual(git('ls-files').trim().split('\n').sort(), [`${appName.vaultDir}/.gitignore`, `${appName.vaultDir}/library.json`]);
  await fs.access(backup); assert.equal(await localTracked(dir), null);
  // A new backup is not seen by git.
  await write(path.join(vault, 'backups', '1796119967161-4898e891-59ba-4157-bbb5-7380fe4bf27e.json'));
  assert.equal(git('status', '--porcelain').trim(), '');
});
