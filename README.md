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

Hanya akun `VERIFIER` dan `SUPER_ADMIN` yang bisa masuk. Token access diperbarui otomatis lewat refresh token.

## Struktur

```
src/
  lib/          api.ts (klien + refresh token), format.ts (label & format), types.ts, useAsync.ts
  context/      AppContext.tsx (sesi & toast)
  components/   Layout.tsx, ui.tsx
  pages/        Login, Dashboard, Applications, ApplicationDetail, Merchants
```
