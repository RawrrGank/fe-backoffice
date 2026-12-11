import { useNavigate, useSearchParams } from 'react-router-dom'
import { Badge, Empty, Loading, PageHeader, Pagination } from '../components/ui'
import { useApp } from '../context/AppContext'
import { api, errorMessage } from '../lib/api'
import { APPLICATION_STATUS, dateOnly, dateTime } from '../lib/format'
import type { ApplicationListItem, ApplicationStatus } from '../lib/types'
import { useAsync } from '../lib/useAsync'

const TABS: (ApplicationStatus | '')[] = ['', 'SUBMITTED', 'IN_REVIEW', 'NEED_REVISION', 'APPROVED', 'REJECTED']

export default function ApplicationsPage() {
  const { user } = useApp()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? ''
  const dateFrom = params.get('dateFrom') ?? ''
  const dateTo = params.get('dateTo') ?? ''
  const page = Number(params.get('page') ?? 1)

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in patch)) next.delete('page')
    setParams(next)
  }

  const list = useAsync(
    () => api.get<ApplicationListItem[]>('/backoffice/applications', { status, dateFrom, dateTo, page, size: 20 }),
    [status, dateFrom, dateTo, page],
  )

  const open = (id: string) => navigate(`/applications/${id}`)

  return (
    <>
      <PageHeader title="Pengajuan Merchant" subtitle="Filter tanggal berdasarkan waktu pengajuan dikirim (WIB)." />

      <div className="filters">
        <div className="tabs" role="group" aria-label="Status">
          {TABS.map((s) => (
            <button key={s || 'all'} aria-pressed={status === s} onClick={() => update({ status: s })}>
              {s ? APPLICATION_STATUS[s].label : 'Semua'}
            </button>
          ))}
        </div>
        <label>
          Dari
          <input type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => update({ dateFrom: e.target.value })} />
        </label>
        <label>
          Sampai
          <input type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => update({ dateTo: e.target.value })} />
        </label>
        {(dateFrom || dateTo) && (
          <button className="link-btn" onClick={() => update({ dateFrom: '', dateTo: '' })}>
            Hapus filter tanggal
          </button>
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
          <Empty title="Tidak ada pengajuan" hint="Coba ubah filter status atau tanggal." />
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>No. pengajuan</th>
                  <th>Pemilik</th>
                  <th>Usaha</th>
                  <th>Dikirim</th>
                  <th>Status</th>
                  <th>Ditinjau oleh</th>
                </tr>
              </thead>
              <tbody>
                {list.data.data.map((a) => (
                  <tr key={a.id} className="click" tabIndex={0} onClick={() => open(a.id)} onKeyDown={(e) => e.key === 'Enter' && open(a.id)}>
                    <td className="mono">{a.applicationNumber ?? '-'}</td>
                    <td>{a.ownerName ?? '-'}</td>
                    <td>{a.businessName ?? '-'}</td>
                    <td className="nowrap">{dateTime(a.submittedAt)}</td>
                    <td>
                      <Badge tone={APPLICATION_STATUS[a.status].tone}>{APPLICATION_STATUS[a.status].label}</Badge>
                      {a.status === 'NEED_REVISION' && a.revisionDeadline && (
                        <small className="muted" style={{ display: 'block' }}>
                          Batas {dateOnly(a.revisionDeadline)}
                        </small>
                      )}
                    </td>
                    <td>{a.lockedBy ? (a.lockedBy === user?.id ? 'Anda' : 'Verifikator lain') : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination meta={list.data.meta} onPage={(p) => update({ page: String(p) })} />
          </>
        )}
      </div>
    </>
  )
}
