import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { initials, ROLE_LABEL } from '../lib/format'
import type { Role } from '../lib/types'
import type { ReactNode } from 'react'

const NAV: { to: string; label: string; roles?: Role[] }[] = [
  { to: '/dashboard', label: 'Ringkasan' },
  { to: '/applications', label: 'Pengajuan Merchant' },
  { to: '/merchants', label: 'Daftar Merchant' },
  // PRD 3.14 / v2.2 — hanya SUPER_ADMIN (SIM-01..06, STL-05).
  { to: '/nasabah', label: 'Nasabah & Rekening Simulasi', roles: ['SUPER_ADMIN'] },
  { to: '/settlements', label: 'Settlement', roles: ['SUPER_ADMIN'] },
]

/** Halaman khusus SUPER_ADMIN; peran lain diarahkan ke ringkasan (API juga menolak 403). */
export function SuperAdminOnly({ children }: { children: ReactNode }) {
  const { user } = useApp()
  if (user && user.role !== 'SUPER_ADMIN') return <Navigate to="/dashboard" replace />
  return <>{children}</>
}

export function Logo({ big }: { big?: boolean }) {
  return (
    <div className={`logo${big ? ' big' : ''}`}>
      <span className="wm">wondr</span>
      <span className="pill">backoffice</span>
    </div>
  )
}

/** Halaman terproteksi: hanya VERIFIER / SUPER_ADMIN yang sudah masuk. */
export default function Layout() {
  const { user, booting, logout } = useApp()
  const navigate = useNavigate()
  const location = useLocation()

  if (booting) return <div className="center-page muted">Memuat sesi...</div>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />

  const onLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <Logo />
        <nav>
          {NAV.filter((n) => !n.roles || n.roles.includes(user.role)).map((n) => (
            <NavLink key={n.to} to={n.to} className="nav-link">
              {n.label}
            </NavLink>
          ))}
        </nav>
        <button className="nav-link" onClick={onLogout}>
          Keluar
        </button>
      </aside>

      <div className="main">
        <header className="topbar">
          <span className="grow" />
          <div className="user-chip">
            <span className="avatar">{initials(user.name)}</span>
            <span className="user-meta">
              <b>{user.name}</b>
              <small>{ROLE_LABEL[user.role]}</small>
            </span>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
