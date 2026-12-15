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
| Daftar Merchant | Filter status, tangguhkan dan aktifkan kembali dengan alasan |
| Rekening Simulasi *(SUPER_ADMIN)* | Tambah akun & nomor rekening nasabah wondr simulasi beserta **nomor HP terdaftar** (dicocokkan saat calon merchant mendaftar di mobile, ONB-13; nomor rekening otomatis bila kosong, saldo awal opsional), cari, nonaktifkan/aktifkan, ubah nama (selama belum dipakai merchant) & nomor HP, reset password, lihat saldo & mutasi. Nomor rekening ini yang diisi calon merchant saat onboarding (ONB-12) |
| Settlement *(SUPER_ADMIN)* | Daftar settlement semua merchant (filter status & merchant) dan tombol **Jalankan settlement sekarang** untuk demo; otomatis 5 kali sehari (08.00, 11.00, 14.00, 17.00, 20.00 WIB) per merchant |

**Direncanakan (PRD v2.2, 15 Des 2026):** satu nasabah bisa punya **banyak rekening**. Data diri pindah ke level nasabah, dan detail nasabah mendapat tombol **Tambah rekening** (SIM-06). Rekening dipakai per **outlet** merchant, dan settlement menjadi per outlet (kolom/filter outlet di halaman Settlement). API-nya direncanakan di backend M9 dan belum tersedia. Rencana layar dan endpoint: [`docs/HANDOFF-NASABAH-MULTI-REKENING.md`](docs/HANDOFF-NASABAH-MULTI-REKENING.md).

Hanya akun `VERIFIER` dan `SUPER_ADMIN` yang bisa masuk; menu Rekening Simulasi & Settlement hanya tampil (dan hanya diizinkan API) untuk `SUPER_ADMIN`. Token access diperbarui otomatis lewat refresh token.

## Struktur

```
src/
  lib/          api.ts (klien + refresh token), format.ts (label & format), types.ts, useAsync.ts
  context/      AppContext.tsx (sesi & toast)
  components/   Layout.tsx, ui.tsx
  pages/        Login, Dashboard, Applications, ApplicationDetail, Merchants
```
