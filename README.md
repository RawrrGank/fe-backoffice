# wondr merchant backoffice

Dashboard web untuk verifikator dan super admin: meninjau pengajuan merchant (KYC/KYB), memberi keputusan,
dan mengelola status merchant. Terhubung langsung ke API `be-wondr-merchant` (modul Backoffice, M2).

Gaya visual (warna, tipografi, komponen) mengikuti `fe-web` agar seragam.

## Menjalankan

1. Jalankan backend `be-wondr-merchant` (`npm run dev`, port 3000) dengan migrasi terbaru.
2. Buat akun backoffice (sekali saja), dari folder backend:

   ```bash
   npm run user:backoffice -- --email vera@wondr.id --name "Vera Verifikator" --password rahasia123
   ```

   Tambahkan `--role SUPER_ADMIN` untuk akun super admin.
3. Siapkan env frontend lalu jalankan:

   ```bash
   cp .env.example .env   # sesuaikan VITE_API_URL dengan API_PREFIX backend
   npm install
   npm run dev            # http://localhost:5174
   ```

## Fitur

| Halaman | Isi |
|---|---|
| Ringkasan | Jumlah pengajuan per status, jumlah merchant aktif/ditangguhkan, antrean terbaru |
| Pengajuan Merchant | Daftar dengan filter status dan tanggal kirim (WIB), paginasi |
| Detail pengajuan | Data pemilik/usaha/rekening (NIK & rekening termasking), berkas via signed URL 5 menit, linimasa status, persetujuan pemohon |
| Aksi verifikasi | Klaim, tandai berkas valid/tidak valid, setujui, minta revisi (pilih field + batas hari), tolak |
| Daftar Merchant | Filter status, tangguhkan dan aktifkan kembali dengan alasan; tombol **Outlet** membuka profil merchant + daftar outletnya |
| Outlet merchant (`/merchants/:id`, `/merchants/:id/outlets/:outletId`) | Daftar outlet (kode, NMID, rekening pencairan termasking, kasir, status, filter status), detail outlet (lokasi, rekening, kasir, riwayat perubahan beserta penanda OTP pemilik/admin). **SUPER_ADMIN** bisa menonaktifkan/mengaktifkan outlet tanpa OTP dengan alasan wajib; perubahan data & rekening tetap oleh OWNER via OTP |
| Nasabah & Rekening Simulasi *(SUPER_ADMIN)* | Satu baris per **nasabah** (nama, username, NIK termasking, HP, jumlah rekening, status login), cari nama/username/nomor rekening/NIK. Tambah nasabah + rekening pertama (SIM-01); NIK yang sudah terdaftar diarahkan ke nasabah tersebut. **Detail nasabah**: ubah data diri (nama & NIK terkunci bila ada rekening yang dipakai outlet), aktif/nonaktif login, reset password, tabel rekening (saldo, status, outlet pemakai) dan tombol **Tambah rekening** (SIM-06). **Detail rekening** (`/sim-accounts/:id`): aktif/nonaktif rekening saja dan mutasi beserta outlet asal |
| Settlement *(SUPER_ADMIN)* | Daftar settlement per **outlet** (kolom outlet & rekening tujuan termasking; filter status, merchant, lalu outlet) dan tombol **Jalankan settlement sekarang** (per merchant = semua outletnya, atau semua merchant); otomatis 5 kali sehari (08.00, 11.00, 14.00, 17.00, 20.00 WIB) |

Status dua tingkat (SIM-03 v2.2): **login nasabah nonaktif** menolak login dan membuat semua rekeningnya tak terpakai; **rekening nonaktif** hanya memengaruhi rekening itu (settlement outlet yang memakainya dicatat gagal), nasabah tetap bisa login. Rincian: [`docs/HANDOFF-NASABAH-MULTI-REKENING.md`](docs/HANDOFF-NASABAH-MULTI-REKENING.md).

Hanya akun `VERIFIER` dan `SUPER_ADMIN` yang bisa masuk; menu Nasabah & Rekening Simulasi serta Settlement hanya tampil (dan hanya diizinkan API) untuk `SUPER_ADMIN`. Token access diperbarui otomatis lewat refresh token.

## Struktur

```
src/
  lib/          api.ts (klien + refresh token), format.ts (label & format), types.ts, useAsync.ts
  context/      AppContext.tsx (sesi & toast)
  components/   Layout.tsx, ui.tsx
  pages/        Login, Dashboard, Applications, ApplicationDetail, Merchants, MerchantOutlets, OutletDetail, NasabahList, NasabahDetail, SimAccountDetail, Settlements
```
