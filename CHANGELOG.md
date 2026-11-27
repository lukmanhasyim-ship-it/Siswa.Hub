# Changelog

Semua perubahan signifikan pada Siswa.Hub dicatat di file ini. Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/) dan versi menggunakan [Semantic Versioning](https://semver.org/lang/id/).

## [Unreleased]

### Ditambahkan

- Template `.env.example`, `.firebaserc.example`, dan `.clasp.json.example` beserta panduan konfigurasi di `README.md` agar instalasi baru tidak perlu menyalin nilai lokal dari repo.

### Diubah

- `.env`, `.firebaserc`, `.clasp.json`, dan cache `.firebase/` tidak lagi dilacak Git serta masuk `.gitignore`. Clone baru hanya menerima template tanpa kredensial atau project ID asli.
- `PANDUAN_UPDATE.md` diperbarui untuk membedakan instalasi baru (buat file dari template) dan upgrade (pertahankan file lokal yang sudah ada).

## [5.0.2] - 2026-11-27

### Ditambahkan

- `PANDUAN_UPDATE.md` sebagai panduan upgrade pengguna: langkah update, daftar file dan konfigurasi yang wajib dipertahankan, serta prosedur rollback ke versi sebelumnya.
- Bagian **Laporan Keterlambatan** pada halaman **Laporan Harian**, menampilkan siswa yang tercatat terlambat pada tanggal terpilih beserta keterangannya tanpa terpengaruh filter pencarian presensi.
- Utilitas `src/utils/studentIdentity.js` untuk pencocokan identitas siswa yang konsisten di seluruh halaman.

### Diubah

- `ID_Siswa` kini menjadi kunci identitas utama; `NISN` hanya dipakai sebagai fallback untuk data lama yang belum memiliki `ID_Siswa`.
- Nilai `ID_Siswa`, `NIS`, dan `NISN` disimpan sebagai teks apa adanya di Google Sheet agar *leading zero* tidak hilang. Template Excel Master Siswa juga memaksa kolom NISN menjadi teks.
- Pencocokan data di Dashboard, Laporan, Panggilan, Pencarian, Tanggungan, Presensi, Keuangan, Catatan Terlambat, dan notifikasi memakai helper identitas yang sama.
- `gas/Code.gs` otomatis melengkapi `ID_Siswa`/`NISN` yang kosong dari `Master_Siswa` pada `appendData`, `updateData`, dan `bulkCreateTerlambat`.
- Dokumentasi rilis diselaraskan: `README.md`, `CHANGELOG.md`, `RELEASE_NOTES_v5.0.2.md`, dan `PANDUAN_UPDATE.md`.

### Diperbaiki

- Notifikasi pembayaran kas tidak lagi gagal ketika `NISN` bertipe angka atau memiliki *leading zero*.
- Rekap tanggungan dan pembaruan histori kelas tidak lagi tertukar ketika `NISN` kosong atau berbeda format.
- Antrean kas lama tetap menyimpan `NISN` yang benar saat disimpan, termasuk draft yang dibuat sebelum perbaikan.

## [5.0.1] - 2026-11-20

### Ditambahkan

- Antrean catatan terlambat per tanggal pada halaman **Catatan Terlambat**. Siswa yang ditandai terlambat masuk ke antrean lokal sesuai tanggal yang dipilih, bukan langsung tersimpan ke Sheet.
- Tombol **Simpan Catatan** mengirim seluruh antrean tanggal aktif sekaligus melalui action `BULK_CREATE_TERLAMBAT`.
- Draft keterangan dan daftar antrean disimpan di `localStorage` sehingga tetap ada setelah halaman di-refresh.
- File `CHANGELOG.md` dan catatan rilis `RELEASE_NOTES_v5.0.1.md` sebagai dokumentasi publik di GitHub.

### Diubah

- Tombol **Simpan Transaksi** di halaman KAS kini menyegarkan data di tempat tanpa me-reload browser dan tanpa meninggalkan halaman.
- Halaman berat (Dashboard, Master Siswa, Laporan, DKN, Tanggungan, Buku Klaper) dimuat secara lazy per rute agar bundle awal lebih ringan.
- Cache pengecekan versi divalidasi terhadap nomor versi aplikasi yang aktif; hasil pengecekan lama tidak dipakai setelah deploy versi baru.
- Dependensi diperbarui: `xlsx` 0.20.3 dari CDN resmi SheetJS dan `react-router-dom` 7.18.6.
- Dokumentasi diselaraskan: README menambahkan rincian v5.0.1 dan URL klon repo kanonik, `SECURITY.md` mengikuti versi yang didukung saat ini.

### Diperbaiki

- Proteksi duplikat satu siswa per hari pada catatan terlambat. Jika ada duplikat saat penyimpanan, seluruh antrean ditolak dan pengguna diminta memperbaikinya terlebih dahulu.
- Notifikasi hasil penyimpanan kini berupa toast ringkas, bukan dialog yang mengganggu alur kerja.

## [5.0.0] - 2026-11-19

### Ditambahkan

- Antrean transaksi kas per akun. Beberapa transaksi dapat dicatat berurutan lalu disimpan sekaligus lewat tombol **Simpan Transaksi**.
- Penyimpanan massal melalui action `BULK_CREATE` dengan satu notifikasi ringkasan.
- Draft form dan antrean kas bertahan setelah halaman di-refresh.

### Diubah

- Data sheet memakai cache memori TanStack Query dengan invalidasi otomatis.
- `GET_ALL` memakai `CacheService` pada Google Apps Script.
- Font Google di-cache oleh service worker.
- Navigasi bawah dan sidebar lebih ramah layar kecil; perpindahan halaman tidak lagi mereset state form.
- Pengecekan versi dan polling notifikasi dibuat lebih hemat.

[5.0.2]: https://github.com/lukmanhasyim-ship-it/Siswa.Hub/releases/tag/v5.0.2
[5.0.1]: https://github.com/lukmanhasyim-ship-it/Siswa.Hub/releases/tag/v5.0.1
[5.0.0]: https://github.com/lukmanhasyim-ship-it/Siswa.Hub/releases/tag/v5.0.0
