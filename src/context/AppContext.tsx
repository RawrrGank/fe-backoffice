import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, ApiError, request, SESSION_EXPIRED_EVENT, tokens } from '../lib/api'
import type { Role, TokenPair, UserProfile } from '../lib/types'

const BACKOFFICE_ROLES: Role[] = ['VERIFIER', 'SUPER_ADMIN']

interface Toast {
  text: string
  error?: boolean
}

interface AppState {
  user: UserProfile | null
  booting: boolean
  login: (identifier: string, password: string) => Promise<void>
  logout: () => Promise<void>
  toast: Toast | null
  notify: (text: string, error?: boolean) => void
}

const AppContext = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [booting, setBooting] = useState(Boolean(tokens.get()))
  const [toast, setToast] = useState<Toast | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const notify = useCallback((text: string, error = false) => {
    setToast({ text, error })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(null), 3500)
  }, [])

  // Pulihkan sesi dari token tersimpan.
  useEffect(() => {
    if (!tokens.get()) return
    api
      .get<UserProfile>('/auth/me')
      .then(({ data }) => (BACKOFFICE_ROLES.includes(data.role) ? setUser(data) : tokens.clear()))
      .catch(() => tokens.clear())
      .finally(() => setBooting(false))
  }, [])

  useEffect(() => {
    const onExpired = () => {
      setUser(null)
      notify('Sesi berakhir, silakan masuk kembali.', true)
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
  }, [notify])

  const logout = useCallback(async () => {
    const refreshToken = tokens.get()?.refreshToken
    if (refreshToken) await api.post('/auth/logout', { refreshToken }).catch(() => undefined)
    tokens.clear()
    setUser(null)
  }, [])

  const login = useCallback(async (identifier: string, password: string) => {
    const { data } = await request<{ user: UserProfile; tokens: TokenPair }>('/auth/login', {
      method: 'POST',
      body: { identifier, password },
      auth: false,
    })
    tokens.set(data.tokens)
    if (!BACKOFFICE_ROLES.includes(data.user.role)) {
      await api.post('/auth/logout', { refreshToken: data.tokens.refreshToken }).catch(() => undefined)
      tokens.clear()
      throw new ApiError(403, 'FORBIDDEN', 'Akun ini bukan akun backoffice (verifikator / super admin).')
    }
    setUser(data.user)
  }, [])

  const value = useMemo(() => ({ user, booting, login, logout, toast, notify }), [user, booting, login, logout, toast, notify])
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp harus dipakai di dalam AppProvider')
  return ctx
}
