# Catatan Implementasi Pembaruan — Rapor Digital

Basis pengembangan: 1.3.6 (versi stabil tidak diubah).

## Perubahan
- Menambahkan `electron-updater` 6.8.11 sebagai dependensi aplikasi.
- Menambahkan konfigurasi GitHub Publisher untuk `sdsitsulthoniyahsambas/rapor-digital-desktop`.
- Menambahkan alur pembaruan dengan persetujuan pengguna: periksa, unduh setelah persetujuan, lalu pasang setelah persetujuan kedua.
- Sebelum pemasangan, aplikasi menyalin `rapor.json` ke `%APPDATA%/Rapor Digital SD/cadangan-pembaruan`, memvalidasi struktur JSON, dan membandingkan SHA-256. Jika pencadangan/verifikasi gagal, pemasangan dibatalkan.
- Memperkeras pembukaan database: file rusak tanpa cadangan valid akan menghentikan startup dan tidak membuat database kosong; file rusak disalin dengan akhiran `.rusak-<timestamp>`.
- Menambahkan pengujian untuk skenario database rusak dan pemulihan dari cadangan valid.
- Menghapus berkas cadangan kode lama yang tidak diperlukan dari `dist/js`.

## Batasan pengujian
- Pengujian unit dan pemeriksaan sintaks berhasil.
- Build installer Windows dan uji end-to-end `electron-updater` belum dijalankan pada lingkungan Windows.
- Pemeriksaan pembaruan hanya bekerja pada aplikasi terpasang (bukan `npm start`/mode pengembangan).
- GitHub Release bertag dengan aset installer, `latest.yml`, dan `.blockmap` harus diterbitkan sebelum klien dapat menemukan pembaruan.
- Workflow GitHub Actions perlu menggunakan `GH_TOKEN`/`GITHUB_TOKEN` dengan izin `contents: write` untuk menerbitkan release. Jangan menyimpan token di source code.

## Data pengguna
- Database tetap berada di `%APPDATA%/Rapor Digital SD/data/rapor.json`.
- Folder data pengguna tidak dihapus oleh konfigurasi NSIS (`deleteAppDataOnUninstall: false`).
- Jangan mengunggah database rapor, file cadangan, token, atau kredensial ke repositori publik.
