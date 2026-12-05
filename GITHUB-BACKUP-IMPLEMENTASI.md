# Modul Backup GitHub — Rapor Digital SD

Modul ini menambahkan backup online tanpa mengganti mekanisme database, backup manual, backup otomatis internal, atau pemulihan lokal.

## Tujuan integrasi
- Mengirim salinan `rapor.json` dari database lokal ke GitHub Private Repository.
- Menggunakan nama file asli yang dibuat `backup-name.js`.
- Menempatkan backup SD pada `Rapor_SD/` dengan ekstensi `.json.enc`.
- Memperbarui file remote yang sama berdasarkan blob SHA; GitHub tetap menyimpan riwayat commit.
- Mengenkripsi snapshot database sebelum upload menggunakan AES-256-GCM dan membungkus kunci AES dengan RSA-OAEP SHA-256.
- Menyimpan token Fine-grained PAT menggunakan Electron `safeStorage` pada profil Windows lokal.

## Repository
- Owner: `sdsitsulthoniyahsambas`
- Repository: `rapor-digital-backup`
- Branch: `main`
- Folder unit: `Rapor_SD`

## Konfigurasi token
1. Buka menu **Cadangan & Pulihkan**.
2. Tempel Fine-grained PAT yang dibatasi ke repository `rapor-digital-backup`.
3. Hak minimal: `Contents: Read and write`, `Metadata: Read-only`.
4. Klik **Simpan token**, lalu **Uji koneksi**.

Token tidak dikirim ke renderer kembali dan disimpan sebagai ciphertext oleh `safeStorage`. Karena proteksi Windows terikat ke profil pengguna/komputer, administrator perlu memasukkan token satu kali pada setiap komputer Windows yang akan melakukan backup. Guru tidak memerlukan akun/login aplikasi.

## Kunci enkripsi
- `src/main/keys/github-backup-public.pem` adalah public key dan ikut dalam paket aplikasi.
- Private key tidak boleh dimasukkan ke source ZIP, installer, atau repository GitHub.
- Simpan private key admin pada media aman yang hanya dikelola administrator.
- Jangan mengunggah backup riil sebelum private key admin diamankan dan prosedur pemulihan diuji.

## Pengujian
- `npm test`
- `npm run preflight`
- Jalankan aplikasi pada database development bersih.
- Atur token di panel Backup Online GitHub.
- Klik **Uji koneksi**.
- Klik **Backup ke GitHub** hanya pada database dummy.

File remote memiliki nama seperti `Rapor_SD/db_2.A_Ganjil_2026-2027.json.enc`. Isi file adalah envelope terenkripsi, bukan JSON siswa dalam teks biasa.

## Backup otomatis dan antrean offline
- Setiap `Store.simpan()` yang berhasil memicu snapshot database online jika token telah diatur. Kegagalan layanan online tidak membatalkan penyimpanan database lokal.
- Snapshot dienkripsi sebelum masuk antrean lokal pada folder `userData/github-backup-queue`.
- Perubahan berdekatan digabung berdasarkan path file backup yang sama; satu antrean menyimpan snapshot terbaru untuk kelas/periode itu.
- Upload dijadwalkan setelah jeda 15 detik agar beberapa perubahan cepat tidak membuat commit berlebihan.
- Jika internet atau GitHub gagal, snapshot tetap berada di antrean dan status kesalahan dicatat.
- Antrean dicoba kembali saat aplikasi dimulai dan secara berkala setiap 5 menit.
- Tombol **Backup ke GitHub** tetap tersedia untuk pengiriman manual segera.

## Tampilan pengelolaan token
- Saat token belum tersedia, form input dan tombol **Simpan token** tampil. Tombol simpan nonaktif sampai token diisi.
- Setelah token berhasil disimpan, form ditutup; tampil keterangan token tersimpan, tombol **Simpan token** nonaktif, dan tombol **Ganti token**.
- **Ganti token** membuka form penggantian. Token lama tetap tersimpan sampai token pengganti berhasil disimpan.
- Jika uji koneksi mendeteksi respons autentikasi yang menunjukkan token tidak berlaku, form penggantian dibuka agar admin dapat memasukkan token baru.

## Batas tahap ini
- Pemulihan langsung dari GitHub, dashboard admin, dan provisioning token massal belum diaktifkan.
