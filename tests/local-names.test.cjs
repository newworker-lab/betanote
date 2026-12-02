// A name another computer recorded that Windows cannot make (desktop/local-names.cjs): written there in its own form,
// always the same, while the records keep the name as recorded. Windows' rules are tried here on any system.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const names = require('../desktop/local-names.cjs');
const { Library, atomicJson } = require('../desktop/storage.cjs');
const { InkStore } = require('../desktop/ink.cjs');
const { NotebookStore } = require('../desktop/notebook.cjs');
const { SyncEngine } = require('../desktop/sync.cjs');
const { createFullBackup, restoreFullBackup } = require('../desktop/backup.cjs');
const appName = require('../core/app-name.cjs');
const pdf = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF');

// Windows' rules for what runs inside, whatever this system is.
async function onWindows(work) { const before = names.platform; names.platform = 'win32'; try { return await work(); } finally { names.platform = before; } }

test('the form of a name on Windows, the same each time; other systems keep every name', () => {
  const cases = {
    'BERT: Pre-training?.pdf': 'BERT： Pre-training？.pdf', 'Notes: 2024/a*b.pdf': 'Notes： 2024/a＊b.pdf', '<x>|"y".pdf': '＜x＞｜＂y＂.pdf',
    'Notes.': 'Notes．', 'name. ': 'name．_', 'con.pdf': 'con_.pdf', 'CON': 'CON_', 'com1.tar.gz': 'com1_.tar.gz', 'lpt¹.pdf': 'lpt¹_.pdf',
    'a\u0001b.pdf': 'a_b.pdf', 'console.pdf': 'console.pdf', 'x .pdf': 'x .pdf', 'normal/name.pdf': 'normal/name.pdf', '논문: 요약.pdf': '논문： 요약.pdf',
  };
  for (const [recorded, local] of Object.entries(cases)) {
    assert.equal(names.localPath(recorded, 'win32'), local, recorded);
    assert.equal(names.localPath(local, 'win32'), local, 'a name in its own form stays: ' + local);
    assert.equal(names.localPath(recorded, 'linux'), recorded); assert.equal(names.localPath(recorded, 'darwin'), recorded);
  }
});

async function device(dir, name, shared, vaultId) {
  const root = path.join(dir, name); await fs.mkdir(root);
  if (vaultId) await atomicJson(path.join(root, appName.vaultDir, 'library.json'), { version: 2, id: vaultId, papers: [], notes: {}, collections: [], annotations: [] });
  const library = await Library.open(root), id = crypto.randomUUID();
  library.ink = new InkStore(library); library.notebooks = new NotebookStore(library);
  const sync = () => new SyncEngine({ library, ink: library.ink, notebooks: library.notebooks, folder: shared, deviceId: id, deviceName: name }).run();
  return { root, library, sync };
}

test('a PDF named on another system arrives on Windows in its own form; opened, listed and kept by its recorded name', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), `${appName.id}-names-`)); t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const shared = path.join(dir, 'Dropbox'); await fs.mkdir(shared);
  // Device A (this system's rules) finds the PDF in its vault folder.
  const a = await device(dir, 'A', shared);
  await fs.mkdir(path.join(a.root, 'Notes: 2024')); await fs.writeFile(path.join(a.root, 'Notes: 2024', 'BERT: Pre-training?.pdf'), pdf);
  await a.library.scan(); await a.library.save();
  const [paper] = a.library.data.papers, recorded = 'Notes: 2024/BERT: Pre-training?.pdf';
  assert.equal(paper.attachments[0].path, recorded);
  await a.sync();

  // Device B follows Windows' rules: the PDF is written as Notes： 2024/BERT： Pre-training？.pdf.
  const b = await device(dir, 'B', shared, a.library.data.id);
  await onWindows(async () => {
    const report = await b.sync();
    assert.deepEqual(report.missingFiles, [], 'nothing told missing');
    const local = path.join(b.root, 'Notes： 2024', 'BERT： Pre-training？.pdf');
    assert.deepEqual(await fs.readFile(local), pdf, 'written in its Windows form');
    assert.equal(await b.library.resolveFile(paper.id, 'attachment-' + paper.attachments[0].id), local, 'opened from there');
    // Reading the folder again finds that file as the recorded attachment, not a new paper; the folder is listed
    // by its recorded name.
    await b.library.scan();
    assert.equal(b.library.data.papers.length, 1);
    assert.equal(b.library.data.papers[0].attachments[0].path, recorded, 'the record keeps the recorded name');
    assert.deepEqual(b.library.folders, ['Notes: 2024']);
    // A new PDF put in that folder on Windows belongs to the same folder in the records.
    await fs.writeFile(path.join(b.root, 'Notes： 2024', 'second.pdf'), Buffer.concat([pdf, Buffer.from('\n% second')]));
    await b.library.scan();
    assert.deepEqual(b.library.data.papers.map(p => p.attachments[0].path).sort(), ['Notes: 2024/BERT: Pre-training?.pdf', 'Notes: 2024/second.pdf']);
    await b.library.save(); await b.sync();
    // A backup lists the PDF by its name on this disk, not as missing, and restores it there.
    await fs.mkdir(path.join(dir, 'backups'));
    const { folder: backup, missing } = await createFullBackup(b.library, path.join(dir, 'backups'));
    assert.equal(missing, 0);
    const restored = path.join(dir, 'restored'); await fs.mkdir(restored); await restoreFullBackup(backup, restored);
    assert.deepEqual(await fs.readFile(path.join(restored, 'Notes： 2024', 'BERT： Pre-training？.pdf')), pdf);
  });

  // Back on A the names are as A recorded them, and B's new PDF arrives under its recorded name.
  await a.sync();
  assert.deepEqual(a.library.data.papers.map(p => p.attachments[0].path).sort(), ['Notes: 2024/BERT: Pre-training?.pdf', 'Notes: 2024/second.pdf']);
  assert.ok(await fs.access(path.join(a.root, 'Notes: 2024', 'second.pdf')).then(() => true, () => false));
  assert.equal(await fs.access(path.join(a.root, 'Notes： 2024')).then(() => true, () => false), false, 'no Windows-form folder on A');
});

test('a recorded path names its file on this disk; on macOS a name is the same path composed or decomposed', () => {
  const was = names.platform;
  try {
    names.platform = 'win32'; assert.equal(names.diskPath(path.join('C', 'vault'), 'Notes: 1/a?.pdf'), path.join('C', 'vault', 'Notes： 1', 'a？.pdf'));
    names.platform = 'linux'; assert.equal(names.diskPath('/vault', 'Notes: 1/a?.pdf'), path.join('/vault', 'Notes: 1', 'a?.pdf'));
    const composed = '/vault/논문.pdf', decomposed = composed.normalize('NFD'); assert.notEqual(composed, decomposed);
    assert.equal(names.samePath(composed, composed), true);
    assert.equal(names.samePath(decomposed, composed), false, 'another file where names are kept as written');
    names.platform = 'darwin'; assert.equal(names.samePath(decomposed, composed), true); assert.equal(names.samePath('/vault/other.pdf', composed), false);
  } finally { names.platform = was; }
});
