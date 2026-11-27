## Siswa.Hub v5.0.2 — Identitas Siswa & Panduan Upgrade

Rilis pembaruan kecil di atas v5.0.1 yang menyatukan cara aplikasi mengenali siswa, menjaga NIS/NISN tetap sebagai teks, menambah laporan keterlambatan harian, dan menyediakan panduan upgrade yang jelas untuk pengguna.

### Yang baru

- **Identitas siswa yang konsisten** — `ID_Siswa` kini menjadi kunci utama. `NISN` tetap dikenali sebagai fallback untuk data lama yang belum memiliki `ID_Siswa`, termasuk saat format angka/string dan *leading zero* berbeda.
- **Laporan Keterlambatan di Laporan Harian** — halaman Laporan Harian kini menampilkan daftar siswa yang tercatat terlambat pada tanggal terpilih beserta keterangannya. Bagian ini tidak ikut terfilter oleh pencarian pada tabel presensi.
- **Panduan upgrade** — file `PANDUAN_UPDATE.md` berisi langkah update/upgrade, daftar file dan konfigurasi yang wajib dipertahankan, serta prosedur rollback.

### Perbaikan

- Kolom `ID_Siswa`, `NIS`, dan `NISN` disimpan sebagai teks apa adanya di Google Sheet, sehingga *leading zero* tidak hilang saat impor Excel maupun penyimpanan dari aplikasi.
- `gas/Code.gs` otomatis melengkapi `ID_Siswa`/`NISN` yang kosong dari `Master_Siswa` saat menyimpan presensi, keuangan, panggilan, dan catatan terlambat.
- Notifikasi pembayaran kas tidak lagi gagal ketika `NISN` bertipe angka atau memiliki *leading zero*.
- Rekap tanggungan, histori kelas, dashboard, laporan, dan antrean kas tidak lagi tertukar ketika `NISN` kosong atau berbeda format.
- Template Excel Master Siswa memaksa kolom NISN menjadi teks agar contoh `0012345678` tidak berubah menjadi `12345678`.

### Catatan deployment

1. **Sebelum upgrade, baca [PANDUAN_UPDATE.md](PANDUAN_UPDATE.md).** Cadangkan Spreadsheet dan simpan file konfigurasi (`.env`, `.clasp.json`, `.firebaserc`, `firebase.json`, `gas/appsscript.json`).
2. **Backend wajib di-deploy ulang.** Kode `gas/Code.gs` memiliki helper identitas dan backfill baru. Gunakan **Deploy → Manage deployments → Edit → Version: New** agar URL Web App (`/exec`) tetap sama. Jika Anda membuat **New Deployment** dan URL berubah, perbarui `VITE_GAS_API_URL` di `.env` lalu build ulang frontend.
3. **Frontend:** jalankan `npm ci && npm run build`, lalu deploy ulang folder `dist` ke Firebase Hosting.
4. Karena PWA menyimpan bundle lama, lakukan **hard refresh** (Ctrl+Shift+R). **Jangan** memilih *Clear site data* jika ingin mempertahankan draft dan antrean kas/terlambat di browser.
5. Pastikan nomor versi di sidebar/Profil menampilkan **5.0.2**. Jika masih `5.0.1`, ulangi hard refresh atau unregister service worker.

**Full Changelog**: https://github.com/lukmanhasyim-ship-it/Siswa.Hub/compare/v5.0.1...v5.0.2
