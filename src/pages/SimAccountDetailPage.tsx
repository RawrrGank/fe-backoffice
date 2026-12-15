import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, Empty, Field, KV, Loading, Modal, PageHeader, Pagination, TextArea } from '../components/ui'
import { useApp } from '../context/AppContext'
import { api, errorMessage } from '../lib/api'
import { dateTime, MERCHANT_STATUS, rupiah, SIM_ACCOUNT_STATUS, SIM_MUTATION_LABEL } from '../lib/format'
import type { SimAccount, SimMutation } from '../lib/types'
import { useAsync } from '../lib/useAsync'

type Dialog = 'status' | 'edit' | 'password' | null

/** Detail rekening simulasi (SIM-02/03) — hanya SUPER_ADMIN. */
export default function SimAccountDetailPage() {
  const { id = '' } = useParams()
  const { notify } = useApp()
  const [page, setPage] = useState(1)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [nik, setNik] = useState('')
  const [address, setAddress] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  const account = useAsync(() => api.get<SimAccount>(`/backoffice/sim-accounts/${id}`), [id])
  const mutations = useAsync(
    () => api.get<SimMutation[]>(`/backoffice/sim-accounts/${id}/mutations`, { page, size: 20 }),
    [id, page],
  )

  const a = account.data?.data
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

  const toggleStatus = () =>
    run(async () => {
      const next = a?.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
      const { data } = await api.patch<SimAccount>(`/backoffice/sim-accounts/${id}`, { status: next })
      account.setData({ data })
      notify(`Rekening kini ${SIM_ACCOUNT_STATUS[data.status].label.toLowerCase()}.`)
    })

  const saveEdit = () =>
    run(async () => {
      if (!a) return
      const body: Record<string, string> = {}
      // Nama & NIK hanya bisa diubah selama rekening belum dipakai merchant (BC-03).
      if (!a.merchant && name.trim() !== a.holderName) body.name = name.trim()
      // NIK di respons termasking: kolom dikosongkan saat dialog dibuka, terisi = ganti NIK.
      if (!a.merchant && nik) body.nik = nik
      if (address.trim() && address.trim() !== (a.address ?? '')) body.address = address.trim()
      if (phone.trim() && phone.trim() !== (a.phone ?? '')) body.phone = phone.trim()
      if (!Object.keys(body).length) return
      const { data } = await api.patch<SimAccount>(`/backoffice/sim-accounts/${id}`, body)
      account.setData({ data })
      notify('Data nasabah diperbarui.')
    })

  const resetPassword = () =>
    run(async () => {
      await api.post(`/backoffice/sim-accounts/${id}/reset-password`, { newPassword: password })
      setPassword('')
      account.reload()
      notify('Password direset. Nasabah wajib menggantinya saat login berikutnya.')
    })

  if (account.error) return <div className="alert">{errorMessage(account.error)}</div>
  if (!a) return <Loading />

  const deactivating = a.status === 'ACTIVE'

  return (
    <>
      <Link to="/sim-accounts" className="back">
        ← Rekening Simulasi
      </Link>
      <PageHeader
        title={a.holderName}
        subtitle={<span className="mono">{a.accountNumber}</span>}
        actions={
          <>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => {
                setName(a.holderName)
                setPhone(a.phone ?? '')
                setNik('')
                setAddress(a.address ?? '')
                setDialog('edit')
              }}
            >
              Ubah data
            </button>
            <button className="btn btn-outline btn-sm" onClick={() => setDialog('password')}>
              Reset password
            </button>
            <button className={`btn btn-sm ${deactivating ? 'btn-danger' : ''}`} onClick={() => setDialog('status')}>
              {deactivating ? 'Nonaktifkan' : 'Aktifkan'}
            </button>
          </>
        }
      />

      <div className="grid-2">
        <div className="card">
          <div className="card-title">
            <h2>Rekening</h2>
            <Badge tone={SIM_ACCOUNT_STATUS[a.status].tone}>{SIM_ACCOUNT_STATUS[a.status].label}</Badge>
          </div>
          <div className="kvs">
            <KV label="Nomor rekening" value={<span className="mono">{a.accountNumber}</span>} />
            <KV label="Nama pemegang" value={a.holderName} />
            <KV label="NIK" value={a.nik ? <span className="mono">{a.nik}</span> : <span className="muted">Belum diisi</span>} />
            <KV label="Alamat KTP" value={a.address ?? <span className="muted">Belum diisi</span>} />
            <KV label="Saldo" value={rupiah(a.balance)} />
            <KV label="Dibuat" value={dateTime(a.createdAt)} />
          </div>
        </div>
        <div className="card">
          <div className="card-title">
            <h2>Akun nasabah & merchant</h2>
          </div>
          <div className="kvs">
            <KV label="Username login" value={<span className="mono">{a.username}</span>} />
            <KV label="Nomor HP terdaftar" value={a.phone ?? <span className="muted">Belum diisi (cek HP saat pendaftaran dilewati)</span>} />
            <KV label="Wajib ganti password" value={a.mustChangePassword ? 'Ya' : 'Tidak'} />
            <KV label="Login terakhir" value={dateTime(a.lastLoginAt)} />
            <KV
              label="Dipakai merchant"
              value={
                a.merchant ? (
                  <>
                    {a.merchant.businessName}
                    {a.merchant.merchantCode && <span className="muted"> ({a.merchant.merchantCode})</span>}{' '}
                    <Badge tone={MERCHANT_STATUS[a.merchant.status].tone}>{MERCHANT_STATUS[a.merchant.status].label}</Badge>
                  </>
                ) : (
                  'Belum'
                )
              }
            />
          </div>
        </div>
      </div>

      <div className="card table-wrap" style={{ marginTop: 16 }}>
        <div className="card-title" style={{ padding: '16px 18px 4px' }}>
          <h2>Mutasi rekening</h2>
        </div>
        {mutations.error ? (
          <div className="alert" style={{ margin: 18 }}>
            {errorMessage(mutations.error)}
          </div>
        ) : mutations.loading && !mutations.data ? (
          <div style={{ padding: 18 }}>
            <Loading />
          </div>
        ) : !mutations.data?.data.length ? (
          <Empty title="Belum ada mutasi" hint="Dana settlement merchant akan tercatat di sini." />
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Jenis</th>
                  <th>Keterangan</th>
                  <th style={{ textAlign: 'right' }}>Kredit</th>
                  <th style={{ textAlign: 'right' }}>Saldo</th>
                </tr>
              </thead>
              <tbody>
                {mutations.data.data.map((m) => (
                  <tr key={m.id}>
                    <td className="nowrap">{dateTime(m.createdAt)}</td>
                    <td>{SIM_MUTATION_LABEL[m.type]}</td>
                    <td>{m.description ?? '-'}</td>
                    <td className="nowrap" style={{ textAlign: 'right' }}>
                      +{rupiah(m.amount)}
                    </td>
                    <td className="nowrap" style={{ textAlign: 'right' }}>
                      {rupiah(m.balanceAfter)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination meta={mutations.data.meta} onPage={setPage} />
          </>
        )}
      </div>

      {dialog === 'status' && (
        <Modal title={deactivating ? 'Nonaktifkan rekening' : 'Aktifkan rekening'} onClose={() => setDialog(null)}>
          <p className="muted">
            {deactivating
              ? 'Rekening nonaktif tidak bisa dipakai onboarding, tidak menerima settlement (tercatat gagal), dan nasabah tidak bisa login. Sesi nasabah yang aktif langsung diakhiri.'
              : 'Rekening kembali bisa dipakai, menerima settlement, dan nasabah bisa login.'}
          </p>
          <button className={`btn btn-block ${deactivating ? 'btn-danger' : ''}`} disabled={busy} onClick={toggleStatus}>
            {busy ? 'Memproses...' : deactivating ? 'Nonaktifkan' : 'Aktifkan'}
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
            disabled={Boolean(a.merchant)}
            error={a.merchant ? 'Tidak bisa diubah karena rekening sudah dipakai merchant' : undefined}
          />
          <Field
            label={a.nik ? `NIK baru (saat ini ${a.nik})` : 'NIK'}
            value={nik}
            onChange={(e) => setNik(e.target.value.replace(/\D/g, ''))}
            inputMode="numeric"
            pattern="[0-9]{16}"
            maxLength={16}
            placeholder={a.nik ? 'Kosongkan bila tidak diubah' : '16 digit sesuai KTP'}
            disabled={Boolean(a.merchant)}
            error={
              a.merchant
                ? 'Tidak bisa diubah karena rekening sudah dipakai merchant'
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
