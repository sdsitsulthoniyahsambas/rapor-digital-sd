const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');

test('versi rilis aplikasi dan lockfile seragam pada 1.3.7', () => {
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(pkg.version, '1.3.7');
  assert.equal(lock.version, '1.3.7');
  assert.equal(lock.packages[''].version, '1.3.7');
});

test('identitas splash screen menampilkan nama sekolah dan versi 1.3.7', () => {
  const splash = read('dist/splash.html');
  assert.match(splash, /RAPOR DIGITAL SD/);
  assert.match(splash, /SDS ISLAM TERPADU SULTHONIYAH SAMBAS/);
  assert.match(splash, /VERSI 1\.3\.7/);
  assert.match(splash, /Dikembangkan oleh Asyari/);
});

test('footer sidebar menampilkan identitas SDSIT dan versi aplikasi aktif', () => {
  const core = read('dist/js/core.js');
  const html = read('dist/index.html');
  assert.match(core, /SDSIT Sulthoniyah Sambas · v/);
  assert.match(core, /S\.d\.versi \|\| '1\.3\.7'/);
  assert.match(html, /#sbSub\s*\{\s*display:\s*none\s*!important;/);
});

test('mekanisme update GitHub tetap tersedia untuk rilis NSIS v1.3.7', () => {
  const main = read('src/main/main.js');
  const builder = read('electron-builder.yml');
  const workflow = read('.github/workflows/release-production.yml');
  const views = read('dist/js/views.js');
  assert.match(main, /require\('electron-updater'\)/);
  assert.match(main, /autoUpdater\.checkForUpdates\(\)/);
  assert.match(main, /autoUpdater\.downloadUpdate\(\)/);
  assert.match(main, /autoUpdater\.quitAndInstall\(false, true\)/);
  assert.match(main, /buatCadanganSebelumPembaruan\(\)/);
  assert.match(builder, /provider: github/);
  assert.match(builder, /owner: sdsitsulthoniyahsambas/);
  assert.match(builder, /repo: rapor-digital-sd/);
  assert.match(builder, /target: nsis/);
  assert.match(workflow, /tags:\s*\n\s*- "v\*"/);
  assert.match(workflow, /npm run release:win/);
  assert.match(views, /btnPeriksaPembaruan/);
  assert.match(views, /btnUnduhPembaruan/);
  assert.match(views, /btnPasangPembaruan/);
});

test('identitas aplikasi tidak mengubah App ID dan folder data pengguna produksi', () => {
  const builder = read('electron-builder.yml');
  const main = read('src/main/main.js');
  assert.match(builder, /appId: id\.asyari\.rapordigitalsd/);
  assert.match(main, /path\.join\(app\.getPath\('appData'\), 'Rapor Digital SD'\)/);
});
