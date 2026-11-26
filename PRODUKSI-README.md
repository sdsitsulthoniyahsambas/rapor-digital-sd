# Rapor Digital SD — Paket Uji Produksi

Paket ini dibuat dari source ZIP yang diberikan pengguna, dengan penyesuaian identitas Produksi.

## Identitas
- Nama produk: Rapor Digital SD
- Author: Asyari
- App ID: `id.asyari.rapordigitalsd`
- Folder data Windows: `%APPDATA%\Rapor Digital SD`
- Folder output build: `release-production`
- Versi source dipertahankan sesuai ZIP sumber (tidak dinaikkan otomatis).

## Pemisahan Testing
Aplikasi Produksi menggunakan folder `userData` sendiri, terpisah dari `Rapor Digital Testing`. Database, konfigurasi, kunci Gemini, backup manual, backup otomatis, dan backup sebelum pembaruan akan berada di lingkungan Produksi.

## Database awal
Database baru tetap memuat profil sekolah bawaan dari `src/main/defaults/school-defaults.json`, termasuk nama sekolah, kepala sekolah, kop leger dan logo kop. Data murid, mata pelajaran, ekstrakurikuler, TP, lingkup materi, nilai, dan data operasional lain tidak diisi dari data Testing. Mata pelajaran dan ekstrakurikuler tidak lagi dibuat otomatis.

## Logo
- `dist/assets/app-logo.png`: logo aplikasi dan splash screen.
- `build/icon.png` dan `build/icon.ico`: ikon jendela, installer, shortcut, dan Windows.
- `dist/assets/school-logo.png` sengaja dipertahankan agar aset logo dokumen/cetak versi sumber tidak ikut berubah.
- Logo kop leger di `school-defaults.json` tidak diubah.

## Pembaruan aplikasi
Konfigurasi publish GitHub sengaja belum ditetapkan. Jangan mengaktifkan rilis/update Produksi sampai nama repositori GitHub Produksi disepakati. Dengan demikian, Produksi tidak akan memeriksa atau mengunduh pembaruan dari repositori Testing.

## Uji lokal
1. Jalankan `npm install`.
2. Jalankan `npm test`.
3. Jalankan `npm run preflight`.
4. Jalankan `npm run start:dev` untuk pengujian antarmuka.
5. Jangan membuat installer Windows sebelum pengujian ZIP ini disetujui.
