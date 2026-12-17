import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Badge, Empty, Loading, Modal, PageHeader, Pagination, TextArea } from '../components/ui'
import { useApp } from '../context/AppContext'
import { api, errorMessage } from '../lib/api'
import { dateOnly, MERCHANT_STATUS } from '../lib/format'
import type { Merchant, MerchantListItem, MerchantStatus } from '../lib/types'
import { useAsync } from '../lib/useAsync'

const TABS: (MerchantStatus | '')[] = ['', 'ACTIVE', 'SUSPENDED']

export default function MerchantsPage() {
  const { notify } = useApp()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? ''
  const page = Number(params.get('page') ?? 1)
  const [target, setTarget] = useState<MerchantListItem | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const list = useAsync(() => api.get<MerchantListItem[]>('/backoffice/merchants', { status, page, size: 20 }), [status, page])

  const setFilter = (next: Record<string, string>) => {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) {
      if (v) p.set(k, v)
      else p.delete(k)
    }
    setParams(p)
  }

  const suspending = target?.status === 'ACTIVE'

  const submit = async () => {
    if (!target) return
    setBusy(true)
    try {
      const { data } = await api.patch<Merchant>(`/backoffice/merchants/${target.id}/status`, {
        status: suspending ? 'SUSPENDED' : 'ACTIVE',
        ...(reason.trim() && { reason: reason.trim() }),
      })
      notify(`${data.businessName} kini ${MERCHANT_STATUS[data.status].label.toLowerCase()}.`)
      setTarget(null)
      setReason('')
      list.reload()
    } catch (err) {
      notify(errorMessage(err), true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Daftar Merchant" subtitle="Merchant yang pengajuannya sudah disetujui." />

      <div className="filters">
        <div className="tabs" role="group" aria-label="Status merchant">
          {TABS.map((s) => (
            <button key={s || 'all'} aria-pressed={status === s} onClick={() => setFilter({ status: s, page: '' })}>
              {s ? MERCHANT_STATUS[s].label : 'Semua'}
            </button>
          ))}
        </div>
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
          <Empty title="Belum ada merchant" hint="Merchant muncul setelah pengajuannya disetujui." />
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama usaha</th>
                  <th>Status</th>
                  <th>Modul POS</th>
                  <th>Terdaftar</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.data.data.map((m) => (
                  <tr key={m.id}>
                    <td className="mono">{m.merchantCode}</td>
                    <td>
                      <Link to={`/merchants/${m.id}`}>{m.businessName}</Link>
                    </td>
                    <td>
                      <Badge tone={MERCHANT_STATUS[m.status].tone}>{MERCHANT_STATUS[m.status].label}</Badge>
                    </td>
                    <td>{m.posActive ? 'Aktif' : 'Tidak aktif'}</td>
                    <td className="nowrap">{dateOnly(m.createdAt)}</td>
                    <td className="nowrap" style={{ textAlign: 'right' }}>
                      <Link className="btn btn-outline btn-sm" to={`/merchants/${m.id}`} style={{ marginRight: 8 }}>
                        Outlet
                      </Link>
                      <button className={`btn btn-sm ${m.status === 'ACTIVE' ? 'btn-danger' : 'btn-outline'}`} onClick={() => setTarget(m)}>
                        {m.status === 'ACTIVE' ? 'Tangguhkan' : 'Aktifkan'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination meta={list.data.meta} onPage={(p) => setFilter({ page: String(p) })} />
          </>
        )}
      </div>

      {target && (
        <Modal title={suspending ? 'Tangguhkan merchant' : 'Aktifkan kembali merchant'} onClose={() => setTarget(null)}>
          <p className="muted">
            {suspending
              ? `${target.businessName} tidak dapat membuat QRIS dinamis atau bertransaksi di mode Kasir, dan semua sesi kasirnya diakhiri. Pembayaran ke QRIS statis tetap tercatat.`
              : `${target.businessName} dapat kembali memakai seluruh fitur.`}
          </p>
          <TextArea label="Alasan" value={reason} onChange={(e) => setReason(e.target.value)} hint="Dicatat di riwayat status merchant." maxLength={500} />
          <button className={`btn btn-block ${suspending ? 'btn-danger' : ''}`} disabled={busy || (suspending && !reason.trim())} onClick={submit}>
            {busy ? 'Memproses...' : suspending ? 'Tangguhkan merchant' : 'Aktifkan merchant'}
          </button>
        </Modal>
      )}
    </>
  )
}
