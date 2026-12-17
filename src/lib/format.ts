import type { ApplicationStatus, DocumentType, MerchantStatus, OutletChangeType, OutletStatus, ReviewStatus, Role, SettlementStatus, SimAccountStatus, SimMutationType } from './types'

// Label & format tampilan. Waktu dari backend sudah ISO +07:00; ditampilkan dalam WIB.

export const dateTime = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }) + ' WIB'
    : '-'

export const dateOnly = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric' }) : '-'

export const fileSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`

export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('')

export type Tone = 'ok' | 'err' | 'warn' | 'mut' | 'info'

export const APPLICATION_STATUS: Record<ApplicationStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: 'Draf', tone: 'mut' },
  SUBMITTED: { label: 'Menunggu Review', tone: 'warn' },
  IN_REVIEW: { label: 'Sedang Ditinjau', tone: 'info' },
  NEED_REVISION: { label: 'Perlu Revisi', tone: 'warn' },
  APPROVED: { label: 'Disetujui', tone: 'ok' },
  REJECTED: { label: 'Ditolak', tone: 'err' },
}

export const MERCHANT_STATUS: Record<MerchantStatus, { label: string; tone: Tone }> = {
  ACTIVE: { label: 'Aktif', tone: 'ok' },
  SUSPENDED: { label: 'Ditangguhkan', tone: 'err' },
}

export const REVIEW_STATUS: Record<ReviewStatus, { label: string; tone: Tone }> = {
  PENDING: { label: 'Belum ditinjau', tone: 'mut' },
  VALID: { label: 'Valid', tone: 'ok' },
  INVALID: { label: 'Tidak valid', tone: 'err' },
}

export const ROLE_LABEL: Record<Role, string> = {
  OWNER: 'Pemilik',
  CASHIER: 'Kasir',
  VERIFIER: 'Verifikator',
  SUPER_ADMIN: 'Super Admin',
  NASABAH: 'Nasabah',
}

export const rupiah = (n: number) => `Rp${Number(n).toLocaleString('id-ID')}`

export const SIM_ACCOUNT_STATUS: Record<SimAccountStatus, { label: string; tone: Tone }> = {
  ACTIVE: { label: 'Aktif', tone: 'ok' },
  INACTIVE: { label: 'Nonaktif', tone: 'err' },
}

export const SIM_MUTATION_LABEL: Record<SimMutationType, string> = {
  OPENING_BALANCE: 'Saldo awal',
  SETTLEMENT: 'Settlement',
}

export const SETTLEMENT_STATUS: Record<SettlementStatus, { label: string; tone: Tone }> = {
  SUCCESS: { label: 'Berhasil', tone: 'ok' },
  FAILED: { label: 'Gagal', tone: 'err' },
}

export const DOCUMENT_LABEL: Record<DocumentType, string> = {
  KTP: 'Foto KTP',
  SELFIE_KTP: 'Selfie dengan KTP',
  NPWP: 'NPWP',
  NIB: 'NIB',
  STORE_FRONT: 'Tampak depan usaha',
  PRODUCT_PHOTO: 'Foto produk / aktivitas usaha',
}

export const TURNOVER_LABEL: Record<string, string> = {
  UP_TO_5JT: 'Sampai Rp5 juta / bulan',
  '5JT_TO_50JT': 'Rp5 juta - Rp50 juta / bulan',
  '50JT_TO_167JT': 'Rp50 juta - Rp167 juta / bulan',
  '167JT_TO_1250JT': 'Rp167 juta - Rp1,25 miliar / bulan',
  '1250JT_TO_4170JT': 'Rp1,25 miliar - Rp4,17 miliar / bulan',
}

/** Nilai RevisionField di kontrak beserta labelnya (ONB-06). */
export const REVISION_FIELDS: { value: string; label: string; group: string }[] = [
  { value: 'owner.name', label: 'Nama sesuai KTP', group: 'Data pemilik' },
  { value: 'owner.nik', label: 'NIK', group: 'Data pemilik' },
  { value: 'owner.address', label: 'Alamat pemilik', group: 'Data pemilik' },
  { value: 'business.businessName', label: 'Nama usaha', group: 'Data usaha' },
  { value: 'business.displayNameQris', label: 'Nama tampilan QRIS', group: 'Data usaha' },
  { value: 'business.businessType', label: 'Jenis usaha', group: 'Data usaha' },
  { value: 'business.city', label: 'Kota/kabupaten', group: 'Data usaha' },
  { value: 'business.address', label: 'Alamat usaha', group: 'Data usaha' },
  { value: 'business.location', label: 'Titik lokasi', group: 'Data usaha' },
  { value: 'business.monthlyTurnover', label: 'Omzet per bulan', group: 'Data usaha' },
  { value: 'business.npwp', label: 'Nomor NPWP', group: 'Data usaha' },
  { value: 'business.nib', label: 'Nomor NIB', group: 'Data usaha' },
  { value: 'bankAccount.accountNumber', label: 'Nomor rekening', group: 'Rekening' },
  { value: 'bankAccount.accountHolderName', label: 'Nama pemilik rekening', group: 'Rekening' },
  ...(Object.keys(DOCUMENT_LABEL) as DocumentType[]).map((t) => ({
    value: `documents.${t}`,
    label: DOCUMENT_LABEL[t],
    group: 'Berkas',
  })),
]

export const revisionFieldLabel = (value: string) => REVISION_FIELDS.find((f) => f.value === value)?.label ?? value

/** Status login nasabah (SIM-03 v2.2) — terpisah dari status tiap rekening. */
export const NASABAH_LOGIN_STATUS = (isActive: boolean): { label: string; tone: Tone } =>
  isActive ? { label: 'Login aktif', tone: 'ok' } : { label: 'Login nonaktif', tone: 'err' }

export const OUTLET_STATUS: Record<OutletStatus, { label: string; tone: Tone }> = {
  ACTIVE: { label: 'Aktif', tone: 'ok' },
  INACTIVE: { label: 'Nonaktif', tone: 'err' },
}

export const OUTLET_CHANGE_LABEL: Record<OutletChangeType, string> = {
  CREATE: 'Outlet dibuat',
  UPDATE: 'Data diubah',
  CHANGE_ACCOUNT: 'Ganti rekening',
  DEACTIVATE: 'Dinonaktifkan',
  ACTIVATE: 'Diaktifkan',
}
