# Handoff — Nasabah dengan banyak rekening & settlement per outlet (PRD v2.2)

> **Status (17 Des 2026): diterapkan di fe-backoffice** terhadap backend M9 (`/backoffice/nasabah*`, `PATCH /backoffice/sim-accounts/{id}` = status rekening saja,
> filter `outletId` settlement). Halaman: `NasabahListPage` (`/nasabah`), `NasabahDetailPage` (`/nasabah/:userId`), `SimAccountDetailPage`
> (`/sim-accounts/:id`), `SettlementsPage`. `/sim-accounts` dialihkan ke `/nasabah`. Catatan: backoffice belum punya endpoint daftar outlet per
> merchant, jadi pilihan filter outlet di Settlement diambil dari settlement merchant terpilih.
>
> Ditulis 15 Des 2026 (semula rencana). Backend merencanakan fitur ini sebagai **M9 backend**
> (`be-wondr-merchant/docs/IMPLEMENTATION_PLAN.md`), dan kontrak OpenAPI-nya **belum dirilis**. Setelah kontrak terbit,
> `be-wondr-merchant/docs/openapi.yaml` menjadi sumber kebenaran. Rujukan PRD: SIM-01 sampai SIM-04, SIM-06, STL-05, BC-45.

## Ringkasan perubahan produk

- **Data diri pindah ke nasabah.** Nama, NIK, alamat KTP, nomor HP terdaftar, username/password, dan status login melekat pada
  **nasabah**. Rekening hanya menyimpan nomor rekening, saldo, status, dan mutasi. Nama pemegang rekening = nama nasabah.
- **Satu nasabah bisa punya banyak rekening.** SUPER_ADMIN menambah rekening dari halaman detail nasabah (SIM-06). Tidak ada batas
  jumlah.
- Rekening dipakai sebagai rekening pencairan **outlet**. Satu rekening hanya untuk satu merchant, tetapi boleh dipakai beberapa
  outlet merchant yang sama (BC-45). OWNER hanya bisa memilih rekening milik nasabah dengan NIK yang sama dengan NIK-nya.
- **Status dua tingkat** (SIM-03):
  - Nasabah nonaktif → tidak bisa login (sesi dicabut), dan semua rekeningnya tidak bisa dipakai atau menerima settlement.
  - Rekening nonaktif → hanya rekening itu yang tidak bisa dipakai; settlement outlet yang memakainya dicatat FAILED.
    Nasabah tetap bisa login.
- Nama nasabah hanya bisa diubah selama **belum ada** rekeningnya yang dipakai merchant. NIK tidak bisa diubah setelah ada
  rekening yang dipakai merchant.
- **Settlement per outlet** (STL-02). Daftar settlement menambah kolom dan filter outlet. Tombol "Jalankan settlement sekarang"
  tetap per merchant (semua outlet) atau semua merchant (STL-05).

## Perubahan menu

| Halaman | Sekarang | Rencana |
|---|---|---|
| Menu | "Rekening Simulasi" | Tetap satu menu, judul "Nasabah & Rekening Simulasi" |
| Daftar (`SimAccountsPage.tsx`) | Satu baris per rekening | Satu baris per **nasabah**: nama, username, NIK termasking, HP, jumlah rekening, status login. Cari nama, username, atau nomor rekening |
| Tambah (modal di daftar) | Nasabah + rekening sekaligus | Tetap: data nasabah + rekening pertama (SIM-01). NIK yang sudah terdaftar → `409 NIK_ALREADY_USED`, tampilkan tautan "Buka nasabah ini untuk menambah rekening" |
| Detail (`SimAccountDetailPage.tsx`) | Detail satu rekening | **Detail nasabah**: data diri (ubah nama/HP/alamat), status login, reset password, lalu **tabel rekening** (nomor, saldo, status, merchant & outlet pemakai) + tombol **Tambah rekening** (SIM-06). Klik rekening → panel/halaman mutasi rekening + aktif/nonaktif rekening |
| Settlement (`SettlementsPage.tsx`) | Kolom merchant | + kolom **Outlet** dan rekening tujuan termasking; filter outlet setelah merchant dipilih |

## Endpoint (rencana M9 backend)

| Endpoint | Kegunaan |
|---|---|
| `GET /backoffice/nasabah?q&status&page&size` | Daftar nasabah |
| `POST /backoffice/nasabah` | Nasabah + rekening pertama (`name, nik, address, phone, username, password, accountNumber?, initialBalance?`) |
| `GET /backoffice/nasabah/{userId}` | Profil + `accounts[]` |
| `PATCH /backoffice/nasabah/{userId}` | Ubah nama/HP/alamat, status login |
| `POST /backoffice/nasabah/{userId}/reset-password` | Reset password nasabah |
| `POST /backoffice/nasabah/{userId}/accounts` | Tambah rekening (`accountNumber?, initialBalance?`) |
| `GET /backoffice/sim-accounts`, `GET /backoffice/sim-accounts/{id}`, `GET /backoffice/sim-accounts/{id}/mutations` | Tetap: level rekening (detail, mutasi); respons + `nasabah { userId, name }` dan `usedBy[] { merchantName, outletName, outletCode }` |
| `PATCH /backoffice/sim-accounts/{id}` | **Perilaku berubah (breaking)**: hanya `status` rekening. Saat ini `status: INACTIVE` juga menonaktifkan login nasabah, dan `name/phone/nik/address` diubah di sini; setelah M9 keduanya pindah ke `PATCH /backoffice/nasabah/{userId}` |
| `POST /backoffice/sim-accounts`, `POST /backoffice/sim-accounts/{id}/reset-password` | **Deprecated**: alias ke endpoint `/backoffice/nasabah*`; pindahkan pemanggilan |
| `GET /backoffice/settlements?merchantId&outletId&status` | + filter dan kolom outlet |
| `POST /backoffice/settlements/run` | Tetap (`merchantId` opsional = semua merchant) |

Galat yang perlu ditangani: `NIK_ALREADY_USED`, `USERNAME_ALREADY_USED`, `ACCOUNT_NUMBER_ALREADY_USED` (409), validasi 422,
dan penolakan ubah nama/NIK saat rekening sudah dipakai merchant (409 `CONFLICT`).

## Checklist uji

- Tambah nasabah baru → rekening pertama tampil di detail; tambah rekening kedua → nama pemegang sama dengan nasabah.
- Tambah nasabah dengan NIK yang sudah ada → diarahkan ke nasabah tersebut.
- Nonaktifkan satu rekening → nasabah tetap bisa login di simulator; nonaktifkan nasabah → login ditolak.
- Rekening yang dipakai dua outlet menampilkan keduanya di kolom pemakai.
- Settlement: dua outlet dengan rekening berbeda menghasilkan dua baris settlement dengan rekening tujuan masing-masing.
- VERIFIER tetap tidak melihat menu ini (403 dari API).
