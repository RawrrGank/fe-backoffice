import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Logo } from '../components/Layout'
import { Field } from '../components/ui'
import { useApp } from '../context/AppContext'
import { errorMessage } from '../lib/api'

export default function LoginPage() {
  const { user, booting, login } = useApp()
  const location = useLocation()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (booting) return <div className="center-page muted">Memuat sesi...</div>
  if (user) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/dashboard'} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!identifier.trim() || !password) {
      setError('Email dan kata sandi wajib diisi.')
      return
    }
    setLoading(true)
    setError('')
    try {
      await login(identifier.trim(), password)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login">
      <section className="login-hero">
        <Logo big />
        <h2>Verifikasi merchant dalam satu dashboard</h2>
        <p>Tinjau pengajuan, periksa berkas KYC/KYB, dan kelola status merchant wondr.</p>
      </section>
      <form className="login-form" onSubmit={submit} noValidate>
        <div>
          <h1>Masuk Backoffice</h1>
          <p className="muted">Khusus akun verifikator dan super admin.</p>
        </div>
        <Field label="Email" type="email" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" />
        <Field label="Kata sandi" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}
        <button className="btn btn-block" type="submit" disabled={loading}>
          {loading ? 'Memproses...' : 'Masuk'}
        </button>
      </form>
    </div>
  )
}
