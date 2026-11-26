# Catatan Perbaikan Integrasi Gemini API

Perbaikan:
- Validasi API key mendukung format lama `AIza...` dan format Authorization Key baru `AQ....`.
- Permintaan REST Gemini mengirim kredensial melalui header `x-goog-api-key`, bukan menaruh key pada URL.
- API key tetap disimpan terenkripsi melalui Electron safeStorage.
- Pengujian mencakup format AIza lama dan AQ baru.

Pengujian otomatis:
- `node --test tests/*.test.js`
- Hasil pada saat paket dibuat: 36 lulus, 0 gagal.

Catatan:
- Pengujian otomatis menggunakan key tiruan dan tidak menghubungi Google.
- Uji koneksi nyata tetap harus dilakukan pengguna dengan API key miliknya sendiri.
- Jangan membagikan API key melalui chat, screenshot, atau repositori.
