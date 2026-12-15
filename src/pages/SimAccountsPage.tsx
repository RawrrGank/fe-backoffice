import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Badge, Empty, Field, Loading, Modal, PageHeader, Pagination, TextArea } from '../components/ui'
import { useApp } from '../context/AppContext'
import { api, ApiError, errorMessage } from '../lib/api'
import { dateOnly, rupiah, SIM_ACCOUNT_STATUS } from '../lib/format'
import type { SimAccount, SimAccountListItem, SimAccountStatus } from '../lib/types'
import { useAsync } from '../lib/useAsync'

const TABS: (SimAccountStatus | '')[] = ['', 'ACTIVE', 'INACTIVE']

const EMPTY_FORM = { name: '', nik: '', address: '', username: '', password: '', phone: '', accountNumber: '', initialBalance: '' }

/** Rekening simulasi wondr (SIM-01/02) — hanya SUPER_ADMIN. */
export default function SimAccountsPage() {
  const { notify } = useApp()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? ''
  const q = params.get('q') ?? ''
  const page = Number(params.get('page') ?? 1)
  const [search, setSearch] = useState(q)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const list = useAsync(
    () => api.get<SimAccountListItem[]>('/backoffice/sim-accounts', { status, q, page, size: 20 }),
    [status, q, page],
  )

  const setFilter = (next: Record<string, string>) => {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) {
      if (v) p.set(k, v)
      else p.delete(k)
    }
    setParams(p)
  }

  const set = (k: keyof typeof EMPTY_FORM) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setFieldErrors({})
    try {
      const { data } = await api.post<SimAccount>('/backoffice/sim-accounts', {
        name: form.name.trim(),
        nik: form.nik.trim(),
        address: form.address.trim(),
        username: form.username.trim(),
        password: form.password,
        ...(form.phone.trim() && { phone: form.phone.trim() }),
        ...(form.accountNumber.trim() && { accountNumber: form.accountNumber.trim() }),
        ...(form.initialBalance.trim() && { initialBalance: Number(form.initialBalance) }),
      })
      notify(`Rekening ${data.accountNumber} a.n. ${data.holderName} dibuat.`)
      setCreating(false)
      setForm(EMPTY_FORM)
      navigate(`/sim-accounts/${data.id}`)
    } catch (err) {
      if (err instanceof ApiError && err.details.length) {
        setFieldErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])))
      } else if (err instanceof ApiError && err.code === 'USERNAME_ALREADY_USED') {
        setFieldErrors({ username: err.message })
      } else if (err instanceof ApiError && err.code === 'ACCOUNT_NUMBER_ALREADY_USED') {
        setFieldErrors({ accountNumber: err.message })
      } else if (err instanceof ApiError && err.code === 'NIK_ALREADY_USED') {
        setFieldErrors({ nik: err.message })
      } else {
        notify(errorMessage(err), true)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Rekening Simulasi"
        subtitle="Akun dan rekening nasabah wondr simulasi. Nomor rekening ini dipakai merchant sebagai rekening pencairan saat onboarding dan menerima dana settlement."
        actions={
          <button className="btn" onClick={() => setCreating(true)}>
            Tambah rekening
          </button>
        }
      />

      <div className="filters">
        <div className="tabs" role="group" aria-label="Status rekening">
          {TABS.map((s) => (
            <button key={s || 'all'} aria-pressed={status === s} onClick={() => setFilter({ status: s, page: '' })}>
              {s ? SIM_ACCOUNT_STATUS[s].label : 'Semua'}
            </button>
          ))}
        </div>
        <form
          className="row gap"
          onSubmit={(e) => {
            e.preventDefault()
            setFilter({ q: search.trim(), page: '' })
          }}
        >
          <input placeholder="Cari nama, username, nomor rekening, atau NIK" value={search} onChange={(e) => setSearch(e.target.value)} />
          <button className="btn btn-outline btn-sm" type="submit">
            Cari
          </button>
        </form>
      </div>

      <div className="card table-wrap">
        {list.error ? (
          <div className="alert" style={{ margin: 18 }}>
            {errorMessage(list.error)}
          </div>
        ) : list.loading && !list.data ? (
          <div style={{ padding: 18 }}>
            <Loading />
          </div>
        ) : !list.data?.data.length ? (
          <Empty title="Belum ada rekening simulasi" hint="Tambahkan rekening agar calon merchant bisa memakainya saat onboarding." />
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>No. rekening</th>
                  <th>Nama nasabah</th>
                  <th>NIK</th>
                  <th>Username</th>
                  <th>Dipakai merchant</th>
                  <th style={{ textAlign: 'right' }}>Saldo</th>
                  <th>Status</th>
                  <th>Dibuat</th>
                </tr>
              </thead>
              <tbody>
                {list.data.data.map((a) => (
                  <tr key={a.id}>
                    <td className="mono">
                      <Link to={`/sim-accounts/${a.id}`}>{a.accountNumber}</Link>
                    </td>
                    <td>{a.holderName}</td>
                    <td className="mono">{a.nik ?? <span className="muted">Belum diisi</span>}</td>
                    <td className="mono">{a.username}</td>
                    <td>{a.merchantName ?? <span className="muted">Belum</span>}</td>
                    <td className="nowrap" style={{ textAlign: 'right' }}>
                      {rupiah(a.balance)}
                    </td>
                    <td>
                      <Badge tone={SIM_ACCOUNT_STATUS[a.status].tone}>{SIM_ACCOUNT_STATUS[a.status].label}</Badge>
                    </td>
                    <td className="nowrap">{dateOnly(a.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination meta={list.data.meta} onPage={(p) => setFilter({ page: String(p) })} />
          </>
        )}
      </div>

      {creating && (
        <Modal title="Tambah akun & rekening nasabah" onClose={() => setCreating(false)}>
          <form className="stack" onSubmit={submit}>
            <p className="muted">
              Isi data sesuai KTP nasabah. Saat calon merchant memakai rekening ini di onboarding, nama, NIK, dan alamat pemilik
              terisi otomatis dari data ini. Nasabah wajib mengganti password awal saat pertama login di halaman nasabah wondr
              (simulator).
            </p>
            <Field
              label="Nama sesuai KTP"
              value={form.name}
              onChange={set('name')}
              required
              maxLength={100}
              error={fieldErrors.name}
            />
            <Field
              label="NIK"
              value={form.nik}
              onChange={(e) => setForm((f) => ({ ...f, nik: e.target.value.replace(/\D/g, '') }))}
              required
              inputMode="numeric"
              pattern="[0-9]{16}"
              maxLength={16}
              placeholder="16 digit sesuai KTP"
              error={fieldErrors.nik}
            />
            <TextArea
              label="Alamat sesuai KTP"
              value={form.address}
              onChange={set('address')}
              required
              maxLength={500}
              hint={fieldErrors.address}
            />
            <Field
              label="Username"
              value={form.username}
              onChange={set('username')}
              required
              placeholder="mis. budi.santoso"
              error={fieldErrors.username}
            />
            <Field
              label="Password awal"
              type="text"
              value={form.password}
              onChange={set('password')}
              required
              minLength={8}
              placeholder="Minimal 8 karakter, huruf dan angka"
              error={fieldErrors.password}
            />
            <Field
              label="Nomor HP terdaftar di rekening"
              value={form.phone}
              onChange={set('phone')}
              inputMode="numeric"
              pattern="08[0-9]{8,13}"
              placeholder="08xxxxxxxxxx — dicocokkan saat calon merchant mendaftar"
              error={fieldErrors.phone}
            />
            <Field
              label="Nomor rekening (opsional)"
              value={form.accountNumber}
              onChange={set('accountNumber')}
              inputMode="numeric"
              pattern="[0-9]{10}"
              placeholder="10 digit; kosongkan agar dibuat otomatis"
              error={fieldErrors.accountNumber}
            />
            <Field
              label="Saldo awal (opsional)"
              type="number"
              min={0}
              step={1}
              value={form.initialBalance}
              onChange={set('initialBalance')}
              placeholder="0"
              error={fieldErrors.initialBalance}
            />
            <button className="btn btn-block" disabled={busy}>
              {busy ? 'Menyimpan...' : 'Buat rekening'}
            </button>
          </form>
        </Modal>
      )}
    </>
  )
}
