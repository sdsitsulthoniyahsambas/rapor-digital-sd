'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { createGitHubBackup, ENVELOPE_FORMAT } = require('../src/main/github-backup');
const { decryptEnvelope } = require('../scripts/decrypt-github-backup');

function fixture(t, fetchImpl, serviceOptions = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rapor-github-backup-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const keys = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });
  const publicKeyFile = path.join(dir, 'public.pem');
  fs.writeFileSync(publicKeyFile, keys.publicKey);
  const userData = path.join(dir, 'user-data');
  const dataDir = path.join(dir, 'data');
  fs.mkdirSync(dataDir);
  const db = {
    aplikasi: 'rapor-digital-sd',
    versi: 1,
    tabel: {
      PENGATURAN: [
        { kunci: 'kelas', nilai: '2' },
        { kunci: 'rombel', nilai: 'A' },
        { kunci: 'semester', nilai: '1' },
        { kunci: 'tahun_pelajaran', nilai: '2026/2027' }
      ],
      MURID: [{ id: '1', nama: 'SISWA DUMMY' }],
      NILAI: []
    }
  };
  const dbFile = path.join(dataDir, 'rapor.json');
  fs.writeFileSync(dbFile, JSON.stringify(db));
  const safeStorage = {
    isEncryptionAvailable: () => true,
    encryptString: (value) => Buffer.from(Buffer.from(value, 'utf8').toString('base64'), 'utf8'),
    decryptString: (buffer) => Buffer.from(buffer.toString('utf8'), 'base64').toString('utf8')
  };
  const app = { getPath: (name) => name === 'userData' ? userData : dir };
  const store = { file: dbFile };
  const service = createGitHubBackup({
    app, safeStorage, getStore: () => store, fetchImpl, publicKeyFile, ...serviceOptions
  });
  t.after(() => service.dispose());
  return { dir, userData, keys, dbFile, db, service };
}

function response(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

const token = 'github_pat_TESTTOKEN1234567890';

test('token fine-grained disimpan terenkripsi dan tidak ditampilkan pada status', (t) => {
  const f = fixture(t, async () => response(200, { full_name: 'sdsitsulthoniyahsambas/rapor-digital-backup', private: true }));
  assert.throws(() => f.service.setToken('ghp_classic-token'), /Fine-grained/);
  assert.deepEqual(f.service.setToken(token), { ok: true });
  const stored = fs.readFileSync(path.join(f.userData, 'github-backup-token.enc'), 'utf8');
  assert.notEqual(stored, token);
  assert.doesNotMatch(stored, new RegExp(token));
  const status = f.service.status();
  assert.equal(status.configured, true);
  assert.equal(JSON.stringify(status).includes(token), false);
});

test('uji koneksi menerima repository private yang dapat diakses token', async (t) => {
  const f = fixture(t, async (url, options) => {
    assert.match(url, /api\.github\.com\/repos\/sdsitsulthoniyahsambas\/rapor-digital-backup$/);
    assert.equal(options.headers.Authorization, `Bearer ${token}`);
    return response(200, { full_name: 'sdsitsulthoniyahsambas/rapor-digital-backup', private: true, permissions: { push: true } });
  });
  f.service.setToken(token);
  const result = await f.service.testConnection();
  assert.equal(result.ok, true);
  assert.equal(result.private, true);
  assert.equal(result.canPush, true);
});

test('backup database dienkripsi lalu dibuat pada folder Rapor_SD dengan nama file native', async (t) => {
  const calls = [];
  const f = fixture(t, async (url, options) => {
    calls.push({ url, options });
    if (options.method === 'GET') return response(404, { message: 'Not Found' });
    const body = JSON.parse(options.body);
    const envelopeBuffer = Buffer.from(body.content, 'base64');
    const envelope = JSON.parse(envelopeBuffer.toString('utf8'));
    assert.equal(envelope.format, ENVELOPE_FORMAT);
    assert.equal(envelope.fileName, 'db_2.A_Ganjil_2026-2027.json');
    assert.equal(envelopeBuffer.includes(Buffer.from('SISWA DUMMY')), false);
    const decrypted = decryptEnvelope(envelope, f.keys.privateKey);
    assert.deepEqual(JSON.parse(decrypted.toString('utf8')), f.db);
    return response(201, {
      content: { path: 'Rapor_SD/db_2.A_Ganjil_2026-2027.json.enc', html_url: 'https://github.com/file' },
      commit: { sha: 'commit-created' }
    });
  });
  f.service.setToken(token);
  const result = await f.service.uploadCurrentDatabase();
  assert.equal(result.ok, true);
  assert.equal(result.action, 'created');
  assert.equal(result.path, 'Rapor_SD/db_2.A_Ganjil_2026-2027.json.enc');
  assert.equal(calls.length, 2);
  assert.equal(f.service.status().lastUpload.commit, 'commit-created');
});

test('backup dengan nama yang sama memperbarui file menggunakan blob SHA lama', async (t) => {
  let putBody = null;
  const f = fixture(t, async (url, options) => {
    if (options.method === 'GET') return response(200, { sha: 'old-blob-sha' });
    putBody = JSON.parse(options.body);
    return response(200, {
      content: { path: 'Rapor_SD/db_2.A_Ganjil_2026-2027.json.enc' },
      commit: { sha: 'commit-updated' }
    });
  });
  f.service.setToken(token);
  const result = await f.service.uploadCurrentDatabase();
  assert.equal(result.ok, true);
  assert.equal(result.action, 'updated');
  assert.equal(putBody.sha, 'old-blob-sha');
  assert.equal(f.service.status().lastUpload.commit, 'commit-updated');
});

test('backup ditolak jika token belum diatur atau database tidak valid', async (t) => {
  const f = fixture(t, async () => { throw new Error('fetch should not run'); });
  assert.deepEqual(await f.service.uploadCurrentDatabase(), {
    ok: false, error: 'Token GitHub belum diatur pada komputer ini.'
  });
  f.service.setToken(token);
  fs.writeFileSync(f.dbFile, '{invalid');
  const result = await f.service.uploadCurrentDatabase();
  assert.equal(result.ok, false);
  assert.match(result.error, /tidak dapat dibaca sebagai JSON/);
});

test('kegagalan GitHub tidak mencatat backup berhasil', async (t) => {
  const f = fixture(t, async (url, options) => {
    if (options.method === 'GET') return response(404, { message: 'Not Found' });
    return response(403, { message: 'Resource not accessible by personal access token' });
  });
  f.service.setToken(token);
  const result = await f.service.uploadCurrentDatabase();
  assert.equal(result.ok, false);
  assert.match(result.error, /Resource not accessible/);
  assert.equal(f.service.status().lastUpload, null);
});

test('integrasi GitHub hanya diekspos melalui IPC terbatas dan panel backup tersedia', () => {
  const main = fs.readFileSync(path.join(__dirname, '../src/main/main.js'), 'utf8');
  const preload = fs.readFileSync(path.join(__dirname, '../src/main/preload.js'), 'utf8');
  const views = fs.readFileSync(path.join(__dirname, '../dist/js/views.js'), 'utf8');
  assert.match(main, /ipcMain\.handle\('github-backup-set-token'/);
  assert.match(main, /ipcMain\.handle\('github-backup-upload'/);
  assert.match(preload, /githubBackupSetToken:.*github-backup-set-token/);
  assert.match(preload, /githubBackupUpload:.*github-backup-upload/);
  assert.match(views, /Backup Online GitHub/);
  assert.match(views, /githubBackupToken/);
  assert.match(views, /githubBackupUpload\(\)/);
});

test('penyimpanan database otomatis membuat antrean backup terenkripsi dan mengunggah setelah jeda', async (t) => {
  const calls = [];
  const f = fixture(t, async (url, options) => {
    calls.push({ url, method: options.method });
    if (options.method === 'GET') return response(404, { message: 'Not Found' });
    return response(201, {
      content: { path: 'Rapor_SD/db_2.A_Ganjil_2026-2027.json.enc' },
      commit: { sha: 'commit-auto-upload' }
    });
  }, { autoUploadDebounceMs: 25 });

  f.service.setToken(token);
  const queued = f.service.onDatabaseSaved();
  assert.equal(queued.ok, true);
  assert.equal(queued.queued, true);
  assert.equal(f.service.status().pendingCount, 1);
  assert.equal(f.service.status().lastAutoBackup.status, 'queued');

  await new Promise((resolve) => setTimeout(resolve, 100));

  assert.equal(f.service.status().pendingCount, 0);
  assert.equal(f.service.status().lastUpload.commit, 'commit-auto-upload');
  assert.equal(f.service.status().lastAutoBackup.status, 'uploaded');
  assert.equal(calls.filter((call) => call.method === 'PUT').length, 1);
});

test('antrean backup tetap tersimpan saat offline dan berhasil dikirim saat koneksi pulih', async (t) => {
  let online = false;
  const f = fixture(t, async (url, options) => {
    if (!online) throw new Error('offline');
    if (options.method === 'GET') return response(404, { message: 'Not Found' });
    return response(201, {
      content: { path: 'Rapor_SD/db_2.A_Ganjil_2026-2027.json.enc' },
      commit: { sha: 'commit-after-retry' }
    });
  }, { autoUploadDebounceMs: 60000 });

  f.service.setToken(token);
  f.service.onDatabaseSaved();
  const gagalUpload = await f.service.flushQueue();
  assert.equal(gagalUpload.ok, false);
  assert.equal(f.service.status().pendingCount, 1);
  assert.equal(f.service.status().lastUpload, null);
  assert.match(f.service.status().lastQueueError.message, /Tidak dapat terhubung ke GitHub/);

  online = true;
  const berhasilRetry = await f.service.flushQueue();
  assert.equal(berhasilRetry.ok, true);
  assert.equal(f.service.status().pendingCount, 0);
  assert.equal(f.service.status().lastUpload.commit, 'commit-after-retry');
});

test('beberapa perubahan saat offline digabung menjadi satu snapshot terbaru untuk nama file yang sama', async (t) => {
  let plaintext = null;
  const f = fixture(t, async (url, options) => {
    if (options.method === 'GET') return response(404, { message: 'Not Found' });
    const body = JSON.parse(options.body);
    const envelope = JSON.parse(Buffer.from(body.content, 'base64').toString('utf8'));
    plaintext = JSON.parse(decryptEnvelope(envelope, f.keys.privateKey).toString('utf8'));
    return response(201, {
      content: { path: 'Rapor_SD/db_2.A_Ganjil_2026-2027.json.enc' },
      commit: { sha: 'commit-latest-snapshot' }
    });
  }, { autoUploadDebounceMs: 60000 });

  f.service.setToken(token);
  f.service.onDatabaseSaved();
  const newer = JSON.parse(fs.readFileSync(f.dbFile, 'utf8'));
  newer.tabel.MURID.push({ id: '2', nama: 'SISWA DUMMY TERBARU' });
  fs.writeFileSync(f.dbFile, JSON.stringify(newer));
  f.service.onDatabaseSaved();

  assert.equal(f.service.status().pendingCount, 1);
  await f.service.flushQueue();
  assert.equal(plaintext.tabel.MURID.length, 2);
  assert.equal(plaintext.tabel.MURID[1].nama, 'SISWA DUMMY TERBARU');
  assert.equal(f.service.status().pendingCount, 0);
});

test('panel token menutup form setelah tersimpan dan menyediakan alur Ganti token', () => {
  const views = fs.readFileSync(path.join(__dirname, '../dist/js/views.js'), 'utf8');
  assert.match(views, /Token sudah tersimpan\./);
  assert.match(views, /id=\\?"btnSimpanGitHubToken\\?" disabled/);
  assert.match(views, /id=\\?"btnGantiGitHubToken\\?"/);
  assert.match(views, /editTokenGitHub = true/);
  assert.match(views, /editTokenGitHub = false/);
  assert.match(views, /githubBackupAutoStatus/);
});

test('antrean yang tertinggal akan dicoba kembali setelah aplikasi mulai berjalan', async (t) => {
  let online = false;
  const f = fixture(t, async (url, options) => {
    if (!online) throw new Error('offline');
    if (options.method === 'GET') return response(404, { message: 'Not Found' });
    return response(201, {
      content: { path: 'Rapor_SD/db_2.A_Ganjil_2026-2027.json.enc' },
      commit: { sha: 'commit-startup-retry' }
    });
  }, { autoUploadDebounceMs: 60000, retryIntervalMs: 20 });

  f.service.setToken(token);
  f.service.onDatabaseSaved();
  await f.service.flushQueue();
  assert.equal(f.service.status().pendingCount, 1);

  online = true;
  f.service.startBackground();
  await new Promise((resolve) => setTimeout(resolve, 100));

  assert.equal(f.service.status().pendingCount, 0);
  assert.equal(f.service.status().lastUpload.commit, 'commit-startup-retry');
});

test('token baru dapat menggantikan token lama tanpa menampilkan nilai token pada status', (t) => {
  const f = fixture(t, async () => response(200, { full_name: 'sdsitsulthoniyahsambas/rapor-digital-backup', private: true }));
  const tokenLama = 'github_pat_OLDTOKEN1234567890';
  const tokenBaru = 'github_pat_NEWTOKEN1234567890';
  f.service.setToken(tokenLama);
  f.service.setToken(tokenBaru);
  const stored = fs.readFileSync(path.join(f.userData, 'github-backup-token.enc'), 'utf8');
  assert.notEqual(stored, tokenLama);
  assert.notEqual(stored, tokenBaru);
  assert.equal(f.service.status().configured, true);
  assert.equal(JSON.stringify(f.service.status()).includes(tokenBaru), false);
});
git add tests/github-backup.test.js
