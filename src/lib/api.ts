import type { PageMeta, TokenPair } from './types'

// Klien HTTP untuk be-wondr-merchant. Sukses: { data, meta? }; galat: { error: { code, message, details?, requestId } }.
const BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api').replace(/\/$/, '')
const TOKEN_KEY = 'wondr.backoffice.tokens'

export interface FieldError {
  field: string
  code: string
  message: string
}

export class ApiError extends Error {
  status: number
  code: string
  details: FieldError[]
  requestId?: string

  constructor(status: number, code: string, message: string, details: FieldError[] = [], requestId?: string) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
    this.requestId = requestId
  }
}

// ---------------- Token ----------------

export const tokens = {
  get(): TokenPair | null {
    try {
      return JSON.parse(localStorage.getItem(TOKEN_KEY) ?? 'null')
    } catch {
      return null
    }
  },
  set(pair: TokenPair) {
    localStorage.setItem(TOKEN_KEY, JSON.stringify(pair))
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY)
  },
}

/** Dipanggil saat sesi tidak bisa dipulihkan (refresh gagal) agar UI kembali ke login. */
export const SESSION_EXPIRED_EVENT = 'wondr:session-expired'

// ---------------- Request ----------------

type Query = Record<string, string | number | undefined | null>

interface RequestOptions {
  method?: string
  body?: unknown
  query?: Query
  auth?: boolean
}

const buildUrl = (path: string, query?: Query) => {
  const url = new URL(BASE_URL + path)
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))
  }
  return url.toString()
}

const send = async (path: string, { method = 'GET', body, query, auth = true }: RequestOptions) => {
  // Lewati halaman peringatan ngrok (ERR_NGROK_6024) yang menggantikan respons API saat backend diakses lewat ngrok gratis
  const headers: Record<string, string> = { 'ngrok-skip-browser-warning': 'true' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const access = tokens.get()?.accessToken
  if (auth && access) headers.Authorization = `Bearer ${access}`
  try {
    return await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Tidak dapat terhubung ke server. Pastikan backend berjalan.')
  }
}

const toError = async (res: Response) => {
  const payload = await res.json().catch(() => null)
  const e = payload?.error
  return new ApiError(
    res.status,
    e?.code ?? 'UNKNOWN',
    e?.message ?? `Permintaan gagal (${res.status})`,
    e?.details ?? [],
    e?.requestId,
  )
}

let refreshing: Promise<boolean> | null = null

/** Tukar refresh token (dirotasi backend). Satu proses refresh untuk banyak request bersamaan. */
const refreshSession = () => {
  refreshing ??= (async () => {
    const refreshToken = tokens.get()?.refreshToken
    if (!refreshToken) return false
    const res = await send('/auth/refresh', { method: 'POST', body: { refreshToken }, auth: false })
    if (!res.ok) return false
    tokens.set((await res.json()).data)
    return true
  })().finally(() => {
    refreshing = null
  })
  return refreshing
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<{ data: T; meta?: PageMeta }> {
  let res = await send(path, options)

  if (res.status === 401 && options.auth !== false && tokens.get()) {
    const err = await toError(res.clone())
    if (err.code === 'TOKEN_EXPIRED' && (await refreshSession())) {
      res = await send(path, options)
    } else if (err.code !== 'INVALID_CREDENTIALS') {
      tokens.clear()
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
    }
  }

  if (!res.ok) throw await toError(res)
  if (res.status === 204) return { data: null as T }
  return res.json()
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>(path, { query }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
}

/** Pesan ramah untuk ditampilkan; menyertakan rincian field bila ada. */
export const errorMessage = (err: unknown) => {
  if (!(err instanceof ApiError)) return 'Terjadi kesalahan. Silakan coba lagi.'
  if (!err.details.length) return err.message
  return `${err.message}: ${err.details.map((d) => d.message).join('; ')}`
}
