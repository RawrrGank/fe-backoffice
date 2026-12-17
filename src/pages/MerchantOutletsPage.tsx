import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Badge, Empty, KV, Loading, PageHeader } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import { dateOnly, dateTime, MERCHANT_STATUS, OUTLET_STATUS } from '../lib/format'
import type { Merchant, OutletListItem, OutletStatus } from '../lib/types'
import { useAsync } from '../lib/useAsync'

const TABS: (OutletStatus | '')[] = ['', 'ACTIVE', 'INACTIVE']

/** Profil merchant + daftar outletnya (OUT-02, M9) — VERIFIER & SUPER_ADMIN. */
export default function MerchantOutletsPage() {
  const { merchantId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? ''

  const merchant = useAsync(() => api.get<Merchant>(`/backoffice/merchants/${merchantId}`), [merchantId])
  const outlets = useAsync(
    () => api.get<OutletListItem[]>(`/backoffice/merchants/${merchantId}/outlets`, { status }),
    [merchantId, status],
  )

  if (merchant.error) return <div className="alert">{errorMessage(merchant.error)}</div>
  const m = merchant.data?.data
  if (!m) return <Loading />

  const all = outlets.data?.data ?? []

  return (
    <>
      <Link to="/merchants" className="back">
        ← Daftar Merchant
      </Link>
      <PageHeader
        title={m.businessName}
        subtitle={
          <>
            <span className="mono">{m.merchantCode}</span> · MID <span className="mono">{m.mid}</span>{' '}
            <Badge tone={MERCHANT_STATUS[m.status].tone}>{MERCHANT_STATUS[m.status].label}</Badge>
          </>
        }
      />

      <div className="card">
        <div className="card-title">
          <h2>Profil merchant</h2>
        </div>
        <div className="grid-2">
          <div className="kvs">
            <KV label="Nama tampilan QRIS" value={m.displayNameQris} />
            <KV label="Kota" value={m.city} />
            <KV label="MCC" value={<span className="mono">{m.mcc}</span>} />
          </div>
          <div className="kvs">
            <KV label="Modul POS" value={m.posActive ? 'Aktif' : 'Tidak aktif'} />
            <KV label="Aktif sejak" value={dateTime(m.activatedAt)} />
            <KV label="Status merchant" value={MERCHANT_STATUS[m.status].label} />
          </div>
        </div>
        {m.status === 'SUSPENDED' && (
          <div className="alert">Merchant ditangguhkan: berlaku untuk semua outlet, terlepas dari status masing-masing outlet.</div>
        )}
      </div>

      <div className="filters">
        <div className="tabs" role="group" aria-label="Status outlet">
          {TABS.map((s) => (
            <button
              key={s || 'all'}
              aria-pressed={status === s}
              onClick={() => setParams(s ? { status: s } : {})}
            >
              {s ? OUTLET_STATUS[s].label : 'Semua'}
            </button>
          ))}
        </div>
      </div>

      <div className="card table-wrap">
        <div className="card-title" style={{ padding: '16px 18px 4px' }}>
          <h2>Outlet</h2>
          <span className="muted">{all.length} outlet · maks 10</span>
        </div>
        {outlets.error ? (
          <div className="alert" style={{ margin: 18 }}>
            {errorMessage(outlets.error)}
          </div>
        ) : outlets.loading && !outlets.data ? (
          <div style={{ padding: 18 }}>
            <Loading />
          </div>
        ) : !all.length ? (
          <Empty
            title="Belum ada outlet"
            hint={status ? 'Tidak ada outlet dengan status ini.' : 'Merchant lama mendapat outlet utama setelah backfill outlet dijalankan.'}
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama outlet</th>
                <th>Alamat</th>
                <th>NMID</th>
                <th>Rekening pencairan</th>
                <th style={{ textAlign: 'right' }}>Kasir</th>
                <th>Status</th>
                <th>Dibuat</th>
              </tr>
            </thead>
            <tbody>
              {all.map((o) => (
                <tr key={o.id}>
                  <td className="mono nowrap">
                    <Link to={`/merchants/${merchantId}/outlets/${o.id}`}>{o.code}</Link>
                  </td>
                  <td>
                    {o.name} {o.isPrimary && <Badge tone="info">Utama</Badge>}
                  </td>
                  <td>
                    {o.address}
                    {o.cityName && <div className="muted" style={{ fontSize: 12 }}>{o.cityName}</div>}
                  </td>
                  <td className="mono">{o.nmid}</td>
                  <td className="nowrap">
                    {o.settlementAccount ? (
                      <>
                        <span className="mono">{o.settlementAccount.accountNumberMasked}</span>
                        {o.settlementAccount.status === 'INACTIVE' && (
                          <>
                            {' '}
                            <Badge tone="err">Nonaktif</Badge>
                          </>
                        )}
                        <div className="muted" style={{ fontSize: 12 }}>{o.settlementAccount.holderName}</div>
                      </>
                    ) : (
                      <span className="muted">Belum ada</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'right' }}>{o.cashierCount}</td>
                  <td>
                    <Badge tone={OUTLET_STATUS[o.status].tone}>{OUTLET_STATUS[o.status].label}</Badge>
                  </td>
                  <td className="nowrap">{dateOnly(o.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
