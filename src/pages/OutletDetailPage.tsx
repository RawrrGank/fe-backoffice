import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, Empty, KV, Loading, Modal, PageHeader, Pagination, TextArea } from '../components/ui'
import { useApp } from '../context/AppContext'
import { api, errorMessage } from '../lib/api'
import { dateTime, OUTLET_CHANGE_LABEL, OUTLET_STATUS } from '../lib/format'
import type { Merchant, Outlet, OutletHistoryItem } from '../lib/types'
import { useAsync } from '../lib/useAsync'

const FIELD_LABEL: Record<string, string> = {
  name: 'Nama',
  displayNameQris: 'Nama QRIS',
  address: 'Alamat',
  cityCode: 'Kota',
  location: 'Lokasi',
  settlementAccount: 'Rekening',
  status: 'Status',
  reason: 'Alasan',
}

const show = (v: unknown) => {
  if (v === null || v === undefined) return '-'
  if (typeof v === 'object') {
    const o = v as { lat?: number; lng?: number }
    return o.lat !== undefined ? `${o.lat}, ${o.lng}` : JSON.stringify(v)
  }
  return String(v)
}

/** Ringkas before/after riwayat menjadi "Field: lama → baru". */
function Diff({ h }: { h: OutletHistoryItem }) {
  const keys = [...new Set([...Object.keys(h.before ?? {}), ...Object.keys(h.after ?? {})])].filter((k) => k !== 'source')
  if (!keys.length) return <span className="muted">-</span>
  return (
    <div className="stack" style={{ gap: 2, fontSize: 12.5 }}>
      {keys.map((k) => (
        <span key={k}>
          <span className="muted">{FIELD_LABEL[k] ?? k}:</span>{' '}
          {h.before && k in h.before ? (
            <>
              {show(h.before[k])} → {show(h.after?.[k])}
            </>
          ) : (
            show(h.after?.[k])
          )}
        </span>
      ))}
    </div>
  )
}

/** Detail outlet merchant (OUT-02/08) + aktif/nonaktif oleh SUPER_ADMIN tanpa OTP. */
export default function OutletDetailPage() {
  const { merchantId = '', outletId = '' } = useParams()
  const { user, notify } = useApp()
  const isAdmin = user?.role === 'SUPER_ADMIN'
  const [page, setPage] = useState(1)
  const [confirming, setConfirming] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const base = `/backoffice/merchants/${merchantId}/outlets/${outletId}`
  const merchant = useAsync(() => api.get<Merchant>(`/backoffice/merchants/${merchantId}`), [merchantId])
  const outlet = useAsync(() => api.get<Outlet>(base), [base])
  const history = useAsync(() => api.get<OutletHistoryItem[]>(`${base}/history`, { page, size: 10 }), [base, page])

  const o = outlet.data?.data
  const deactivating = o?.status === 'ACTIVE'

  const submit = async () => {
    if (!o) return
    setBusy(true)
    try {
      const { data } = await api.patch<Outlet>(`${base}/status`, {
        status: deactivating ? 'INACTIVE' : 'ACTIVE',
        reason: reason.trim(),
      })
      outlet.setData({ data })
      notify(`Outlet ${data.name} kini ${OUTLET_STATUS[data.status].label.toLowerCase()}. Pemilik merchant diberi tahu.`)
      setConfirming(false)
      setReason('')
      setPage(1)
      history.reload()
    } catch (err) {
      notify(errorMessage(err), true)
    } finally {
      setBusy(false)
    }
  }

  if (outlet.error) return <div className="alert">{errorMessage(outlet.error)}</div>
  if (!o) return <Loading />

  const merchantName = merchant.data?.data.businessName ?? 'Merchant'

  return (
    <>
      <Link to={`/merchants/${merchantId}`} className="back">
        ← {merchantName}
      </Link>
      <PageHeader
        title={o.name}
        subtitle={
          <>
            <span className="mono">{o.code}</span> · {merchantName} {o.isPrimary && <Badge tone="info">Utama</Badge>}{' '}
            <Badge tone={OUTLET_STATUS[o.status].tone}>{OUTLET_STATUS[o.status].label}</Badge>
          </>
        }
        actions={
          isAdmin && (
            <button className={`btn btn-sm ${deactivating ? 'btn-danger' : ''}`} onClick={() => setConfirming(true)}>
              {deactivating ? 'Nonaktifkan outlet' : 'Aktifkan outlet'}
            </button>
          )
        }
      />

      <div className="grid-2">
        <div className="card">
          <div className="card-title">
            <h2>Data outlet</h2>
          </div>
          <div className="kvs">
            <KV label="Kode outlet" value={<span className="mono">{o.code}</span>} />
            <KV label="Nama tampilan QRIS" value={o.displayNameQris} />
            <KV label="NMID" value={<span className="mono">{o.nmid}</span>} />
            <KV label="Alamat" value={o.address} />
            <KV label="Kota" value={o.cityName ?? o.cityCode} />
            <KV
              label="Titik lokasi"
              value={
                o.location.lat != null && o.location.lng != null ? (
                  <a href={`https://www.google.com/maps?q=${o.location.lat},${o.location.lng}`} target="_blank" rel="noreferrer">
                    {o.location.lat}, {o.location.lng}
                  </a>
                ) : (
                  '-'
                )
              }
            />
            <KV label="Dibuat" value={dateTime(o.createdAt)} />
            <KV label="Diperbarui" value={dateTime(o.updatedAt)} />
          </div>
        </div>
        <div className="card">
          <div className="card-title">
            <h2>Rekening pencairan</h2>
          </div>
          {o.settlementAccount ? (
            <div className="kvs">
              <KV label="Nomor rekening" value={<span className="mono">{o.settlementAccount.accountNumberMasked}</span>} />
              <KV label="Pemegang" value={o.settlementAccount.holderName} />
              <KV
                label="Status rekening"
                value={
                  <Badge tone={o.settlementAccount.status === 'ACTIVE' ? 'ok' : 'err'}>
                    {o.settlementAccount.status === 'ACTIVE' ? 'Aktif' : 'Nonaktif'}
                  </Badge>
                }
              />
            </div>
          ) : (
            <p className="muted">Belum ada rekening pencairan.</p>
          )}
          {o.settlementAccount?.status === 'INACTIVE' && (
            <div className="alert">Rekening nonaktif: settlement outlet ini akan dicatat gagal sampai OWNER mengganti rekening.</div>
          )}
          <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
            Data outlet dan rekening hanya bisa diubah pemilik merchant dengan verifikasi OTP email.
          </p>
        </div>
      </div>

      <div className="card table-wrap">
        <div className="card-title" style={{ padding: '16px 18px 4px' }}>
          <h2>Kasir ({o.cashiers.length})</h2>
        </div>
        {!o.cashiers.length ? (
          <Empty title="Belum ada kasir" hint="Kasir ditempatkan pemilik merchant dari menu Kasir." />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>Username</th>
                <th>Status</th>
                <th>Login terakhir</th>
              </tr>
            </thead>
            <tbody>
              {o.cashiers.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td className="mono">{c.username}</td>
                  <td>
                    <Badge tone={c.active ? 'ok' : 'mut'}>{c.active ? 'Aktif' : 'Nonaktif'}</Badge>
                  </td>
                  <td className="nowrap">{dateTime(c.lastLoginAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card table-wrap">
        <div className="card-title" style={{ padding: '16px 18px 4px' }}>
          <h2>Riwayat perubahan</h2>
        </div>
        {history.error ? (
          <div className="alert" style={{ margin: 18 }}>
            {errorMessage(history.error)}
          </div>
        ) : history.loading && !history.data ? (
          <div style={{ padding: 18 }}>
            <Loading />
          </div>
        ) : !history.data?.data.length ? (
          <Empty title="Belum ada perubahan" />
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Perubahan</th>
                  <th>Rincian</th>
                  <th>Pelaku</th>
                  <th>Verifikasi</th>
                </tr>
              </thead>
              <tbody>
                {history.data.data.map((h) => (
                  <tr key={h.id}>
                    <td className="nowrap">{dateTime(h.createdAt)}</td>
                    <td>{OUTLET_CHANGE_LABEL[h.changeType]}</td>
                    <td>
                      <Diff h={h} />
                    </td>
                    <td>{h.actorName ?? '-'}</td>
                    <td>{h.otpVerifiedAt ? <Badge tone="ok">OTP pemilik</Badge> : <Badge tone="warn">Admin backoffice</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination meta={history.data.meta} onPage={setPage} />
          </>
        )}
      </div>

      {confirming && (
        <Modal title={deactivating ? 'Nonaktifkan outlet' : 'Aktifkan outlet'} onClose={() => setConfirming(false)}>
          <p className="muted">
            {deactivating
              ? 'Outlet tidak bisa membuat QRIS dinamis atau checkout POS, dan sesi kasir di outlet ini diakhiri. Pembayaran ke QRIS statis tetap dicatat dan disettle. Ditolak bila ini satu-satunya outlet aktif atau masih ada transaksi PENDING.'
              : 'Outlet kembali bisa bertransaksi dan kasirnya bisa login.'}{' '}
            Dilakukan tanpa OTP pemilik; pemilik merchant menerima email dan notifikasi.
          </p>
          <TextArea
            label="Alasan"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            hint="Wajib. Dicatat di riwayat outlet dan dikirim ke pemilik merchant."
          />
          <button className={`btn btn-block ${deactivating ? 'btn-danger' : ''}`} disabled={busy || !reason.trim()} onClick={submit}>
            {busy ? 'Memproses...' : deactivating ? 'Nonaktifkan outlet' : 'Aktifkan outlet'}
          </button>
        </Modal>
      )}
    </>
  )
}
