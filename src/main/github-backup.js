'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { namaFileCadangan } = require('./backup-name');

const DEFAULT_OWNER = 'sdsitsulthoniyahsambas';
const DEFAULT_REPO = 'rapor-digital-backup';
const DEFAULT_BRANCH = 'main';
const API_BASE = 'https://api.github.com';
const API_VERSION = '2022-11-28';
const ENVELOPE_FORMAT = 'sulthoniyah-rapor-backup-v1';
const AUTO_UPLOAD_DEBOUNCE_MS = 15000;
const RETRY_INTERVAL_MS = 5 * 60 * 1000;

function createGitHubBackup({
  app,
  safeStorage,
  getStore,
  fetchImpl = globalThis.fetch,
  publicKeyFile = path.join(__dirname, 'keys', 'github-backup-public.pem'),
  owner = DEFAULT_OWNER,
  repo = DEFAULT_REPO,
  branch = DEFAULT_BRANCH,
  unitFolder = 'Rapor_SD',
  autoUploadDebounceMs = AUTO_UPLOAD_DEBOUNCE_MS,
  retryIntervalMs = RETRY_INTERVAL_MS,
  onStatusChange = () => {}
}) {
  const userData = () => app.getPath('userData');
  const tokenFile = () => path.join(userData(), 'github-backup-token.enc');
  const stateFile = () => path.join(userData(), 'github-backup-state.json');
  const queueDir = () => path.join(userData(), 'github-backup-queue');
  const repositoryFullName = `${owner}/${repo}`;
  let autoUploadTimer = null;
  let retryTimer = null;
  let flushPromise = null;
  let disposed = false;

  function emitStatus() {
    try { onStatusChange(status()); } catch (_) { /* UI tidak boleh mengganggu backup */ }
  }

  function ensureEncryption() {
    if (!safeStorage || !safeStorage.isEncryptionAvailable()) {
      throw new Error('Penyimpanan token terenkripsi Windows tidak tersedia.');
    }
  }

  function setToken(token) {
    const value = String(token || '').trim();
    if (!/^github_pat_[A-Za-z0-9_]+$/.test(value)) {
      throw new Error('Format token tidak sesuai. Gunakan Fine-grained Personal Access Token GitHub.');
    }
    ensureEncryption();
    fs.mkdirSync(userData(), { recursive: true });
    fs.writeFileSync(tokenFile(), safeStorage.encryptString(value), { mode: 0o600 });
    emitStatus();
    return { ok: true };
  }

  function getToken() {
    ensureEncryption();
    if (!fs.existsSync(tokenFile())) return '';
    return safeStorage.decryptString(fs.readFileSync(tokenFile()));
  }

  function readState() {
    try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); }
    catch (_) { return {}; }
  }

  function writeState(state) {
    fs.mkdirSync(userData(), { recursive: true });
    const temp = stateFile() + '.tmp';
    fs.writeFileSync(temp, JSON.stringify(state, null, 2), { mode: 0o600 });
    fs.renameSync(temp, stateFile());
  }

  function countPending() {
    try { return fs.readdirSync(queueDir()).filter((name) => name.endsWith('.json')).length; }
    catch (_) { return 0; }
  }

  function status() {
    const state = readState();
    return {
      ok: true,
      configured: fs.existsSync(tokenFile()),
      repository: repositoryFullName,
      branch,
      unitFolder,
      lastUpload: state.lastUpload || null,
      lastAutoBackup: state.lastAutoBackup || null,
      lastQueueError: state.lastQueueError || null,
      pendingCount: countPending(),
      autoBackupEnabled: fs.existsSync(tokenFile())
    };
  }

  function headers(token) {
    return {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': API_VERSION,
      'User-Agent': 'Rapor-Digital-SD-Backup'
    };
  }

  async function parseResponse(response) {
    let body = null;
    try { body = await response.json(); } catch (_) { /* respons kosong/non-JSON */ }
    if (!response.ok) {
      const message = body && body.message ? body.message : `GitHub API gagal (HTTP ${response.status}).`;
      const error = new Error(message);
      error.status = response.status;
      throw error;
    }
    return body || {};
  }

  async function request(url, options) {
    if (typeof fetchImpl !== 'function') throw new Error('Fitur koneksi HTTPS tidak tersedia pada runtime aplikasi.');
    let response;
    try {
      response = await fetchImpl(url, { ...options, signal: AbortSignal.timeout(30000) });
    } catch (error) {
      if (error && error.name === 'TimeoutError') throw new Error('Koneksi GitHub melewati batas waktu 30 detik.');
      throw new Error('Tidak dapat terhubung ke GitHub. Backup disimpan dalam antrean dan akan dicoba kembali saat internet tersedia.');
    }
    return parseResponse(response);
  }

  async function testConnection() {
    const token = getToken();
    if (!token) return { ok: false, error: 'Token GitHub belum diatur pada komputer ini.' };
    const url = `${API_BASE}/repos/${owner}/${repo}`;
    try {
      const data = await request(url, { method: 'GET', headers: headers(token) });
      if (data.private !== true) throw new Error('Repository backup tidak berstatus Private.');
      if (data.permissions && data.permissions.push === false) {
        throw new Error('Token tidak memiliki izin untuk mengunggah file ke repository.');
      }
      return {
        ok: true,
        repository: data.full_name || repositoryFullName,
        private: data.private === true,
        canPush: data.permissions ? data.permissions.push !== false : null
      };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }

  function readCurrentDatabase() {
    const store = getStore();
    if (!store || !store.file) throw new Error('Database lokal belum siap.');
    const raw = fs.readFileSync(store.file, 'utf8');
    let data;
    try { data = JSON.parse(raw); }
    catch (_) { throw new Error('Database lokal tidak dapat dibaca sebagai JSON. Backup online dibatalkan.'); }
    if (!data || !data.tabel || !Array.isArray(data.tabel.PENGATURAN) || !Array.isArray(data.tabel.MURID)) {
      throw new Error('Struktur database tidak valid. Backup online dibatalkan.');
    }
    const pengaturan = Object.fromEntries(data.tabel.PENGATURAN.map((row) => [row.kunci, row.nilai]));
    if (!String(pengaturan.kelas || '').trim() || !String(pengaturan.tahun_pelajaran || '').trim()) {
      throw new Error('Kelas atau tahun pelajaran belum diatur. Lengkapi Pengaturan sebelum backup online.');
    }
    const fileName = namaFileCadangan(pengaturan);
    if (/db_kelas_|tahun-ajaran/.test(fileName) || path.basename(fileName) !== fileName || !fileName.endsWith('.json')) {
      throw new Error('Nama file backup belum dapat ditentukan dengan aman dari Pengaturan kelas dan tahun ajaran.');
    }
    return { raw, data, pengaturan, fileName };
  }

  function encryptBackup(plainText, relativePath) {
    if (!fs.existsSync(publicKeyFile)) {
      throw new Error('Kunci enkripsi publik belum tersedia. Hubungi administrator untuk menyiapkan kunci backup.');
    }
    const publicKey = fs.readFileSync(publicKeyFile, 'utf8');
    const aesKey = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);
    const aad = Buffer.from(`${repositoryFullName}/${relativePath}`, 'utf8');
    const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
    cipher.setAAD(aad);
    const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    const wrappedKey = crypto.publicEncrypt({
      key: publicKey,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256'
    }, aesKey);
    aesKey.fill(0);

    const envelope = {
      format: ENVELOPE_FORMAT,
      algorithm: 'RSA-OAEP-SHA256+A256GCM',
      fileName: path.basename(relativePath, '.enc'),
      createdAt: new Date().toISOString(),
      aad: aad.toString('base64'),
      wrappedKey: wrappedKey.toString('base64'),
      iv: iv.toString('base64'),
      authTag: authTag.toString('base64'),
      ciphertext: encrypted.toString('base64')
    };
    return Buffer.from(JSON.stringify(envelope), 'utf8');
  }

  function queueFileFor(relativePath) {
    const id = crypto.createHash('sha256').update(relativePath).digest('hex');
    return path.join(queueDir(), `${id}.json`);
  }

  function enqueueSnapshot(snapshot, reason = 'manual') {
    const relativePath = `${unitFolder}/${snapshot.fileName}.enc`;
    const encrypted = encryptBackup(snapshot.raw, relativePath);
    fs.mkdirSync(queueDir(), { recursive: true });
    const queueId = crypto.randomUUID();
    const queuedAt = new Date().toISOString();
    const entry = {
      queueId,
      relativePath,
      fileName: snapshot.fileName,
      queuedAt,
      reason,
      encryptedBase64: encrypted.toString('base64')
    };
    const target = queueFileFor(relativePath);
    const temp = `${target}.${queueId}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(entry), { mode: 0o600, flag: 'wx' });
    fs.renameSync(temp, target);
    const state = readState();
    state.lastAutoBackup = {
      fileName: snapshot.fileName,
      path: relativePath,
      queuedAt,
      status: 'queued',
      reason
    };
    delete state.lastQueueError;
    writeState(state);
    emitStatus();
    return { queueId, relativePath, fileName: snapshot.fileName, queuedAt };
  }

  function readQueueEntries() {
    let names = [];
    try { names = fs.readdirSync(queueDir()).filter((name) => name.endsWith('.json')); }
    catch (_) { return []; }
    const entries = [];
    for (const name of names) {
      const file = path.join(queueDir(), name);
      try {
        const entry = JSON.parse(fs.readFileSync(file, 'utf8'));
        const expectedPath = `${unitFolder}/${entry.fileName}.enc`;
        if (!entry.queueId || entry.relativePath !== expectedPath || path.basename(entry.fileName) !== entry.fileName || !entry.fileName.endsWith('.json') || typeof entry.encryptedBase64 !== 'string') {
          throw new Error('Metadata antrean backup tidak valid.');
        }
        const expectedName = `${crypto.createHash('sha256').update(expectedPath).digest('hex')}.json`;
        if (name !== expectedName) throw new Error('Lokasi antrean backup tidak sesuai.');
        entries.push({ ...entry, queueFile: file });
      } catch (error) {
        const state = readState();
        state.lastQueueError = `Antrean ${name} tidak dapat dibaca: ${error.message}`;
        writeState(state);
      }
    }
    return entries.sort((a, b) => String(a.queuedAt).localeCompare(String(b.queuedAt)));
  }

  async function uploadQueueEntry(entry, token) {
    const encryptedContent = Buffer.from(entry.encryptedBase64, 'base64');
    if (!encryptedContent.length) throw new Error('Isi backup antrean kosong.');
    const apiPath = entry.relativePath.split('/').map(encodeURIComponent).join('/');
    const contentsUrl = `${API_BASE}/repos/${owner}/${repo}/contents/${apiPath}`;
    const authHeaders = headers(token);
    let existingSha = null;

    try {
      const existing = await request(`${contentsUrl}?ref=${encodeURIComponent(branch)}`, {
        method: 'GET', headers: authHeaders
      });
      existingSha = existing.sha || null;
      if (!existingSha) throw new Error('GitHub menemukan file lama tetapi tidak memberikan SHA untuk pembaruan.');
    } catch (error) {
      if (error.status !== 404) throw error;
    }

    const body = {
      message: `${existingSha ? 'Perbarui' : 'Buat'} backup terenkripsi Rapor Digital SD: ${entry.fileName}`,
      content: encryptedContent.toString('base64'),
      branch
    };
    if (existingSha) body.sha = existingSha;

    const result = await request(contentsUrl, {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const returnedPath = result.content && result.content.path;
    if (returnedPath && returnedPath !== entry.relativePath) {
      throw new Error('GitHub mengembalikan lokasi file yang tidak sesuai. Status backup tidak diperbarui.');
    }

    return {
      fileName: entry.fileName,
      path: entry.relativePath,
      waktu: new Date().toISOString(),
      commit: result.commit && result.commit.sha ? result.commit.sha : '',
      action: existingSha ? 'updated' : 'created',
      bytesEncrypted: encryptedContent.length,
      queueId: entry.queueId
    };
  }

  async function flushQueue() {
    if (flushPromise) return flushPromise;
    flushPromise = (async () => {
      const token = getToken();
      if (!token) return { ok: false, error: 'Token GitHub belum diatur pada komputer ini.', pendingCount: countPending() };
      let uploaded = 0;
      let lastUploaded = null;
      let errorMessage = '';
      const maxItemsPerRun = 10;
      let handled = 0;

      while (handled < maxItemsPerRun) {
        const entries = readQueueEntries();
        if (!entries.length) break;
        const entry = entries[0];
        handled += 1;
        try {
          const result = await uploadQueueEntry(entry, token);
          // Jika snapshot baru masuk saat upload berlangsung, jangan hapus snapshot yang lebih baru.
          let latest = null;
          try { latest = JSON.parse(fs.readFileSync(entry.queueFile, 'utf8')); } catch (_) {}
          if (latest && latest.queueId === entry.queueId) fs.unlinkSync(entry.queueFile);
          const state = readState();
          state.lastUpload = {
            fileName: result.fileName,
            path: result.path,
            waktu: result.waktu,
            commit: result.commit,
            action: result.action,
            bytesEncrypted: result.bytesEncrypted
          };
          if (latest && latest.queueId !== entry.queueId) {
            state.lastAutoBackup = { fileName: latest.fileName, path: latest.relativePath, queuedAt: latest.queuedAt, status: 'queued', reason: latest.reason };
          } else {
            state.lastAutoBackup = { fileName: result.fileName, path: result.path, uploadedAt: result.waktu, status: 'uploaded' };
          }
          delete state.lastQueueError;
          writeState(state);
          uploaded += 1;
          lastUploaded = result;
          emitStatus();
          if (latest && latest.queueId !== entry.queueId) {
            // Ulangi loop untuk mengirim snapshot yang lebih baru.
            continue;
          }
        } catch (error) {
          errorMessage = error.message;
          const state = readState();
          state.lastQueueError = { message: errorMessage, at: new Date().toISOString(), fileName: entry.fileName };
          state.lastAutoBackup = { fileName: entry.fileName, path: entry.relativePath, queuedAt: entry.queuedAt, status: 'queued' };
          writeState(state);
          emitStatus();
          break;
        }
      }

      const pendingCount = countPending();
      return {
        ok: pendingCount === 0 && !errorMessage,
        uploaded,
        lastUploaded,
        pendingCount,
        error: errorMessage || (pendingCount ? 'Masih ada backup dalam antrean.' : '')
      };
    })();
    try { return await flushPromise; }
    finally { flushPromise = null; }
  }

  function scheduleFlush(delay = autoUploadDebounceMs) {
    if (disposed) return;
    if (autoUploadTimer) clearTimeout(autoUploadTimer);
    autoUploadTimer = setTimeout(() => {
      autoUploadTimer = null;
      flushQueue().catch(() => {});
    }, delay);
    if (autoUploadTimer.unref) autoUploadTimer.unref();
  }

  function onDatabaseSaved() {
    if (!fs.existsSync(tokenFile())) return { ok: false, skipped: true, reason: 'Token belum diatur.' };
    try {
      const snapshot = readCurrentDatabase();
      const queued = enqueueSnapshot(snapshot, 'automatic');
      scheduleFlush();
      return { ok: true, queued: true, ...queued };
    } catch (error) {
      const state = readState();
      state.lastQueueError = { message: error.message, at: new Date().toISOString() };
      writeState(state);
      emitStatus();
      return { ok: false, error: error.message };
    }
  }

  function onTokenConfigured() {
    const queued = onDatabaseSaved();
    if (queued.ok) scheduleFlush(1000);
    return queued;
  }

  async function uploadCurrentDatabase() {
    if (!getToken()) return { ok: false, error: 'Token GitHub belum diatur pada komputer ini.' };
    let queued;
    try { queued = enqueueSnapshot(readCurrentDatabase(), 'manual'); }
    catch (error) { return { ok: false, error: error.message }; }
    const flushed = await flushQueue();
    if (flushed.lastUploaded && flushed.lastUploaded.queueId === queued.queueId) {
      const { queueId, ...lastUpload } = flushed.lastUploaded;
      return { ok: true, ...lastUpload, url: `https://github.com/${owner}/${repo}/blob/${branch}/${lastUpload.path}` };
    }
    return {
      ok: false,
      queued: true,
      error: flushed.error || 'Backup tersimpan dalam antrean dan akan dikirim ulang otomatis.',
      pendingCount: flushed.pendingCount
    };
  }

  function startBackground() {
    if (disposed) return;
    if (fs.existsSync(tokenFile()) && countPending()) scheduleFlush(1000);
    if (!retryTimer) {
      retryTimer = setInterval(() => {
        if (fs.existsSync(tokenFile()) && countPending()) flushQueue().catch(() => {});
      }, retryIntervalMs);
      if (retryTimer.unref) retryTimer.unref();
    }
  }

  function dispose() {
    disposed = true;
    if (autoUploadTimer) clearTimeout(autoUploadTimer);
    if (retryTimer) clearInterval(retryTimer);
    autoUploadTimer = null;
    retryTimer = null;
  }

  return {
    setToken,
    status,
    testConnection,
    uploadCurrentDatabase,
    onDatabaseSaved,
    onTokenConfigured,
    flushQueue,
    startBackground,
    dispose
  };
}

module.exports = {
  createGitHubBackup,
  DEFAULT_OWNER,
  DEFAULT_REPO,
  DEFAULT_BRANCH,
  ENVELOPE_FORMAT,
  AUTO_UPLOAD_DEBOUNCE_MS,
  RETRY_INTERVAL_MS
};
