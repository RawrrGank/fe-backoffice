import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, Empty, KV, Loading, Modal, PageHeader, Pagination, UsedBy } from '../components/ui'
import { useApp } from '../context/AppContext'
import { api, errorMessage } from '../lib/api'
import { dateTime, rupiah, SIM_ACCOUNT_STATUS, SIM_MUTATION_LABEL } from '../lib/format'
import type { SimAccount, SimMutation } from '../lib/types'
import { useAsync } from '../lib/useAsync'

/**
 * Detail satu rekening simulasi (SIM-02/03, M9) — hanya SUPER_ADMIN.
 * Data diri, login, dan password dikelola di level nasabah (/nasabah/:userId); di sini hanya status rekening & mutasi.
 */
export default function SimAccountDetailPage() {
  const { id = '' } = useParams()
  const { notify } = useApp()
  const [page, setPage] = useState(1)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  const account = useAsync(() => api.get<SimAccount>(`/backoffice/sim-accounts/${id}`), [id])
  const mutations = useAsync(
    () => api.get<SimMutation[]>(`/backoffice/sim-accounts/${id}/mutations`, { page, size: 20 }),
    [id, page],
  )

  const a = account.data?.data

  const toggleStatus = async () => {
    if (!a) return
    setBusy(true)
    try {
      const next = a.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
      const { data } = await api.patch<SimAccount>(`/backoffice/sim-accounts/${id}`, { status: next })
      account.setData({ data })
      notify(`Rekening kini ${SIM_ACCOUNT_STATUS[data.status].label.toLowerCase()}.`)
      setConfirming(false)
    } catch (err) {
      notify(errorMessage(err), true)
    } finally {
      setBusy(false)
    }
  }

  if (account.error) return <div className="alert">{errorMessage(account.error)}</div>
  if (!a) return <Loading />

  const deactivating = a.status === 'ACTIVE'

  return (
    <>
      <Link to={`/nasabah/${a.userId}`} className="back">
        ← {a.holderName}
      </Link>
      <PageHeader
        title={`Rekening ${a.accountNumber}`}
        subtitle={
          <>
            a.n. <Link to={`/nasabah/${a.userId}`}>{a.holderName}</Link>
          </>
        }
        actions={
          <button className={`btn btn-sm ${deactivating ? 'btn-danger' : ''}`} onClick={() => setConfirming(true)}>
            {deactivating ? 'Nonaktifkan rekening' : 'Aktifkan rekening'}
          </button>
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
            <KV label="Saldo" value={rupiah(a.balance)} />
            <KV label="Dibuat" value={dateTime(a.createdAt)} />
          </div>
        </div>
        <div className="card">
          <div className="card-title">
            <h2>Dipakai outlet</h2>
          </div>
          <UsedBy usedBy={a.usedBy} />
          <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
            Satu rekening hanya untuk satu merchant, tetapi boleh dipakai beberapa outlet merchant yang sama.
          </p>
        </div>
      </div>

      <div className="card table-wrap">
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
          <Empty title="Belum ada mutasi" hint="Dana settlement outlet akan tercatat di sini." />
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Jenis</th>
                  <th>Asal</th>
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
                    <td>
                      {m.merchantName ? (
                        <>
                          {m.merchantName}
                          {m.outletName && <div className="muted" style={{ fontSize: 12 }}>{m.outletName}</div>}
                        </>
                      ) : (
                        '-'
                      )}
                    </td>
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

      {confirming && (
        <Modal title={deactivating ? 'Nonaktifkan rekening' : 'Aktifkan rekening'} onClose={() => setConfirming(false)}>
          <p className="muted">
            {deactivating
              ? 'Hanya rekening ini yang nonaktif: tidak bisa dipakai onboarding atau dipilih outlet, dan settlement outlet yang memakainya dicatat gagal. Nasabah tetap bisa login.'
              : 'Rekening kembali bisa dipakai dan menerima settlement.'}
          </p>
          <button className={`btn btn-block ${deactivating ? 'btn-danger' : ''}`} disabled={busy} onClick={toggleStatus}>
            {busy ? 'Memproses...' : deactivating ? 'Nonaktifkan' : 'Aktifkan'}
          </button>
        </Modal>
      )}
    </>
  )
}
