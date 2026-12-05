# Panduan Uji Modul Backup GitHub — Rapor Digital SD

## Status
Paket uji pengembangan berbasis source Rapor Digital SD v1.3.6. Perubahan ini belum menjadi release produksi.

## Fitur yang tersedia pada tahap uji
- Menyimpan Fine-grained GitHub PAT menggunakan Electron `safeStorage`.
- Menguji koneksi ke repository Private `sdsitsulthoniyahsambas/rapor-digital-backup`.
- Mengenkripsi database dengan AES-256-GCM dan membungkus kunci menggunakan RSA-OAEP SHA-256.
- Upload file ke `Rapor_SD/db_<kelas>.<rombel>_<semester>_<tahun>.json.enc`.
- Membuat file baru atau memperbarui file yang sama menggunakan blob SHA.
- Menampilkan waktu dan hasil backup terakhir.
- Setelah token disimpan, form input menutup; status token tersimpan ditampilkan bersama tombol **Ganti token**.
- Tombol **Simpan token** nonaktif saat token sudah tersimpan; tombol aktif kembali hanya setelah admin membuka form penggantian dan mengisi token baru.
- Setiap penyimpanan database lokal memicu antrean backup terenkripsi setelah jeda 15 detik.
- Jika offline, antrean lokal dipertahankan dan dicoba kembali saat aplikasi dimulai atau setiap 5 menit.
- Snapshot yang menunggu untuk nama file sama digabung ke versi antrean terbaru.

## Prasyarat
- Windows 10/11.
- Node.js minimal 20.19.
- Token Fine-grained yang hanya diberi akses ke repository `rapor-digital-backup`, dengan `Contents: Read and write` dan `Metadata: Read-only`.
- Jangan gunakan database siswa sebenarnya pada tahap uji ini.

## Menjalankan pengujian terpisah
1. Ekstrak ZIP ke folder baru, jangan menimpa folder produksi.
2. Buka CMD/PowerShell pada folder hasil ekstrak.
3. Jalankan:

```powershell
npm install
npm test
npm run preflight
npm run prepare:clean-dev-data
npm run start:dev
```

Database pengembangan dibuat di folder `dev-data-clean` dalam folder proyek dan tidak membaca database instalasi produksi.

## Uji dari aplikasi
1. Buka menu **Cadangan & Pulihkan**.
2. Pada panel **Backup Online GitHub**, masukkan token Fine-grained lalu klik **Simpan token**.
3. Klik **Simpan token**. Setelah berhasil, form token harus tertutup, keterangan tersimpan tampil, tombol **Simpan token** nonaktif, dan tombol **Ganti token** tersedia.
4. Klik **Uji koneksi**. Hasil yang benar: repository Private terhubung.
5. Klik **Backup ke GitHub** untuk uji manual dan setujui konfirmasi.
6. Ubah data dummy dan simpan. Setelah jeda otomatis, status antrean harus bergerak menjadi berhasil.
7. Periksa repository GitHub di folder `Rapor_SD`. File bernama sama harus diperbarui, bukan diduplikasi.
8. Putuskan internet sementara, simpan perubahan dummy, dan pastikan antrean tetap menunggu. Sambungkan kembali internet dan pastikan antrean terkirim.
9. File memiliki ekstensi `.json.enc`; isinya terenkripsi, bukan JSON siswa dalam teks biasa.

## Penting tentang token
- Jangan tempel token di chat, screenshot, issue, atau repository.
- Token disimpan terenkripsi oleh Electron `safeStorage` pada profil Windows saat ini.
- Karena proteksi tersebut terikat ke profil Windows/komputer, administrator perlu memasukkan token satu kali pada setiap komputer yang akan melakukan backup. Guru tidak perlu akun atau login aplikasi.
- Jika token diganti atau dicabut, token perlu diperbarui pada setiap komputer.
- Penggunaan token bersama tetap memberi semua komputer kemampuan tulis ke repository terpilih. Batasan UI aplikasi bukan batas keamanan GitHub terhadap pemegang token.

## Penting tentang kunci enkripsi
- File `src/main/keys/github-backup-public.pem` adalah public key dan boleh ikut paket aplikasi.
- Private key admin harus disimpan terpisah dan tidak boleh dimasukkan ke ZIP source, installer, atau GitHub.
- Jangan mulai mengunggah database asli sebelum private key admin telah disimpan dan prosedur dekripsi/pemulihan diuji.

## Belum termasuk pada tahap ini
- Backup otomatis berkala.
- Antrean dan retry offline.
- Pemulihan langsung dari GitHub.
- Dashboard admin untuk daftar dan unduh backup.
- Sinkronisasi massal/perangkat.

Setelah tes dummy berhasil, fitur lanjutan dikembangkan dan diuji satu per satu. Jangan build atau distribusikan installer produksi dari paket ini sebelum pengujian disetujui.
