// Bentuk data mengikuti kontrak be-wondr-merchant (docs/openapi/components/schemas.yaml).

export type Role = 'OWNER' | 'CASHIER' | 'VERIFIER' | 'SUPER_ADMIN' | 'NASABAH'
export type ApplicationStatus = 'DRAFT' | 'SUBMITTED' | 'IN_REVIEW' | 'NEED_REVISION' | 'APPROVED' | 'REJECTED'
export type MerchantStatus = 'ACTIVE' | 'SUSPENDED'
export type DocumentType = 'KTP' | 'SELFIE_KTP' | 'NPWP' | 'NIB' | 'STORE_FRONT' | 'PRODUCT_PHOTO'
export type ReviewStatus = 'PENDING' | 'VALID' | 'INVALID'

export interface UserProfile {
  id: string
  role: Role
  merchantId: string | null
  name: string
  email: string | null
  phone: string | null
  username: string | null
  isVerified: boolean
  isActive: boolean
  mustChangePassword?: boolean
  lastLoginAt: string | null
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
  tokenType: 'Bearer'
  expiresIn: number
}

export interface PageMeta {
  page: number
  perPage: number
  total: number
  totalPages: number
}

export interface ApplicationListItem {
  id: string
  applicationNumber: string | null
  status: ApplicationStatus
  ownerName?: string
  businessName?: string
  submittedAt: string | null
  lockedBy: string | null
  revisionDeadline: string | null
}

export interface ApplicationDocument {
  id: string
  type: DocumentType
  fileName: string
  contentType: string
  sizeBytes: number
  uploadedAt: string
  reviewStatus: ReviewStatus
  reviewNote: string | null
}

export interface StatusEvent {
  status: ApplicationStatus
  at: string
  note: string | null
  actor: string | null
}

export interface Application {
  id: string
  status: ApplicationStatus
  applicationNumber: string | null
  owner: { name?: string; nik?: string; address?: string }
  business: {
    businessName?: string
    displayNameQris?: string
    businessType?: string
    city?: string
    address?: string
    location?: { lat: number; lng: number }
    monthlyTurnover?: string
    npwp: string | null
    nib: string | null
  }
  bankAccount: { accountNumber?: string; accountHolderName?: string }
  documents: ApplicationDocument[]
  consents: {
    agreeTerms: boolean
    agreeDataPrivacy: boolean
    termsVersion: string | null
    privacyVersion: string | null
    agreedAt: string | null
  }
  statusHistory: StatusEvent[]
  revisionFields: string[]
  revisionDeadline: string | null
  submittedAt: string | null
  decidedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface MerchantListItem {
  id: string
  merchantCode: string
  businessName: string
  status: MerchantStatus
  posActive: boolean
  createdAt: string
}

export interface Merchant extends MerchantListItem {
  displayNameQris: string
  mid: string
  nmid: string
  mcc: string
  bankAccountMasked: string
  accountHolderName: string
  city: string
  activatedAt: string | null
}

// ---------------- Rekening simulasi wondr & settlement (PRD 3.14, SUPER_ADMIN) ----------------

export type SimAccountStatus = 'ACTIVE' | 'INACTIVE'
export type SimMutationType = 'OPENING_BALANCE' | 'SETTLEMENT'
export type SettlementStatus = 'SUCCESS' | 'FAILED'

/** Outlet yang memakai rekening sebagai rekening pencairan (BC-45, M9). */
export interface SimAccountOutletUsage {
  merchantName: string
  outletName: string
  outletCode: string
}

/** Ringkasan outlet yang ditempelkan di item lain (settlement, dsb.). */
export interface OutletRef {
  id: string
  code: string
  name: string
}

// ---------------- Nasabah multi-rekening (M9, SIM-01..06) ----------------

export interface NasabahListItem {
  userId: string
  name: string
  username: string
  /** NIK termasking (BC-32) */
  nik: string | null
  phone: string | null
  /** Status login nasabah (SIM-03) */
  isActive: boolean
  accountCount: number
  createdAt: string
}

export interface NasabahAccountItem {
  id: string
  accountNumber: string
  balance: number
  status: SimAccountStatus
  usedBy: SimAccountOutletUsage[]
  createdAt: string
}

export interface Nasabah {
  userId: string
  /** Sekaligus nama pemegang semua rekeningnya */
  name: string
  username: string
  nik: string | null
  address: string | null
  phone: string | null
  isActive: boolean
  mustChangePassword: boolean
  lastLoginAt: string | null
  accounts: NasabahAccountItem[]
  createdAt: string
  updatedAt: string
}

export interface SimAccountListItem {
  id: string
  userId: string
  accountNumber: string
  holderName: string
  username: string
  phone: string | null
  /** NIK KTP termasking (BC-32); null = rekening lama tanpa data KTP */
  nik: string | null
  balance: number
  status: SimAccountStatus
  merchantName: string | null
  usedBy: SimAccountOutletUsage[]
  createdAt: string
}

export interface SimAccount {
  id: string
  userId: string
  accountNumber: string
  holderName: string
  username: string
  phone: string | null
  /** NIK KTP termasking (BC-32); null = rekening lama tanpa data KTP */
  nik: string | null
  /** Alamat sesuai KTP */
  address: string | null
  balance: number
  status: SimAccountStatus
  mustChangePassword: boolean
  merchant: { id: string; businessName: string; merchantCode: string | null; status: MerchantStatus } | null
  usedBy: SimAccountOutletUsage[]
  lastLoginAt: string | null
  createdAt: string
  updatedAt: string
}

export interface SimMutation {
  id: string
  type: SimMutationType
  amount: number
  balanceAfter: number
  description: string | null
  settlementId: string | null
  merchantName: string | null
  outletName: string | null
  periodStart: string | null
  periodEnd: string | null
  createdAt: string
}

export interface SettlementListItem {
  id: string
  merchantId: string
  merchantName: string
  status: SettlementStatus
  periodStart: string
  periodEnd: string
  transactionCount: number
  grossAmount: number
  mdrAmount: number
  netAmount: number
  accountNumberMasked: string | null
  accountHolderName: string | null
  failureReason: string | null
  createdAt: string
  /** Outlet sumber settlement (STL-02, M9); null = data lama sebelum backfill */
  outlet: OutletRef | null
}

export interface SettlementRunResult {
  merchantsChecked: number
  outletsChecked?: number
  succeeded: number
  failed: number
  skipped: number
  settlementIds: string[]
}

// ---------------- Outlet merchant (M9, OUT-02/06/08) ----------------

export type OutletStatus = 'ACTIVE' | 'INACTIVE'
export type OutletChangeType = 'CREATE' | 'UPDATE' | 'CHANGE_ACCOUNT' | 'DEACTIVATE' | 'ACTIVATE'

export interface OutletSettlementAccount {
  id: string
  /** Selalu termasking (BC-32/46) */
  accountNumberMasked: string | null
  holderName: string
  status: SimAccountStatus
}

export interface OutletListItem {
  id: string
  code: string
  name: string
  displayNameQris: string
  address: string
  cityCode: string
  cityName: string | null
  nmid: string
  status: OutletStatus
  isPrimary: boolean
  settlementAccount: OutletSettlementAccount | null
  cashierCount: number
  createdAt: string
}

export interface OutletCashier {
  id: string
  name: string
  username: string
  active: boolean
  lastLoginAt: string | null
}

export interface Outlet extends OutletListItem {
  location: { lat: number | null; lng: number | null }
  cityQrisLabel: string | null
  qrString: string | null
  cashiers: OutletCashier[]
  version: number
  updatedAt: string
}

export interface OutletHistoryItem {
  id: string
  changeType: OutletChangeType
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  actorName: string | null
  /** null = perubahan status oleh SUPER_ADMIN dari backoffice (tanpa OTP) */
  otpVerifiedAt: string | null
  createdAt: string
}
