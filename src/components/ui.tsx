import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import type { Tone } from '../lib/format'
import type { PageMeta, SimAccountOutletUsage } from '../lib/types'

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="row gap">{actions}</div>}
    </div>
  )
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="empty">
      <b>{title}</b>
      {hint && <span className="muted">{hint}</span>}
    </div>
  )
}

export function KV({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="kv">
      <span>{label}</span>
      <b>{value ?? '-'}</b>
    </div>
  )
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
}

export function Field({ label, error, ...rest }: FieldProps) {
  return (
    <label className="field">
      <span>{label}</span>
      <input className={error ? 'bad' : ''} {...rest} />
      {error && <small className="err">{error}</small>}
    </label>
  )
}

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
  hint?: string
}

export function TextArea({ label, hint, ...rest }: TextAreaProps) {
  return (
    <label className="field">
      <span>{label}</span>
      <textarea {...rest} />
      {hint && <small className="muted">{hint}</small>}
    </label>
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}>
        <div className="row between">
          <h2>{title}</h2>
          <button className="close" onClick={onClose}>
            Tutup
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Pagination({ meta, onPage }: { meta?: PageMeta; onPage: (page: number) => void }) {
  if (!meta || meta.total === 0) return null
  const from = (meta.page - 1) * meta.perPage + 1
  const to = Math.min(meta.page * meta.perPage, meta.total)
  return (
    <div className="pager">
      <span className="muted">
        {from}-{to} dari {meta.total}
      </span>
      <div className="row gap">
        <button className="btn btn-outline btn-sm" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
          Sebelumnya
        </button>
        <button className="btn btn-outline btn-sm" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)}>
          Berikutnya
        </button>
      </div>
    </div>
  )
}

export function Loading() {
  return <p className="muted">Memuat...</p>
}

/** Daftar outlet yang memakai rekening sebagai rekening pencairan (BC-45). */
export function UsedBy({ usedBy }: { usedBy?: SimAccountOutletUsage[] }) {
  if (!usedBy?.length) return <span className="muted">Belum dipakai</span>
  return (
    <div className="stack" style={{ gap: 4 }}>
      {usedBy.map((u) => (
        <span key={u.outletCode}>
          {u.merchantName} · {u.outletName} <span className="muted mono">({u.outletCode})</span>
        </span>
      ))}
    </div>
  )
}
