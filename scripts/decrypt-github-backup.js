'use strict';

const fs = require('node:fs');
const crypto = require('node:crypto');
const path = require('node:path');

function decryptEnvelope(envelope, privateKeyPem) {
  if (!envelope || envelope.format !== 'sulthoniyah-rapor-backup-v1' ||
      envelope.algorithm !== 'RSA-OAEP-SHA256+A256GCM') {
    throw new Error('Format file backup terenkripsi tidak dikenal.');
  }
  const aesKey = crypto.privateDecrypt({
    key: privateKeyPem,
    padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
    oaepHash: 'sha256'
  }, Buffer.from(envelope.wrappedKey, 'base64'));

  try {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      aesKey,
      Buffer.from(envelope.iv, 'base64')
    );
    decipher.setAAD(Buffer.from(envelope.aad, 'base64'));
    decipher.setAuthTag(Buffer.from(envelope.authTag, 'base64'));
    return Buffer.concat([
      decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
      decipher.final()
    ]);
  } finally {
    aesKey.fill(0);
  }
}

function main(args) {
  const [encryptedFile, privateKeyFile, outputFile] = args;
  if (!encryptedFile || !privateKeyFile) {
    console.error('Cara pakai: node scripts/decrypt-github-backup.js <file.json.enc> <private-key.pem> [hasil.json]');
    process.exitCode = 2;
    return;
  }
  const envelope = JSON.parse(fs.readFileSync(encryptedFile, 'utf8'));
  const privateKey = fs.readFileSync(privateKeyFile, 'utf8');
  const plain = decryptEnvelope(envelope, privateKey);
  const target = outputFile || path.join(path.dirname(encryptedFile), envelope.fileName || 'rapor-pulihan.json');
  JSON.parse(plain.toString('utf8')); // validasi JSON sebelum menyimpan
  fs.writeFileSync(target, plain, { flag: 'wx', mode: 0o600 });
  console.log(`Backup berhasil didekripsi ke: ${target}`);
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { decryptEnvelope };
