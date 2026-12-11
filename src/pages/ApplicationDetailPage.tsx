import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, Empty, KV, Loading, Modal, PageHeader, TextArea } from '../components/ui'
import { useApp } from '../context/AppContext'
import { api, ApiError, errorMessage } from '../lib/api'
import {
  APPLICATION_STATUS,
  dateOnly,
  dateTime,
  DOCUMENT_LABEL,
  fileSize,
  REVIEW_STATUS,
  REVISION_FIELDS,
  revisionFieldLabel,
  TURNOVER_LABEL,
} from '../lib/format'
import type { Application, ApplicationDocument } from '../lib/types'
import { useAsync } from '../lib/useAsync'

type ReviewMode = 'none' | 'mine' | 'other'
type Dialog = { kind: 'invalid'; doc: ApplicationDocument } | { kind: 'approve' } | { kind: 'reject' } | { kind: 'revision' } | null

const ACTOR_LABEL: Record<string, string> = {
  SYSTEM: 'Sistem',
  OWNER: 'Pemilik',
  VERIFIER: 'Verifikator',
  SUPER_ADMIN: 'Super Admin',
}

export default function ApplicationDetailPage() {
  const { id = '' } = useParams()
  const { notify } = useApp()
  const app = useAsync(() => api.get<Application>(`/backoffice/applications/${id}`).then((r) => r.data), [id])
  const [mode, setMode] = useState<ReviewMode>('none')
  const [dialog, setDialog] = useState<Dialog>(null)
  const [busy, setBusy] = useState(false)

  const data = app.data
  const status = data?.status

  // Pengajuan IN_REVIEW: klaim bersifat idempoten untuk pengklaim yang sama dan 403 untuk verifikator lain,
  // sehingga dipakai untuk mengetahui apakah pengajuan ini sedang Anda tinjau.
  useEffect(() => {
    if (status !== 'IN_REVIEW') {
      setMode('none')
      return
    }
    api
      .post(`/backoffice/applications/${id}/claim`)
      .then(() => setMode('mine'))
      .catch((e) => setMode(e instanceof ApiError && e.code === 'APPLICATION_LOCKED_BY_OTHER' ? 'other' : 'none'))
  }, [id, status])

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true)
    try {
      await action()
      notify(success)
      setDialog(null)
      app.reload()
      return true
    } catch (err) {
      notify(errorMessage(err), true)
      return false
    } finally {
      setBusy(false)
    }
  }

  const claim = () => run(() => api.post(`/backoffice/applications/${id}/claim`), 'Pengajuan berhasil diklaim.')

  const review = (doc: ApplicationDocument, reviewStatus: 'VALID' | 'INVALID', note?: string) =>
    run(
      () => api.patch(`/backoffice/applications/${id}/documents/${doc.id}/review`, { reviewStatus, ...(note && { note }) }),
      `${DOCUMENT_LABEL[doc.type]} ditandai ${reviewStatus === 'VALID' ? 'valid' : 'tidak valid'}.`,
    )

  const decide = (body: Record<string, unknown>, success: string) =>
    run(() => api.post(`/backoffice/applications/${id}/decision`, body), success)

  const openDocument = async (doc: ApplicationDocument) => {
    const tab = window.open('', '_blank')
    try {
      const { data: signed } = await api.get<{ url: string }>(`/backoffice/applications/${id}/documents/${doc.id}/signed-url`)
      if (tab) tab.location.href = signed.url
      else window.location.assign(signed.url)
    } catch (err) {
      tab?.close()
      notify(errorMessage(err), true)
    }
  }

  if (app.loading && !data) return <Loading />
  if (app.error || !data) {
    return (
      <div className="card">
        <Empty
          title={app.error instanceof ApiError && app.error.status === 404 ? 'Pengajuan tidak ditemukan' : 'Gagal memuat pengajuan'}
          hint={app.error ? errorMessage(app.error) : undefined}
        />
        <Link to="/applications">Kembali ke daftar pengajuan</Link>
      </div>
    )
  }

  const st = APPLICATION_STATUS[data.status]
  const canReview = data.status === 'IN_REVIEW' && mode === 'mine'
  const pendingDocs = data.documents.filter((d) => d.reviewStatus === 'PENDING').length
  const invalidDocs = data.documents.filter((d) => d.reviewStatus === 'INVALID').length
  const { business: b, owner: o, bankAccount: bank } = data

  return (
    <>
      <Link to="/applications" className="back">
        Kembali ke daftar pengajuan
      </Link>
      <PageHeader
        title={b.businessName ?? 'Pengajuan Merchant'}
        subtitle={
          <span className="row gap wrap">
            <span className="mono">{data.applicationNumber ?? 'Belum bernomor'}</span>
            <Badge tone={st.tone}>{st.label}</Badge>
          </span>
        }
      />

      {data.status === 'SUBMITTED' && (
        <div className="banner info">
          <span>Pengajuan menunggu ditinjau. Klaim agar verifikator lain tidak menggarapnya bersamaan.</span>
          <button className="btn btn-sm" disabled={busy} onClick={claim}>
            Klaim untuk ditinjau
          </button>
        </div>
      )}
      {data.status === 'IN_REVIEW' && mode === 'mine' && (
        <div className="banner info">
          <span>Anda sedang meninjau pengajuan ini. Tinjau semua berkas sebelum memberi keputusan.</span>
        </div>
      )}
      {data.status === 'IN_REVIEW' && mode === 'other' && (
        <div className="banner">
          <span>Pengajuan ini sedang ditinjau verifikator lain. Anda hanya dapat melihat datanya.</span>
        </div>
      )}
      {data.status === 'NEED_REVISION' && (
        <div className="banner">
          <span>
            Menunggu revisi pemohon hingga {dateTime(data.revisionDeadline)}. Bagian yang diminta:{' '}
            {data.revisionFields.map(revisionFieldLabel).join(', ')}.
          </span>
        </div>
      )}

      <div className="detail-layout">
        <div className="stack">
          <div className="card">
            <h2>Data pemilik</h2>
            <div className="kvs">
              <KV label="Nama sesuai KTP" value={o.name} />
              <KV label="NIK" value={<span className="mono">{o.nik ?? '-'}</span>} />
              <KV label="Alamat" value={o.address} />
            </div>
          </div>

          <div className="card">
            <h2>Data usaha</h2>
            <div className="kvs">
              <KV label="Nama usaha" value={b.businessName} />
              <KV label="Nama tampilan QRIS" value={b.displayNameQris} />
              <KV label="Jenis usaha" value={b.businessType} />
              <KV label="Kota/kabupaten" value={b.city} />
              <KV label="Alamat usaha" value={b.address} />
              <KV
                label="Titik lokasi"
                value={
                  b.location ? (
                    <a href={`https://www.google.com/maps?q=${b.location.lat},${b.location.lng}`} target="_blank" rel="noreferrer">
                      {b.location.lat}, {b.location.lng}
                    </a>
                  ) : (
                    '-'
                  )
                }
              />
              <KV label="Omzet per bulan" value={b.monthlyTurnover ? (TURNOVER_LABEL[b.monthlyTurnover] ?? b.monthlyTurnover) : '-'} />
              <KV label="NPWP" value={b.npwp ?? 'Tidak diisi'} />
              <KV label="NIB" value={b.nib ?? 'Tidak diisi'} />
            </div>
          </div>

          <div className="card">
            <h2>Rekening pencairan</h2>
            <div className="kvs">
              <KV label="Nomor rekening BNI" value={<span className="mono">{bank.accountNumber ?? '-'}</span>} />
              <KV label="Nama pemilik rekening" value={bank.accountHolderName} />
            </div>
          </div>

          <div className="card">
            <div className="card-title">
              <h2>Berkas KYC / KYB</h2>
              {canReview && <span className="muted">{pendingDocs} belum ditinjau</span>}
            </div>
            {!data.documents.length ? (
              <Empty title="Belum ada berkas" />
            ) : (
              <div>
                {data.documents.map((doc) => (
                  <div className="doc" key={doc.id}>
                    <div className="doc-main">
                      <b>{DOCUMENT_LABEL[doc.type]}</b>
                      <small>
                        {doc.fileName} - {fileSize(doc.sizeBytes)} - diunggah {dateTime(doc.uploadedAt)}
                      </small>
                      {doc.reviewNote && <span className="doc-note">Catatan: {doc.reviewNote}</span>}
                    </div>
                    <Badge tone={REVIEW_STATUS[doc.reviewStatus].tone}>{REVIEW_STATUS[doc.reviewStatus].label}</Badge>
                    <button className="btn btn-outline btn-sm" onClick={() => openDocument(doc)}>
                      Lihat
                    </button>
                    {canReview && (
                      <>
                        <button className="btn btn-sm" disabled={busy || doc.reviewStatus === 'VALID'} onClick={() => review(doc, 'VALID')}>
                          Valid
                        </button>
                        <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => setDialog({ kind: 'invalid', doc })}>
                          Tidak valid
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="stack">
          {canReview && (
            <div className="card">
              <h2>Keputusan</h2>
              {pendingDocs > 0 && <p className="muted">Tinjau {pendingDocs} berkas tersisa sebelum menyetujui.</p>}
              {pendingDocs === 0 && invalidDocs > 0 && <p className="muted">Ada berkas tidak valid: minta revisi atau tolak.</p>}
              <div className="actions">
                <button className="btn btn-block" disabled={busy || pendingDocs > 0 || invalidDocs > 0} onClick={() => setDialog({ kind: 'approve' })}>
                  Setujui pengajuan
                </button>
                <button className="btn btn-outline btn-block" disabled={busy} onClick={() => setDialog({ kind: 'revision' })}>
                  Minta revisi
                </button>
                <button className="btn btn-danger btn-block" disabled={busy} onClick={() => setDialog({ kind: 'reject' })}>
                  Tolak pengajuan
                </button>
              </div>
            </div>
          )}

          <div className="card">
            <h2>Linimasa status</h2>
            <ul className="timeline">
              {data.statusHistory.map((h, i) => (
                <li key={`${h.status}-${h.at}-${i}`}>
                  <b>{APPLICATION_STATUS[h.status].label}</b>
                  <small>
                    {dateTime(h.at)}
                    {h.actor ? ` - ${ACTOR_LABEL[h.actor] ?? h.actor}` : ''}
                  </small>
                  {h.note && <p>{h.note}</p>}
                </li>
              ))}
            </ul>
          </div>

          <div className="card">
            <h2>Persetujuan pemohon</h2>
            <div className="kvs">
              <KV label="Syarat & ketentuan" value={data.consents.agreeTerms ? `Disetujui (${data.consents.termsVersion ?? '-'})` : 'Belum'} />
              <KV
                label="Pengolahan data pribadi"
                value={data.consents.agreeDataPrivacy ? `Disetujui (${data.consents.privacyVersion ?? '-'})` : 'Belum'}
              />
              <KV label="Waktu persetujuan" value={dateTime(data.consents.agreedAt)} />
              <KV label="Dibuat" value={dateOnly(data.createdAt)} />
            </div>
          </div>
        </div>
      </div>

      {dialog?.kind === 'invalid' && (
        <InvalidDocumentDialog
          doc={dialog.doc}
          busy={busy}
          onClose={() => setDialog(null)}
          onSubmit={(note) => review(dialog.doc, 'INVALID', note)}
        />
      )}
      {dialog?.kind === 'approve' && (
        <ApproveDialog busy={busy} onClose={() => setDialog(null)} onSubmit={(note) => decide({ decision: 'APPROVE', ...(note && { note }) }, 'Pengajuan disetujui. Merchant kini aktif.')} />
      )}
      {dialog?.kind === 'reject' && (
        <RejectDialog
          busy={busy}
          onClose={() => setDialog(null)}
          onSubmit={(rejectionReason, note) => decide({ decision: 'REJECT', rejectionReason, ...(note && { note }) }, 'Pengajuan ditolak.')}
        />
      )}
      {dialog?.kind === 'revision' && (
        <RevisionDialog
          app={data}
          busy={busy}
          onClose={() => setDialog(null)}
          onSubmit={(revisionFields, revisionDeadlineDays, note) =>
            decide({ decision: 'REQUEST_REVISION', revisionFields, revisionDeadlineDays, ...(note && { note }) }, 'Permintaan revisi dikirim ke pemohon.')
          }
        />
      )}
    </>
  )
}

// ---------------- Dialog ----------------

interface DialogProps {
  busy: boolean
  onClose: () => void
}

function InvalidDocumentDialog({ doc, busy, onClose, onSubmit }: DialogProps & { doc: ApplicationDocument; onSubmit: (note: string) => void }) {
  const [note, setNote] = useState('')
  return (
    <Modal title={`${DOCUMENT_LABEL[doc.type]} tidak valid`} onClose={onClose}>
      <TextArea label="Catatan untuk pemohon" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: foto buram, NIK tidak terbaca" maxLength={1000} />
      <button className="btn btn-danger btn-block" disabled={busy || !note.trim()} onClick={() => onSubmit(note.trim())}>
        Tandai tidak valid
      </button>
    </Modal>
  )
}

function ApproveDialog({ busy, onClose, onSubmit }: DialogProps & { onSubmit: (note: string) => void }) {
  const [note, setNote] = useState('')
  return (
    <Modal title="Setujui pengajuan" onClose={onClose}>
      <p className="muted">
        Merchant akan langsung aktif. Sistem membuat kode merchant, MID, NMID, dan QRIS statis secara otomatis. Keputusan ini final.
      </p>
      <TextArea label="Catatan (opsional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
      <button className="btn btn-block" disabled={busy} onClick={() => onSubmit(note.trim())}>
        {busy ? 'Memproses...' : 'Setujui dan aktifkan merchant'}
      </button>
    </Modal>
  )
}

function RejectDialog({ busy, onClose, onSubmit }: DialogProps & { onSubmit: (reason: string, note: string) => void }) {
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  return (
    <Modal title="Tolak pengajuan" onClose={onClose}>
      <p className="muted">Pemohon baru dapat mengajukan ulang 30 hari setelah penolakan. Keputusan ini final.</p>
      <TextArea label="Alasan penolakan" value={reason} onChange={(e) => setReason(e.target.value)} hint="Ditampilkan kepada pemohon." maxLength={1000} />
      <TextArea label="Catatan tambahan (opsional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
      <button className="btn btn-danger btn-block" disabled={busy || !reason.trim()} onClick={() => onSubmit(reason.trim(), note.trim())}>
        Tolak pengajuan
      </button>
    </Modal>
  )
}

function RevisionDialog({
  app,
  busy,
  onClose,
  onSubmit,
}: DialogProps & { app: Application; onSubmit: (fields: string[], days: number, note: string) => void }) {
  // Berkas yang ditandai tidak valid otomatis dipilih.
  const [fields, setFields] = useState<string[]>(() =>
    app.documents.filter((d) => d.reviewStatus === 'INVALID').map((d) => `documents.${d.type}`),
  )
  const [days, setDays] = useState(14)
  const [note, setNote] = useState('')
  const toggle = (value: string) => setFields((f) => (f.includes(value) ? f.filter((x) => x !== value) : [...f, value]))
  const groups = [...new Set(REVISION_FIELDS.map((f) => f.group))]

  return (
    <Modal title="Minta revisi" onClose={onClose}>
      <p className="muted">Pemohon hanya dapat mengubah bagian yang dipilih. Lewat batas waktu, pengajuan otomatis ditolak.</p>
      {groups.map((g) => (
        <div key={g} className="field">
          <span>{g}</span>
          <div className="check-grid">
            {REVISION_FIELDS.filter((f) => f.group === g).map((f) => (
              <label key={f.value} className="check">
                <input type="checkbox" checked={fields.includes(f.value)} onChange={() => toggle(f.value)} />
                {f.label}
              </label>
            ))}
          </div>
        </div>
      ))}
      <label className="field">
        <span>Batas waktu revisi (hari)</span>
        <input type="number" min={1} max={30} value={days} onChange={(e) => setDays(Math.min(30, Math.max(1, Number(e.target.value) || 1)))} />
      </label>
      <TextArea label="Catatan untuk pemohon" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
      <button className="btn btn-block" disabled={busy || !fields.length} onClick={() => onSubmit(fields, days, note.trim())}>
        Kirim permintaan revisi
      </button>
    </Modal>
  )
}
