import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Badge, Empty, Field, Loading, Modal, PageHeader, Pagination, TextArea } from '../components/ui'
import { useApp } from '../context/AppContext'
import { api, ApiError, errorMessage } from '../lib/api'
import { dateOnly, NASABAH_LOGIN_STATUS } from '../lib/format'
import type { Nasabah, NasabahListItem } from '../lib/types'
import { useAsync } from '../lib/useAsync'

const TABS: { value: '' | 'true' | 'false'; label: string }[] = [
  { value: '', label: 'Semua' },
  { value: 'true', label: 'Login aktif' },
  { value: 'false', label: 'Login nonaktif' },
]

const EMPTY_FORM = { name: '', nik: '', address: '', username: '', password: '', phone: '', accountNumber: '', initialBalance: '' }

/** Nasabah & rekening simulasi wondr (SIM-01/02, M9) — satu baris per nasabah. Hanya SUPER_ADMIN. */
export default function NasabahListPage() {
  const { notify } = useApp()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const isActive = params.get('isActive') ?? ''
  const q = params.get('q') ?? ''
  const page = Number(params.get('page') ?? 1)
  const [search, setSearch] = useState(q)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  // NIK sudah terdaftar → tawarkan membuka nasabah tersebut untuk menambah rekening (SIM-06).
  const [existing, setExisting] = useState<NasabahListItem | null>(null)
  const [busy, setBusy] = useState(false)

  const list = useAsync(
    () => api.get<NasabahListItem[]>('/backoffice/nasabah', { isActive, q, page, size: 20 }),
    [isActive, q, page],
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

  const closeCreate = () => {
    setCreating(false)
    setFieldErrors({})
    setExisting(null)
  }

  const findByNik = async (nik: string) => {
    try {
      const { data } = await api.get<NasabahListItem[]>('/backoffice/nasabah', { q: nik, size: 1 })
      setExisting(data[0] ?? null)
    } catch {
      setExisting(null)
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setFieldErrors({})
    setExisting(null)
    try {
      const { data } = await api.post<Nasabah>('/backoffice/nasabah', {
        name: form.name.trim(),
        nik: form.nik.trim(),
        address: form.address.trim(),
        username: form.username.trim(),
        password: form.password,
        ...(form.phone.trim() && { phone: form.phone.trim() }),
        ...(form.accountNumber.trim() && { accountNumber: form.accountNumber.trim() }),
        ...(form.initialBalance.trim() && { initialBalance: Number(form.initialBalance) }),
      })
      const first = data.accounts[0]
      notify(`Nasabah ${data.name} dibuat${first ? ` dengan rekening ${first.accountNumber}` : ''}.`)
      closeCreate()
      setForm(EMPTY_FORM)
      navigate(`/nasabah/${data.userId}`)
    } catch (err) {
      if (err instanceof ApiError && err.details.length) {
        setFieldErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])))
      } else if (err instanceof ApiError && err.code === 'USERNAME_ALREADY_USED') {
        setFieldErrors({ username: err.message })
      } else if (err instanceof ApiError && err.code === 'ACCOUNT_NUMBER_ALREADY_USED') {
        setFieldErrors({ accountNumber: err.message })
      } else if (err instanceof ApiError && err.code === 'NIK_ALREADY_USED') {
        setFieldErrors({ nik: err.message })
        await findByNik(form.nik.trim())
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
        title="Nasabah & Rekening Simulasi"
        subtitle="Nasabah wondr simulasi beserta rekeningnya. Satu nasabah bisa punya banyak rekening; rekening dipakai outlet merchant sebagai rekening pencairan settlement."
        actions={
          <button className="btn" onClick={() => setCreating(true)}>
            Tambah nasabah
          </button>
        }
      />

      <div className="filters">
        <div className="tabs" role="group" aria-label="Status login nasabah">
          {TABS.map((t) => (
            <button key={t.value || 'all'} aria-pressed={isActive === t.value} onClick={() => setFilter({ isActive: t.value, page: '' })}>
              {t.label}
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
          <Empty title="Belum ada nasabah" hint="Tambahkan nasabah beserta rekening pertamanya agar calon merchant bisa memakainya saat onboarding." />
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>Nama nasabah</th>
                  <th>Username</th>
                  <th>NIK</th>
                  <th>Nomor HP</th>
                  <th style={{ textAlign: 'right' }}>Rekening</th>
                  <th>Status login</th>
                  <th>Dibuat</th>
                </tr>
              </thead>
              <tbody>
                {list.data.data.map((n) => {
                  const st = NASABAH_LOGIN_STATUS(n.isActive)
                  return (
                    <tr key={n.userId}>
                      <td>
                        <Link to={`/nasabah/${n.userId}`}>{n.name}</Link>
                      </td>
                      <td className="mono">{n.username}</td>
                      <td className="mono">{n.nik ?? <span className="muted">Belum diisi</span>}</td>
                      <td className="mono">{n.phone ?? <span className="muted">-</span>}</td>
                      <td style={{ textAlign: 'right' }}>{n.accountCount}</td>
                      <td>
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </td>
                      <td className="nowrap">{dateOnly(n.createdAt)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <Pagination meta={list.data.meta} onPage={(p) => setFilter({ page: String(p) })} />
          </>
        )}
      </div>

      {creating && (
        <Modal title="Tambah nasabah & rekening pertama" onClose={closeCreate}>
          <form className="stack" onSubmit={submit}>
            <p className="muted">
              Isi data sesuai KTP nasabah. Rekening pertama dibuat sekaligus; rekening berikutnya ditambahkan dari halaman detail
              nasabah. Nasabah wajib mengganti password awal saat pertama login di halaman nasabah wondr (simulator).
            </p>
            <Field label="Nama sesuai KTP" value={form.name} onChange={set('name')} required maxLength={100} error={fieldErrors.name} />
            <Field
              label="NIK"
              value={form.nik}
              onChange={(e) => {
                setExisting(null)
                setForm((f) => ({ ...f, nik: e.target.value.replace(/\D/g, '') }))
              }}
              required
              inputMode="numeric"
              pattern="[0-9]{16}"
              maxLength={16}
              placeholder="16 digit sesuai KTP"
              error={fieldErrors.nik}
            />
            {existing && (
              <div className="banner">
                <span>
                  NIK ini milik <b>{existing.name}</b> ({existing.accountCount} rekening).
                </span>
                <Link className="btn btn-outline btn-sm" to={`/nasabah/${existing.userId}?addAccount=1`}>
                  Buka nasabah ini untuk menambah rekening
                </Link>
              </div>
            )}
            <TextArea label="Alamat sesuai KTP" value={form.address} onChange={set('address')} required maxLength={500} hint={fieldErrors.address} />
            <Field label="Username" value={form.username} onChange={set('username')} required placeholder="mis. budi.santoso" error={fieldErrors.username} />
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
              label="Nomor HP terdaftar"
              value={form.phone}
              onChange={set('phone')}
              inputMode="numeric"
              pattern="08[0-9]{8,13}"
              placeholder="08xxxxxxxxxx — dicocokkan saat calon merchant mendaftar"
              error={fieldErrors.phone}
            />
            <Field
              label="Nomor rekening pertama (opsional)"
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
              {busy ? 'Menyimpan...' : 'Buat nasabah'}
            </button>
          </form>
        </Modal>
      )}
    </>
  )
}
