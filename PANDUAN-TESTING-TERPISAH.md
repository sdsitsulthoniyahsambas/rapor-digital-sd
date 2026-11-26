# Rapor Digital Testing — Lingkungan Terpisah

Paket ini khusus untuk pengujian installer. Identitas dan lokasi datanya sengaja dipisahkan dari aplikasi stabil.

- Nama aplikasi: Rapor Digital Testing
- App ID: `id.hysedu.rapordigital.testing`
- Folder data Windows: `%APPDATA%\Rapor Digital Testing`
- Folder hasil build: `release-testing`
- Installer: `Rapor Digital Testing-1.3.6-Testing-Setup.exe`

## Build aman

```powershell
npm install
npm test
npm run preflight
npm run dist:win -- --publish never
```

Pastikan installer yang dijalankan bernama **Rapor Digital Testing**. Jangan mengubah nama aplikasi atau App ID ini menjadi identitas produksi selama pengujian. Jangan memakai database rapor asli.

Konfigurasi publisher masih menunjuk repositori GitHub produksi. Jangan menerbitkan release dari paket testing atau menjalankan build dengan opsi publish. Pengujian alur update GitHub memerlukan release uji yang direncanakan secara terpisah.
