# Catatan Perbaikan Integrasi Gemini API

Perbaikan pada paket ini:
- Mendukung API key Gemini format lama `AIza...` dan Authorization Key baru `AQ....`.
- Mengirim kredensial melalui header `x-goog-api-key`, bukan query URL.
- API key tetap disimpan terenkripsi melalui Electron safeStorage.
- Model bawaan diperbarui dari `gemini-2.5-flash` menjadi `gemini-3.8-flash` untuk proyek/key baru.
- Pengujian otomatis memeriksa format key lama dan baru serta endpoint model bawaan.

Batas pengujian:
- Test otomatis menggunakan key tiruan dan tidak menghubungi server Google.
- API key tetap harus aktif, terkait proyek yang benar, memiliki akses/kuota, dan dapat mengakses Gemini API.
- Jangan membagikan API key melalui chat, screenshot, atau repositori.
