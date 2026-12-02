// Seals a packaged app (release/<id>-<platform>-<arch>, as scripts/package.mjs leaves it) by turning off what an app in
// use never needs and a program on the same computer could use to run code as this app (Electron fuses):
//   RunAsNode                          ELECTRON_RUN_AS_NODE=1 <app> script.js runs any script as the app
//   EnableNodeOptionsEnvironmentVariable  NODE_OPTIONS=--require … loads code into it
//   EnableNodeCliInspectArguments      --inspect attaches a debugger to it
//   OnlyLoadAppFromAsar                the app is read from app.asar only (not a resources/app folder put beside it)
// Left on: GrantFileProtocolExtraPrivileges. The screen is on app://ui since 1.1.9 (desktop/ui-protocol.cjs) and no
// longer needs it, but turned off it also takes localStorage from file:// pages, and the one-time move of the screen's
// settings from 1.1.8 (moveLocalStorage) reads them from an empty file:// page. It can be turned off once no install
// still has settings to move (DEVELOPMENT.md, "화면은 app://ui").
// Run after the packaged app has been tested (the tests drive it through --inspect, which this turns off) and before
// it is archived, zipped or laid out as an MSIX; a macOS app is signed again afterwards (the binary changes).
//   node scripts/fuses.mjs linux win32 darwin-arm64 …     (release/<id>-linux-x64, release/<id>-win32-x64, …)
//   node scripts/fuses.mjs <folder> …                     (a packaged app folder named outright)
import fuses from '@electron/fuses'; // a CommonJS package: its names come from the default export
const { flipFuses, getCurrentFuseWire, FuseVersion, FuseV1Options } = fuses;
const ENABLED = '1'.charCodeAt(0), DISABLED = '0'.charCodeAt(0); // how the wire holds a fuse's state
import { readFile, access } from 'node:fs/promises';
import path from 'node:path';
const appName = JSON.parse(await readFile(new URL('../core/app-name.json', import.meta.url), 'utf8'));
const exists = file => access(file).then(() => true, () => false);
const wanted = {
  [FuseV1Options.RunAsNode]: false,
  [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
  [FuseV1Options.EnableNodeCliInspectArguments]: false,
  [FuseV1Options.OnlyLoadAppFromAsar]: true,
};
if (process.argv.length < 3) throw new Error('Name the packaged app folders: node scripts/fuses.mjs release/<id>-linux-x64 …');
const SHORT = { linux: 'linux-x64', win32: 'win32-x64' }, NAMED = /^(linux|win32|darwin)-(x64|arm64)$/;
for (const arg of process.argv.slice(2)) {
  const short = SHORT[arg] || (NAMED.test(arg) ? arg : ''), folder = short ? path.join('release', `${appName.id}-${short}`) : arg;
  const mac = path.join(folder, `${appName.id}.app`), exe = path.join(folder, `${appName.id}.exe`);
  const target = await exists(mac) ? mac : await exists(exe) ? exe : path.join(folder, appName.id);
  if (!await exists(target)) throw new Error(`No packaged app in ${folder}`);
  await flipFuses(target, { version: FuseVersion.V1, ...wanted });
  // Read back: a fuse not as wanted stops the release.
  const wire = await getCurrentFuseWire(target);
  for (const [fuse, on] of Object.entries(wanted)) {
    const state = wire[fuse];
    if (state !== (on ? ENABLED : DISABLED)) throw new Error(`${target}: fuse ${FuseV1Options[fuse]} is ${String.fromCharCode(state)}`);
  }
  console.log(`Sealed ${target}`);
}
