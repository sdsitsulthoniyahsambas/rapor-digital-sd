# Panduan publikasi update Rapor Digital SD v1.3.7

Paket ini adalah source release candidate, bukan installer. Update pada komputer v1.3.6 akan tersedia setelah GitHub Actions membangun dan menerbitkan release v1.3.7.

## A. Siapkan working tree Git yang terhubung ke `origin`
1. Buat backup folder source/working tree saat ini.
2. Salin isi source release candidate ini ke working tree repository `rapor-digital-sd` yang sudah memiliki folder `.git`. Jangan menghapus `.git`. Jangan menyalin `node_modules`, data pengguna, file `.env`, atau private key admin.
3. Jalankan `npm install`.
4. Jalankan `npm test` dan pastikan seluruh tes lulus.
5. Jalankan `npm run preflight` dan pastikan berhasil.
6. Periksa `git status` dan pastikan tidak ada database, token, private key, maupun data siswa dalam daftar perubahan.

## B. Commit dan tag release
Setelah source diuji pada komputer Windows dan perubahan disetujui, dari working tree Git jalankan:

```cmd
git add package.json package-lock.json dist src tests scripts electron-builder.yml .github RELEASE-NOTES-v1.3.7.md PRODUKSI-README.md PANDUAN-PUBLIKASI-UPDATE-v1.3.7.md .gitignore
git commit -m "Release Rapor Digital SD v1.3.7"
git push origin master
git tag v1.3.7
git push origin v1.3.7
```

Workflow `release-production.yml` dipicu oleh tag `v1.3.7`. Workflow akan menjalankan `npm install`, `npm test`, `npm run preflight`, kemudian `npm run release:win`. Jangan membuat tag sebelum pemeriksaan lokal dan review `git status` selesai.

## C. Verifikasi GitHub Release
Buka: https://github.com/sdsitsulthoniyahsambas/rapor-digital-sd/releases/tag/v1.3.7

Pastikan release memiliki tiga aset berikut:
- `latest.yml`
- `Rapor_Digital_SD_v1.3.7_setup.exe`
- `Rapor_Digital_SD_v1.3.7_setup.exe.blockmap`

Ketiganya diperlukan untuk mekanisme updater dan differential download. Jangan mengunggah hanya installer tanpa `latest.yml` dan `.blockmap`.

## D. Uji update dari v1.3.6
1. Gunakan satu komputer uji yang masih memasang Rapor Digital SD v1.3.6.
2. Pastikan database dapat dibuka dan backup lokal tersedia.
3. Buka **Profil & Pengaturan → Pembaruan aplikasi**.
4. Klik **Periksa Pembaruan**, lalu **Unduh Pembaruan**.
5. Setelah unduhan selesai, klik **Pasang & Mulai Ulang**.
6. Pastikan aplikasi terbuka kembali sebagai v1.3.7, data dan pengaturan tetap ada, serta fitur utama dan GitHub Backup tetap berjalan.

Pemasangan melalui updater membuat dan memverifikasi cadangan database lokal sebelum aplikasi ditutup untuk proses update. Jangan hapus cadangan pra-pembaruan sebelum uji selesai.
