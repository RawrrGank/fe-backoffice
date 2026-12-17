import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Badge, Empty, Loading, Modal, PageHeader, Pagination } from '../components/ui'
import { useApp } from '../context/AppContext'
import { api, errorMessage } from '../lib/api'
import { dateTime, rupiah, SETTLEMENT_STATUS } from '../lib/format'
import type { MerchantListItem, OutletRef, SettlementListItem, SettlementRunResult, SettlementStatus } from '../lib/types'
import { useAsync } from '../lib/useAsync'

const TABS: (SettlementStatus | '')[] = ['', 'SUCCESS', 'FAILED']

/** Settlement seluruh merchant + jalankan manual (STL-05) — hanya SUPER_ADMIN. */
export default function SettlementsPage() {
  const { notify } = useApp()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? ''
  const merchantId = params.get('merchantId') ?? ''
  const outletId = params.get('outletId') ?? ''
  const page = Number(params.get('page') ?? 1)
  const [running, setRunning] = useState(false)
  const [runTarget, setRunTarget] = useState('')
  const [busy, setBusy] = useState(false)

  const list = useAsync(
    () => api.get<SettlementListItem[]>('/backoffice/settlements', { status, merchantId, outletId, page, size: 20 }),
    [status, merchantId, outletId, page],
  )
  // Backoffice belum punya endpoint daftar outlet per merchant: pilihan outlet diambil dari settlement merchant terpilih.
  const outlets = useAsync<OutletRef[]>(async () => {
    if (!merchantId) return []
    const { data } = await api.get<SettlementListItem[]>('/backoffice/settlements', { merchantId, size: 100 })
    const byId = new Map<string, OutletRef>()
    for (const s of data) if (s.outlet) byId.set(s.outlet.id, s.outlet)
    return [...byId.values()].sort((a, b) => a.code.localeCompare(b.code))
  }, [merchantId])
  const merchants = useAsync(() => api.get<MerchantListItem[]>('/backoffice/merchants', { status: 'ACTIVE', size: 100 }), [])

  const setFilter = (next: Record<string, string>) => {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) {
      if (v) p.set(k, v)
      else p.delete(k)
    }
    setParams(p)
  }

  const run = async () => {
    setBusy(true)
    try {
      const { data } = await api.post<SettlementRunResult>('/backoffice/settlements/run', runTarget ? { merchantId: runTarget } : {})
      notify(
        `Diperiksa ${data.merchantsChecked} merchant${data.outletsChecked != null ? ` (${data.outletsChecked} outlet)` : ''}: ${data.succeeded} berhasil, ${data.failed} gagal, ${data.skipped} tanpa pembayaran baru.`,
        data.failed > 0,
      )
      setRunning(false)
      list.reload()
    } catch (err) {
      notify(errorMessage(err), true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Settlement"
        subtitle="Pencairan dana QRIS ke rekening simulasi wondr merchant. Diproses per outlet ke rekening yang terpasang di outlet, otomatis 5 kali sehari (08.00, 11.00, 14.00, 17.00, 20.00 WIB)."
        actions={
          <button className="btn" onClick={() => setRunning(true)}>
            Jalankan settlement sekarang
          </button>
        }
      />

      <div className="filters">
        <div className="tabs" role="group" aria-label="Status settlement">
          {TABS.map((s) => (
            <button key={s || 'all'} aria-pressed={status === s} onClick={() => setFilter({ status: s, page: '' })}>
              {s ? SETTLEMENT_STATUS[s].label : 'Semua'}
            </button>
          ))}
        </div>
        <select
          value={merchantId}
          onChange={(e) => setFilter({ merchantId: e.target.value, outletId: '', page: '' })}
          aria-label="Filter merchant"
        >
          <option value="">Semua merchant</option>
          {merchants.data?.data.map((m) => (
            <option key={m.id} value={m.id}>
              {m.businessName}
            </option>
          ))}
        </select>
        {merchantId && (
          <select value={outletId} onChange={(e) => setFilter({ outletId: e.target.value, page: '' })} aria-label="Filter outlet">
            <option value="">Semua outlet</option>
            {outlets.data?.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} ({o.code})
              </option>
            ))}
          </select>
        )}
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
          <Empty title="Belum ada settlement" hint="Settlement muncul setelah jadwal berikutnya (5 kali sehari) atau dijalankan manual." />
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>Diproses</th>
                  <th>Merchant</th>
                  <th>Outlet</th>
                  <th>Periode</th>
                  <th style={{ textAlign: 'right' }}>Trx</th>
                  <th style={{ textAlign: 'right' }}>Bruto</th>
                  <th style={{ textAlign: 'right' }}>MDR</th>
                  <th style={{ textAlign: 'right' }}>Bersih</th>
                  <th>Rekening tujuan</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {list.data.data.map((s) => (
                  <tr key={s.id}>
                    <td className="nowrap">{dateTime(s.createdAt)}</td>
                    <td>{s.merchantName}</td>
                    <td>
                      {s.outlet ? (
                        <>
                          {s.outlet.name}
                          <div className="muted mono">{s.outlet.code}</div>
                        </>
                      ) : (
                        <span className="muted">-</span>
                      )}
                    </td>
                    <td className="nowrap muted">
                      {dateTime(s.periodStart)} – {dateTime(s.periodEnd)}
                    </td>
                    <td style={{ textAlign: 'right' }}>{s.transactionCount}</td>
                    <td className="nowrap" style={{ textAlign: 'right' }}>
                      {rupiah(s.grossAmount)}
                    </td>
                    <td className="nowrap" style={{ textAlign: 'right' }}>
                      −{rupiah(s.mdrAmount)}
                    </td>
                    <td className="nowrap" style={{ textAlign: 'right' }}>
                      <b>{rupiah(s.netAmount)}</b>
                    </td>
                    <td className="nowrap">
                      <span className="mono">{s.accountNumberMasked ?? '-'}</span>
                      {s.accountHolderName && <div className="muted" style={{ fontSize: 12 }}>{s.accountHolderName}</div>}
                    </td>
                    <td>
                      <Badge tone={SETTLEMENT_STATUS[s.status].tone}>{SETTLEMENT_STATUS[s.status].label}</Badge>
                      {s.failureReason && <div className="muted" style={{ fontSize: 12 }}>{s.failureReason}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination meta={list.data.meta} onPage={(p) => setFilter({ page: String(p) })} />
          </>
        )}
      </div>

      {running && (
        <Modal title="Jalankan settlement sekarang" onClose={() => setRunning(false)}>
          <p className="muted">
            Untuk demo: semua pembayaran QRIS berhasil yang belum dicairkan langsung disettle per outlet (semua outlet merchant) tanpa menunggu jadwal berikutnya.
            Aman dijalankan berulang; pembayaran yang sudah dicairkan tidak dihitung lagi. Pemilik merchant menerima email laporan.
          </p>
          <label className="field">
            <span>Merchant</span>
            <select value={runTarget} onChange={(e) => setRunTarget(e.target.value)} style={{ width: '100%' }}>
              <option value="">Semua merchant aktif</option>
              {merchants.data?.data.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.businessName} ({m.merchantCode})
                </option>
              ))}
            </select>
          </label>
          <button className="btn btn-block" disabled={busy} onClick={run}>
            {busy ? 'Memproses...' : 'Jalankan'}
          </button>
        </Modal>
      )}
    </>
  )
}
