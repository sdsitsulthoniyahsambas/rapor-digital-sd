'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { Store } = require('../src/main/store');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

test('cadangan manual memakai nama default berdasarkan kelas, rombel, semester, dan tahun ajaran', () => {
  const main = read('src/main/main.js');
  assert.match(main, /function namaFileCadanganAktif\(\)/);
  assert.match(main, /namaFileCadangan\(pengaturan\)/);
  const helper = require('../src/main/backup-name');
  assert.equal(helper.namaFileCadangan({ kelas: '2', rombel: 'A', semester: '1', tahun_pelajaran: '2026/2027' }), 'db_2.A_Ganjil_2026-2027.json');
  assert.equal(helper.namaFileCadangan({ kelas: '5', rombel: 'B', semester: '2', tahun_pelajaran: '2026/2027' }), 'db_5.B_Genap_2026-2027.json');
  assert.match(main, /showSaveDialog\(win, \{/);
  assert.match(main, /defaultPath: path\.join\(dir, nama\)/);
  assert.match(main, /fs\.writeFileSync\(filePath, JSON\.stringify\(store\.data, null, 1\)\)/);
});

test('cadangan otomatis menimpa satu file berdasarkan kelas, rombel, semester, dan tahun ajaran', () => {
  const store = read('src/main/store.js');
  assert.match(store, /namaFileCadangan\(pengaturan\)/);
  assert.match(store, /fs\.copyFileSync\(this\.file, f\)/);
  assert.doesNotMatch(store, /rapor-' \+ tgl/);
});

test('fitur pemulihan dan cadangan otomatis internal tetap tersedia', () => {
  const main = read('src/main/main.js');
  const store = read('src/main/store.js');
  const views = read('dist/js/views.js');
  assert.match(main, /ipcMain\.handle\('pulihkan'/);
  assert.match(main, /cadangan-pulihkan-otomatis/);
  assert.match(store, /cadanganHarian\(\)/);
  assert.match(views, /Cadangan otomatis internal/);
});

test('integrasi Google Drive telah dihapus dari kode dan tampilan', () => {
  const main = read('src/main/main.js');
  const preload = read('src/main/preload.js');
  const views = read('dist/js/views.js');
  assert.doesNotMatch(main + preload + views, /google.?drive|drive-aktifkan|driveBackup/i);
  assert.doesNotMatch(views, /Aktifkan cadangan online|Google Drive Sekolah/);
});

test('database rusak tanpa cadangan valid menghentikan pembukaan dan tidak membuat data kosong', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rapor-corrupt-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'rapor.json');
  fs.writeFileSync(file, '{ data rusak');
  assert.throws(() => new Store(dir), /Tidak ada cadangan otomatis yang valid/);
  assert.equal(fs.readFileSync(file, 'utf8'), '{ data rusak');
  assert.ok(fs.readdirSync(dir).some(n => n.startsWith('rapor.json.rusak-')));
});

test('database rusak dipulihkan dari cadangan otomatis yang valid', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rapor-recover-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const backupDir = path.join(dir, 'cadangan-otomatis');
  fs.mkdirSync(backupDir, { recursive: true });
  const valid = { aplikasi: 'rapor-digital-sd', versi: 1, tabel: { MURID: [], PENGATURAN: [] } };
  fs.writeFileSync(path.join(backupDir, 'backup-valid.json'), JSON.stringify(valid));
  fs.writeFileSync(path.join(dir, 'rapor.json'), '{ rusak');
  const store = new Store(dir);
  assert.deepEqual(store.baca('MURID'), []);
  assert.equal(store.data.aplikasi, 'rapor-digital-sd');
});


test('pemulihan mempertahankan metadata ekskulDiatur', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rapor-restore-metadata-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new Store(dir);
  const backup = {
    aplikasi: 'rapor-digital-sd',
    versi: 1,
    ekskulDiatur: true,
    tabel: { MURID: [], PENGATURAN: [], EKSKUL: [] }
  };

  store.ganti(backup);
  const restored = JSON.parse(fs.readFileSync(store.file, 'utf8'));
  assert.equal(restored.ekskulDiatur, true);
  assert.deepEqual(restored.tabel.EKSKUL, []);
});
