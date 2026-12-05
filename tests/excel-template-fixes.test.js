'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const template = fs.readFileSync(path.join(root, 'src/main/template.js'), 'utf8');
const views = fs.readFileSync(path.join(root, 'dist/js/views.js'), 'utf8');
const core = fs.readFileSync(path.join(root, 'dist/js/core.js'), 'utf8');
const cetak = fs.readFileSync(path.join(root, 'dist/js/cetak.js'), 'utf8');

test('nomor mapel pada baris rapor disejajarkan vertikal ke tengah', () => {
  assert.match(cetak, /<td class="c" style="vertical-align:middle">\$\{no\}<\/td>/);
});

test('Editor Dokumen disembunyikan dari navigasi tetapi implementasinya tetap tersedia', () => {
  assert.doesNotMatch(core, /\['editorDokumen',\s*'Editor Dokumen'/);
  assert.ok(fs.existsSync(path.join(root, 'dist/js/document-editor.js')));
});

test('template semua mapel menyertakan kolom LM aktif, SAS, dan Nilai Akhir berbobot', () => {
  assert.match(template, /const tps = mp\.tps \|\| \[\], lms = mp\.lms \|\| \[\]/);
  assert.match(template, /lms\.map\(\(g, j\) => 'LM ' \+ \(j \+ 1\) \+ ' — ' \+ g\.nama\)/);
  assert.match(template, /\['STS', 'SAS', 'Nilai Akhir'\]/);
  assert.match(template, /const hasilNA = rumusNilaiAkhir\(lmCols, hurufKolom\(cSas\), rowNo, bobotLm, bobotSas\)/);
  assert.match(template, /cNA\.value = \{ formula: hasilNA, result: cacheNA \}/);
  assert.match(template, /wb\.calcProperties = \{ fullCalcOnLoad: true, forceFullCalc: true, calcMode: 'auto' \}/);
});

test('formula Nilai Akhir menggunakan IF eksplisit agar kondisi dan bobot tidak salah diprioritaskan Excel', () => {
  const start = template.indexOf('function rumusNilaiAkhir');
  const end = template.indexOf('async function templateGuruMapel', start);
  assert.ok(start >= 0 && end > start, 'helper formula ditemukan');
  const helperSource = template.slice(start, end) + '\n;globalThis.helpers = { rumusNilaiAkhir, nilaiAkhirTersimpan };';
  const context = vm.createContext({});
  vm.runInContext(helperSource, context);
  const formula = context.helpers.rumusNilaiAkhir(['H', 'I'], 'K', 8, 60, 40);
  assert.match(formula, /COUNT\(H8,I8\)>0/);
  assert.match(formula, /IF\(COUNT\(H8,I8\)>0,AVERAGE\(H8,I8\)\*60,0\)/);
  assert.match(formula, /IF\(ISNUMBER\(K8\),K8\*40,0\)/);
  assert.match(formula, /ROUND\(/);
  assert.doesNotMatch(formula, /COUNT\(H8,I8\)>0\*60/);
});

test('nilai hasil formula dicache sesuai perhitungan aplikasi, termasuk komponen kosong', () => {
  const start = template.indexOf('function rumusNilaiAkhir');
  const end = template.indexOf('async function templateGuruMapel', start);
  const context = vm.createContext({});
  vm.runInContext(template.slice(start, end) + '\n;globalThis.cacheNA = nilaiAkhirTersimpan;', context);
  const cacheNA = context.cacheNA;
  assert.equal(cacheNA([90, 60], 90, 60, 40), 81);
  assert.equal(cacheNA([75, 85], null, 60, 40), 80);
  assert.equal(cacheNA([], 90, 60, 40), 90);
  assert.equal(cacheNA([], null, 60, 40), '');
  assert.equal(cacheNA([90], null, 0, 100), '');
});

test('template guru mapel memakai formula Nilai Akhir yang sama dan nilai cache numerik', () => {
  assert.match(template, /const hasilNA = rumusNilaiAkhir\(lmKolom, LS, r, wlm, wsas\)/);
  assert.match(template, /const na = nilaiAkhirTersimpan\(lms\.map\(g => angka\(nilaiLm\[g\.id\]\)\), sas, wlm, wsas\)/);
  assert.match(template, /cn\.value = \{ formula: hasilNA, result: na \}/);
});

test('template semua mapel menerima LM dan bobot dari konfigurasi aplikasi', () => {
  assert.match(views, /var lms = \(S\.d\.lingkupMateri \|\| \[\]\)\.filter/);
  assert.match(views, /bobotLm: num\(P\('bobot_lm'\)\), bobotSas: num\(P\('bobot_sas'\)\)/);
  assert.match(views, /lms: x\.lms\.map\(g => \(\{ id: g\.id, nama: g\.nama \}\)\)/);
  assert.match(views, /lm: r\._lm \|\| \{\}/);
});

test('unggah template semua mapel memvalidasi ID LM dan menyimpan nilai_lm', () => {
  assert.match(views, /lmIds = \(x\.lms \|\| \[\]\)\.map\(g => String\(g\.id\)\)/);
  assert.match(views, /lmIds\.indexOf\(kk\.slice\(3\)\) < 0/);
  assert.match(views, /nilai\[k\]\._lm\[kk\.slice\(3\)\] = n/);
  assert.match(views, /nilai_lm: nilaiLm/);
});
