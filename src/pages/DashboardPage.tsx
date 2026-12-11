import { Link, useNavigate } from 'react-router-dom'
import { Badge, Empty, Loading, PageHeader } from '../components/ui'
import { useApp } from '../context/AppContext'
import { api, errorMessage } from '../lib/api'
import { APPLICATION_STATUS, dateTime } from '../lib/format'
import type { ApplicationListItem, ApplicationStatus, MerchantStatus } from '../lib/types'
import { useAsync } from '../lib/useAsync'

const count = async (path: string, status: string) => (await api.get(path, { status, size: 1 })).meta?.total ?? 0

const APP_KPIS: ApplicationStatus[] = ['SUBMITTED', 'IN_REVIEW', 'NEED_REVISION', 'APPROVED']

export default function DashboardPage() {
  const { user } = useApp()
  const navigate = useNavigate()

  const stats = useAsync(async () => {
    const [apps, merchants] = await Promise.all([
      Promise.all(APP_KPIS.map((s) => count('/backoffice/applications', s))),
      Promise.all((['ACTIVE', 'SUSPENDED'] as MerchantStatus[]).map((s) => count('/backoffice/merchants', s))),
    ])
    return { apps, merchants }
  })
  const queue = useAsync(() => api.get<ApplicationListItem[]>('/backoffice/applications', { status: 'SUBMITTED', size: 5 }))

  return (
    <>
      <PageHeader title={`Halo, ${user?.name.split(' ')[0]}`} subtitle="Ringkasan antrean verifikasi dan merchant." />

      {stats.error ? (
        <div className="alert">{errorMessage(stats.error)}</div>
      ) : (
        <div className="kpis">
          {APP_KPIS.map((s, i) => (
            <Link key={s} to={`/applications?status=${s}`} className={`kpi${i === 0 ? ' dark' : ''}`}>
              <span>{APPLICATION_STATUS[s].label}</span>
              <b>{stats.data ? stats.data.apps[i] : '-'}</b>
            </Link>
          ))}
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <div className="card-title">
            <h2>Merchant</h2>
            <Link to="/merchants">Lihat semua</Link>
          </div>
          <div className="kvs">
            <div className="kv">
              <span>Aktif</span>
              <b>{stats.data?.merchants[0] ?? '-'}</b>
            </div>
            <div className="kv">
              <span>Ditangguhkan</span>
              <b>{stats.data?.merchants[1] ?? '-'}</b>
            </div>
          </div>
        </div>
        <div className="card">
          <h2>Cara kerja verifikasi</h2>
          <ol className="muted" style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <li>Klaim pengajuan berstatus Menunggu Review.</li>
            <li>Periksa data dan tandai setiap berkas valid atau tidak valid.</li>
            <li>Setujui, minta revisi, atau tolak pengajuan.</li>
          </ol>
        </div>
      </div>

      <div className="card table-wrap">
        <div className="card-title" style={{ padding: '16px 18px 4px' }}>
          <h2>Antrean terbaru</h2>
          <Link to="/applications?status=SUBMITTED">Lihat antrean</Link>
        </div>
        {queue.loading && !queue.data ? (
          <div style={{ padding: 18 }}>
            <Loading />
          </div>
        ) : !queue.data?.data.length ? (
          <Empty title="Tidak ada pengajuan yang menunggu" hint="Pengajuan baru akan muncul di sini." />
        ) : (
          <table>
            <thead>
              <tr>
                <th>No. pengajuan</th>
                <th>Pemilik</th>
                <th>Usaha</th>
                <th>Dikirim</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {queue.data.data.map((a) => (
                <tr key={a.id} className="click" tabIndex={0} onClick={() => navigate(`/applications/${a.id}`)} onKeyDown={(e) => e.key === 'Enter' && navigate(`/applications/${a.id}`)}>
                  <td className="mono">{a.applicationNumber ?? '-'}</td>
                  <td>{a.ownerName ?? '-'}</td>
                  <td>{a.businessName ?? '-'}</td>
                  <td className="nowrap">{dateTime(a.submittedAt)}</td>
                  <td>
                    <Badge tone={APPLICATION_STATUS[a.status].tone}>{APPLICATION_STATUS[a.status].label}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
