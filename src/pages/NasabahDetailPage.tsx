import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Badge, Empty, Field, KV, Loading, Modal, PageHeader, TextArea, UsedBy } from '../components/ui'
import { useApp } from '../context/AppContext'
import { api, ApiError, errorMessage } from '../lib/api'
import { dateOnly, dateTime, NASABAH_LOGIN_STATUS, rupiah, SIM_ACCOUNT_STATUS } from '../lib/format'
import type { Nasabah, SimAccount } from '../lib/types'
import { useAsync } from '../lib/useAsync'

type Dialog = 'login' | 'edit' | 'password' | 'addAccount' | null

/** Detail nasabah + daftar rekeningnya (SIM-02/03/06, M9) — hanya SUPER_ADMIN. */
export default function NasabahDetailPage() {
  const { userId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const { notify } = useApp()
  const [dialog, setDialog] = useState<Dialog>(null)
  const [busy, setBusy] = useState(false)
  // Ubah data
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [nik, setNik] = useState('')
  const [address, setAddress] = useState('')
  // Reset password
  const [password, setPassword] = useState('')
  // Tambah rekening
  const [accountNumber, setAccountNumber] = useState('')
  const [initialBalance, setInitialBalance] = useState('')
  const [accountError, setAccountError] = useState<Record<string, string>>({})

  const nasabah = useAsync(() => api.get<Nasabah>(`/backoffice/nasabah/${userId}`), [userId])
  const n = nasabah.data?.data

  // Datang dari tautan "Buka nasabah ini untuk menambah rekening" (NIK sudah terdaftar).
  useEffect(() => {
    if (params.get('addAccount') && n) {
      openAddAccount()
      const p = new URLSearchParams(params)
      p.delete('addAccount')
      setParams(p, { replace: true })
    }
  }, [params, n]) // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
      setDialog(null)
    } catch (err) {
      notify(errorMessage(err), true)
    } finally {
      setBusy(false)
    }
  }

  const openAddAccount = () => {
    setAccountNumber('')
    setInitialBalance('')
    setAccountError({})
    setDialog('addAccount')
  }

  const toggleLogin = () =>
    run(async () => {
      if (!n) return
      const { data } = await api.patch<Nasabah>(`/backoffice/nasabah/${userId}`, { isActive: !n.isActive })
      nasabah.setData({ data })
      notify(data.isActive ? 'Login nasabah diaktifkan.' : 'Login nasabah dinonaktifkan; sesi aktif diakhiri.')
    })

  const saveEdit = () =>
    run(async () => {
      if (!n) return
      const body: Record<string, string> = {}
      if (!locked && name.trim() && name.trim() !== n.name) body.name = name.trim()
      // NIK di respons termasking: kolom dikosongkan saat dialog dibuka, terisi = ganti NIK.
      if (!locked && nik) body.nik = nik
      if (address.trim() && address.trim() !== (n.address ?? '')) body.address = address.trim()
      if (phone.trim() && phone.trim() !== (n.phone ?? '')) body.phone = phone.trim()
      if (!Object.keys(body).length) return
      const { data } = await api.patch<Nasabah>(`/backoffice/nasabah/${userId}`, body)
      nasabah.setData({ data })
      notify('Data nasabah diperbarui.')
    })

  const resetPassword = () =>
    run(async () => {
      await api.post(`/backoffice/nasabah/${userId}/reset-password`, { newPassword: password })
      setPassword('')
      nasabah.reload()
      notify('Password direset. Nasabah wajib menggantinya saat login berikutnya.')
    })

  const addAccount = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setAccountError({})
    try {
      const { data } = await api.post<SimAccount>(`/backoffice/nasabah/${userId}/accounts`, {
        ...(accountNumber.trim() && { accountNumber: accountNumber.trim() }),
        ...(initialBalance.trim() && { initialBalance: Number(initialBalance) }),
      })
      notify(`Rekening ${data.accountNumber} a.n. ${data.holderName} ditambahkan.`)
      setDialog(null)
      nasabah.reload()
    } catch (err) {
      if (err instanceof ApiError && err.details.length) {
        setAccountError(Object.fromEntries(err.details.map((d) => [d.field, d.message])))
      } else if (err instanceof ApiError && err.code === 'ACCOUNT_NUMBER_ALREADY_USED') {
        setAccountError({ accountNumber: err.message })
      } else {
        notify(errorMessage(err), true)
      }
    } finally {
      setBusy(false)
    }
  }

  if (nasabah.error) return <div className="alert">{errorMessage(nasabah.error)}</div>
  if (!n) return <Loading />

  // Nama & NIK terkunci bila ada rekening yang sudah dipakai outlet merchant (BC-03).
  const locked = n.accounts.some((a) => a.usedBy.length > 0)
  const login = NASABAH_LOGIN_STATUS(n.isActive)
  const totalBalance = n.accounts.reduce((sum, a) => sum + a.balance, 0)

  return (
    <>
      <Link to="/nasabah" className="back">
        ← Nasabah & Rekening Simulasi
      </Link>
      <PageHeader
        title={n.name}
        subtitle={
          <>
            <span className="mono">{n.username}</span> · {n.accounts.length} rekening
          </>
        }
        actions={
          <>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => {
                setName(n.name)
                setPhone(n.phone ?? '')
                setNik('')
                setAddress(n.address ?? '')
                setDialog('edit')
              }}
            >
              Ubah data
            </button>
            <button className="btn btn-outline btn-sm" onClick={() => setDialog('password')}>
              Reset password
            </button>
            <button className={`btn btn-sm ${n.isActive ? 'btn-danger' : ''}`} onClick={() => setDialog('login')}>
              {n.isActive ? 'Nonaktifkan login' : 'Aktifkan login'}
            </button>
          </>
        }
      />

      <div className="grid-2">
        <div className="card">
          <div className="card-title">
            <h2>Data diri</h2>
          </div>
          <div className="kvs">
            <KV label="Nama sesuai KTP" value={n.name} />
            <KV label="NIK" value={n.nik ? <span className="mono">{n.nik}</span> : <span className="muted">Belum diisi</span>} />
            <KV label="Alamat KTP" value={n.address ?? <span className="muted">Belum diisi</span>} />
            <KV label="Nomor HP terdaftar" value={n.phone ?? <span className="muted">Belum diisi (cek HP saat pendaftaran dilewati)</span>} />
          </div>
        </div>
        <div className="card">
          <div className="card-title">
            <h2>Akun login</h2>
            <Badge tone={login.tone}>{login.label}</Badge>
          </div>
          <div className="kvs">
            <KV label="Username" value={<span className="mono">{n.username}</span>} />
            <KV label="Wajib ganti password" value={n.mustChangePassword ? 'Ya' : 'Tidak'} />
            <KV label="Login terakhir" value={dateTime(n.lastLoginAt)} />
            <KV label="Total saldo semua rekening" value={rupiah(totalBalance)} />
            <KV label="Terdaftar" value={dateTime(n.createdAt)} />
          </div>
        </div>
      </div>

      <div className="card table-wrap">
        <div className="card-title" style={{ padding: '16px 18px 4px' }}>
          <h2>Rekening</h2>
          <button className="btn btn-sm" onClick={openAddAccount}>
            Tambah rekening
          </button>
        </div>
        {!n.isActive && (
          <div className="alert" style={{ margin: '0 18px' }}>
            Login nasabah nonaktif: semua rekening di bawah tidak bisa dipakai onboarding dan tidak menerima settlement.
          </div>
        )}
        {!n.accounts.length ? (
          <Empty title="Belum ada rekening" hint="Tambahkan rekening agar bisa dipakai outlet merchant milik nasabah ini." />
        ) : (
          <table>
            <thead>
              <tr>
                <th>No. rekening</th>
                <th style={{ textAlign: 'right' }}>Saldo</th>
                <th>Status</th>
                <th>Dipakai outlet</th>
                <th>Dibuat</th>
              </tr>
            </thead>
            <tbody>
              {n.accounts.map((a) => (
                <tr key={a.id}>
                  <td className="mono">
                    <Link to={`/sim-accounts/${a.id}`}>{a.accountNumber}</Link>
                  </td>
                  <td className="nowrap" style={{ textAlign: 'right' }}>
                    {rupiah(a.balance)}
                  </td>
                  <td>
                    <Badge tone={SIM_ACCOUNT_STATUS[a.status].tone}>{SIM_ACCOUNT_STATUS[a.status].label}</Badge>
                  </td>
                  <td>
                    <UsedBy usedBy={a.usedBy} />
                  </td>
                  <td className="nowrap">{dateOnly(a.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {dialog === 'addAccount' && (
        <Modal title="Tambah rekening" onClose={() => setDialog(null)}>
          <form className="stack" onSubmit={addAccount}>
            <p className="muted">
              Rekening baru atas nama <b>{n.name}</b> dengan data KTP yang sama. Rekening bisa dipakai outlet merchant yang
              pemiliknya ber-NIK sama dengan nasabah ini.
            </p>
            <Field
              label="Nomor rekening (opsional)"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
              inputMode="numeric"
              pattern="[0-9]{10}"
              maxLength={10}
              placeholder="10 digit; kosongkan agar dibuat otomatis"
              error={accountError.accountNumber}
            />
            <Field
              label="Saldo awal (opsional)"
              type="number"
              min={0}
              step={1}
              value={initialBalance}
              onChange={(e) => setInitialBalance(e.target.value)}
              placeholder="0"
              error={accountError.initialBalance}
            />
            <button className="btn btn-block" disabled={busy}>
              {busy ? 'Menyimpan...' : 'Tambah rekening'}
            </button>
          </form>
        </Modal>
      )}

      {dialog === 'login' && (
        <Modal title={n.isActive ? 'Nonaktifkan login nasabah' : 'Aktifkan login nasabah'} onClose={() => setDialog(null)}>
          <p className="muted">
            {n.isActive
              ? 'Nasabah tidak bisa login dan sesi aktifnya langsung diakhiri. Semua rekeningnya tidak bisa dipakai onboarding dan settlement outlet yang memakainya dicatat gagal.'
              : 'Nasabah bisa login kembali. Rekening yang berstatus aktif kembali bisa dipakai dan menerima settlement.'}
          </p>
          <button className={`btn btn-block ${n.isActive ? 'btn-danger' : ''}`} disabled={busy} onClick={toggleLogin}>
            {busy ? 'Memproses...' : n.isActive ? 'Nonaktifkan login' : 'Aktifkan login'}
          </button>
        </Modal>
      )}

      {dialog === 'edit' && (
        <Modal title="Ubah data nasabah" onClose={() => setDialog(null)}>
          <Field
            label="Nama nasabah"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            disabled={locked}
            error={locked ? 'Tidak bisa diubah karena ada rekening yang dipakai outlet merchant' : undefined}
          />
          <Field
            label={n.nik ? `NIK baru (saat ini ${n.nik})` : 'NIK'}
            value={nik}
            onChange={(e) => setNik(e.target.value.replace(/\D/g, ''))}
            inputMode="numeric"
            pattern="[0-9]{16}"
            maxLength={16}
            placeholder={n.nik ? 'Kosongkan bila tidak diubah' : '16 digit sesuai KTP'}
            disabled={locked}
            error={
              locked
                ? 'Tidak bisa diubah karena ada rekening yang dipakai outlet merchant'
                : nik && nik.length !== 16
                  ? 'NIK harus 16 digit'
                  : undefined
            }
          />
          <TextArea label="Alamat sesuai KTP" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={500} />
          <Field
            label="Nomor HP terdaftar"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="numeric"
            pattern="08[0-9]{8,13}"
            placeholder="08xxxxxxxxxx"
          />
          <p className="muted" style={{ fontSize: 12.5 }}>
            Nama berlaku untuk semua rekening nasabah ini (nama pemegang rekening = nama nasabah).
          </p>
          <button className="btn btn-block" disabled={busy || !name.trim() || (nik !== '' && nik.length !== 16)} onClick={saveEdit}>
            {busy ? 'Menyimpan...' : 'Simpan'}
          </button>
        </Modal>
      )}

      {dialog === 'password' && (
        <Modal title="Reset password nasabah" onClose={() => setDialog(null)}>
          <p className="muted">Semua sesi nasabah diakhiri dan password ini wajib diganti saat login berikutnya.</p>
          <Field
            label="Password baru"
            type="text"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            placeholder="Minimal 8 karakter, huruf dan angka"
          />
          <button className="btn btn-block" disabled={busy || password.length < 8} onClick={resetPassword}>
            {busy ? 'Memproses...' : 'Reset password'}
          </button>
        </Modal>
      )}
    </>
  )
}
