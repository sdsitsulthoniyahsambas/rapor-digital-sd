# Rapor Digital SD v1.3.7 — Release Candidate

## Identitas dan kompatibilitas
- Nama produk: Rapor Digital SD
- Versi: 1.3.7
- App ID: `id.asyari.rapordigitalsd` (dipertahankan agar instalasi dan folder data pengguna tetap sama)
- Folder data Windows: `%APPDATA%\Rapor Digital SD` (dipertahankan)
- Target installer: Windows NSIS x64
- Repository rilis updater: `sdsitsulthoniyahsambas/rapor-digital-sd`

## Perubahan v1.3.7
- Identitas sekolah ditampilkan di splash screen.
- Footer sidebar menampilkan identitas SDSIT dan versi aplikasi.
- Baris identitas kedua sidebar disembunyikan.
- Kotak sampul hanya membingkai nilai nama murid dan NISN/NIS, sedangkan label tetap di luar kotak.
- Default font lembar Identitas Sekolah menjadi 13 pt dan Identitas Murid menjadi 12 pt.
- Seluruh perbaikan Excel, cetak, backup GitHub terenkripsi, antrean offline, dan pemulihan yang sudah diuji tetap dipertahankan.

## Mekanisme update
Updater yang sudah ada (`electron-updater`) tetap digunakan. Workflow `.github/workflows/release-production.yml` membuat rilis Windows saat tag `v*` didorong ke GitHub. Untuk v1.3.7, GitHub Release harus berisi `latest.yml`, installer `Rapor_Digital_SD_v1.3.7_setup.exe`, dan file `.blockmap`.

Aplikasi v1.3.6 yang terpasang akan memeriksa rilis tersebut melalui **Profil & Pengaturan → Pembaruan aplikasi**. Sebelum pemasangan, aplikasi membuat dan memverifikasi cadangan database lokal.

## Pemeriksaan source
- `npm test`: 64/64 lulus pada lingkungan build saat paket ini disiapkan.
- `npm run preflight`: berhasil.
- Build installer Windows dan uji update dari instalasi v1.3.6 tetap harus dijalankan pada Windows/GitHub Actions sebelum rilis dinyatakan final.
