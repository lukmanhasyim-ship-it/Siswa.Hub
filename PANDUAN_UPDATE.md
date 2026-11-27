# Panduan Update / Upgrade Siswa.Hub

Panduan ini dipakai saat memperbarui instalasi Siswa.Hub ke **v5.0.2** (dan dapat dipakai sebagai acuan untuk rilis berikutnya). Ikuti urutannya agar data siswa, pengaturan akses, dan koneksi ke Google Apps Script tidak terganggu.

---

## 1. Ringkasan langkah

1. **Cadangkan** Spreadsheet produksi dan catat konfigurasi yang sedang dipakai.
2. **Ambil kode v5.0.2** dengan tetap mempertahankan file konfigurasi lokal (lihat bagian 2).
3. **Deploy ulang backend** Google Apps Script.
4. **Build ulang frontend** dengan `.env` yang sama, lalu deploy ke Firebase Hosting.
5. **Verifikasi** nomor versi dan alur utama di browser.
6. **Rollback** ke `v5.0.1` jika ada masalah (lihat bagian 6).

> Jika Anda mengunduh rilis sebagai `.zip`, ekstrak ke folder baru lalu salin file konfigurasi dari folder lama ke folder baru **sebelum** menjalankan `npm ci` / `npm run build`.

---

## 2. File dan konfigurasi yang WAJIB dipertahankan

Jangan menimpa item ini dengan nilai contoh dari repository. Untuk **instalasi baru**, file-file lokal di bawah dibuat dari template `.env.example`, `.clasp.json.example`, dan `.firebaserc.example` yang memang ikut di-`clone`. Untuk **upgrade**, pertahankan file lokal yang sudah Anda isi.

| Item | Lokasi | Fungsi | Catatan penting |
|---|---|---|---|
| `.env` | Root proyek | `VITE_GOOGLE_CLIENT_ID` untuk login Google dan `VITE_GAS_API_URL` untuk alamat Web App Apps Script | Dibuat dari `.env.example`; tidak ikut di-commit. Jika URL `/exec` berubah setelah deploy backend, perbarui nilainya lalu build ulang frontend. |
| `.clasp.json` | Root proyek | `scriptId` dan `rootDir: gas` | Dibuat dari `.clasp.json.example`; tidak ikut di-commit. Menentukan project Apps Script tujuan `clasp push`. Jangan ganti `scriptId` kecuali Anda memang berpindah project. |
| `.firebaserc` | Root proyek | Project ID Firebase Hosting | Dibuat dari `.firebaserc.example`; tidak ikut di-commit. Menentukan ke mana `firebase deploy` akan mengirim `dist`. |
| `firebase.json` | Root proyek | `hosting.public = dist` dan rewrite SPA ke `index.html` | Diperlukan agar routing React tetap bekerja setelah deploy. |
| `gas/appsscript.json` | Folder `gas` | `timeZone: Asia/Jakarta`, `oauthScopes`, `webapp.executeAs`, `webapp.access` | Jangan timpa dengan pengaturan default baru. Jika `clasp push` meminta scope tambahan, setujui hanya sesuai kebutuhan aplikasi. |
| Spreadsheet produksi beserta semua sheet | Google Sheet | Menyimpan seluruh data aplikasi | Jangan buat Spreadsheet baru atau menghapus header. Fungsi `ensureHeaders()` hanya menambah kolom yang belum ada. Cadangkan sebelum upgrade. |
| `Profil_Wali_Kelas` | Sheet di Spreadsheet | Daftar email Wali Kelas, nominal iuran, kelas | Pastikan email Anda masih terdaftar agar tetap bisa login sebagai Wali Kelas. |
| Script Property `DATA_CACHE_VERSION` | Project Apps Script | Penanda versi cache `CacheService` | Dikelola otomatis oleh `Code.gs`. Jangan dihapus kecuali ingin memaksa cache invalidate; nilai akan dibuat ulang menjadi `1`. |
| Trigger `runMonthlyArchive` | Project Apps Script | Pengarsipan otomatis tiap tanggal 1 | Tidak perlu dibuat ulang jika project Apps Script tidak dihapus. Cek lewat menu **Triggers** jika arsip berhenti. |
| File bukti panggilan | Google Drive | Lampiran `Bukti_File_URL` di `Log_Panggilan` | Jangan memindahkan atau menghapus file; aplikasi memuatnya kembali melalui `GET_FILE`. |
| OAuth Client ID & consent screen | Google Cloud Console | `Authorized JavaScript origins`, *Test users*, dan Client ID | Pastikan domain hosting dan `http://localhost:5173` masih terdaftar. Client ID harus sama dengan `VITE_GOOGLE_CLIENT_ID`. |
| Data lokal browser | `localStorage` | Sesi login, draft/antrean, preferensi UI, cache pengecekan versi | Jangan memilih **Clear site data**. Kunci yang dipakai: `wali_kelas_user`, `kas_draft_v1_*`, `kas_queue_v1_*`, `terlambat_draft_v1_*`, `terlambat_queue_v1_*`, `sidebarCollapsed`, `last_update_check`. |

---

## 3. File yang BOLEH ditimpa oleh rilis baru

| Item | Keterangan |
|---|---|
| `src/**` | Kode frontend terbaru, termasuk `src/utils/studentIdentity.js` dan perbaikan halaman. |
| `gas/Code.gs` | Backend terbaru. Wajib di-deploy ulang agar perubahan helper identitas aktif. |
| `index.html` | Entry point aplikasi. |
| `vite.config.js`, `tailwind.config.js`, `postcss.config.js`, `eslint.config.js` | Konfigurasi build/lint dari rilis. Simpan perubahan lokal Anda sendiri jika ada. |
| `package.json`, `package-lock.json` | Versi aplikasi menjadi `5.0.2` dan daftar dependensi terbaru. |
| `README.md`, `CHANGELOG.md`, `RELEASE_NOTES_v5.0.2.md`, `PANDUAN_UPDATE.md` | Dokumentasi rilis. |
| `dist/` | Hasil `npm run build`; selalu diganti saat deploy. |
| `.ua/**` | Artefak knowledge-graph yang dihasilkan otomatis; tidak perlu disalin manual. |
| `.env.example`, `.clasp.json.example`, `.firebaserc.example` | Template konfigurasi yang ikut di-`clone`; boleh ditimpa oleh rilis terbaru. Jangan menyimpan nilai asli di sini. |

---

## 4. Prosedur upgrade ke v5.0.2

### 4.1 Backup

- Di Google Sheet: **File → Download → Microsoft Excel (.xlsx)** atau buat salinan dokumen.
- Di folder proyek (PowerShell):

```powershell
Copy-Item .env .env.backup
Copy-Item .clasp.json .clasp.json.backup
Copy-Item .firebaserc .firebaserc.backup
Copy-Item firebase.json firebase.json.backup
Copy-Item gas\appsscript.json gas\appsscript.json.backup
```

### 4.2 Ambil kode versi baru

```powershell
cd E:\project\Siswa.Hub
git status
git fetch --all --tags
git checkout v5.0.2
```

Jika Anda memakai **clone baru** (bukan folder instalasi lama), buat file lokal dari template yang disediakan repo:

```powershell
Copy-Item .env.example .env
Copy-Item .clasp.json.example .clasp.json
Copy-Item .firebaserc.example .firebaserc
```

Lalu isi `.env`, `.clasp.json`, dan `.firebaserc` dengan nilai dari instalasi lama Anda. Jika Anda tidak memakai Git, ekstrak rilis ke folder lain lalu salin file konfigurasi dari bagian 2 ke folder baru.

### 4.3 Deploy backend Apps Script

```powershell
npx clasp push
```

Lalu di editor Apps Script:

1. Buka **Deploy → Manage deployments**.
2. Klik ikon pensil pada deployment aktif, lalu pilih **Version: New** dan **Deploy**.
3. Ini mempertahankan URL Web App (`/exec`) yang lama.
4. Jika Anda terpaksa membuat **New Deployment**, salin URL `/exec` yang baru, masukkan ke `VITE_GAS_API_URL` di `.env`, lalu lanjut ke langkah build ulang frontend.

> URL Web App yang salah adalah penyebab umum munculnya pesan *Unknown action* atau halaman tetap menampilkan data lama.

### 4.4 Build dan deploy frontend

```powershell
npm ci
npm run lint
npm run build
npx firebase deploy --only hosting
```

Perintah ini memakai `VITE_*` dari `.env` Anda. Pastikan tidak menjalankan build sebelum `.env` diperbarui bila URL Web App berubah.

### 4.5 Verifikasi

1. Buka URL hosting dengan **Ctrl+Shift+R** (*hard refresh*) agar service worker mengambil bundle baru.
2. Cek nomor versi di sidebar atau halaman Profil: harus **v5.0.2**.
3. Cek alur utama: login, presensi satu siswa, simpan transaksi kas, catat terlambat, dan Laporan Harian.
4. Pastikan NISN dengan angka awal `0` masih tampil utuh (mis. `0012345678`).
5. Jika versi masih `5.0.1`, buka DevTools → **Application → Service Workers → Unregister**, lalu refresh kembali. **Jangan** klik *Clear site data*.

---

## 5. Catatan khusus v5.0.2

- **Backend wajib di-deploy ulang** karena `gas/Code.gs` sekarang memiliki helper identitas dan backfill `ID_Siswa`/`NISN`.
- **Jangan menghapus `localStorage`** jika Anda masih memiliki draft atau antrean kas/terlambat yang belum disimpan. Hard refresh cukup untuk memperbarui bundle.
- Kolom `ID_Siswa`, `NIS`, dan `NISN` kini diset sebagai teks oleh aplikasi saat penyimpanan. Untuk Spreadsheet lama, nilai kosong akan dilengkapi otomatis dari `Master_Siswa` saat data disimpan kembali; jika diperlukan, impor ulang Master Siswa memakai template terbaru.
- `PANDUAN_UPDATE.md` dan `RELEASE_NOTES_v5.0.2.md` adalah dokumentasi baru yang boleh mengganti catatan rilis lama.

---

## 6. Rollback ke v5.0.1

Jika upgrade menimbulkan masalah:

```powershell
git checkout v5.0.1
Copy-Item .env.backup .env
npm ci
npm run build
npx firebase deploy --only hosting
```

Lalu di Apps Script, deploy ulang kode `Code.gs` dari tag `v5.0.1` dengan **Deploy → Manage deployments → Edit → Version: New**. Jika URL `/exec` ikut berubah saat upgrade tadi, kembalikan nilai lama di `.env` sebelum build. Pulihkan Spreadsheet dari backup hanya jika ada perubahan skema/data yang merusak; `ensureHeaders()` pada umumnya hanya menambah kolom dan tidak menghapus data.
