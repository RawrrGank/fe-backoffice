// Bentuk data mengikuti kontrak be-wondr-merchant (docs/openapi/components/schemas.yaml).

export type Role = 'OWNER' | 'CASHIER' | 'VERIFIER' | 'SUPER_ADMIN'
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
