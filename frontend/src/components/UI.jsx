import { AlertCircle, Inbox, X } from 'lucide-react'

export function Modal({ title, onClose, children, footer }) {
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Close"><X size={17} /></button>
        </div>
        {children}
        {footer && <div className="row wrap" style={{ justifyContent: 'flex-end', marginTop: 20 }}>{footer}</div>}
      </div>
    </div>
  )
}

export function EmptyState({ title = 'Nothing here yet', message, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Inbox size={26} /></div>
      <h3>{title}</h3>
      <p className="small" style={{ maxWidth: 430, margin: '0 auto 16px' }}>{message}</p>
      {action}
    </div>
  )
}

export function ErrorBanner({ message }) {
  if (!message) return null
  return <div className="form-error row" style={{ gap: 8 }}><AlertCircle size={16} /> {message}</div>
}

export function StatusTag({ status }) {
  const text = String(status || '').replaceAll('_', ' ')
  const label = text.charAt(0).toUpperCase() + text.slice(1)
  const style = /completed|accepted|verified|active|collected/i.test(text) ? 'tag-success'
    : /pending|scheduled|ready|confirmed/i.test(text) ? 'tag-urgent'
      : /rejected|cancelled|unavailable|suspended/i.test(text) ? 'tag-danger' : 'tag-outline'
  return <span className={`tag ${style}`}>{label}</span>
}

export function Pagination({ page, pages, onPage }) {
  if (!pages || pages < 2) return null
  return (
    <nav className="pagination" aria-label="Pagination">
      <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1}>Previous</button>
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" className={n === page ? 'active' : ''} onClick={() => onPage(n)} aria-current={n === page ? 'page' : undefined}>{n}</button>
      ))}
      <button type="button" onClick={() => onPage(page + 1)} disabled={page >= pages}>Next</button>
    </nav>
  )
}

export function SkeletonCards({ count = 3 }) {
  return (
    <div className="donation-grid">
      {Array.from({ length: count }, (_, i) => <div key={i} className="skeleton skeleton-card" />)}
    </div>
  )
}

export function ConfirmDialog({ title, message, confirmLabel = 'Confirm', onConfirm, onClose, danger = false }) {
  return (
    <Modal title={title} onClose={onClose} footer={
      <>
        <button className="btn btn-secondary" type="button" onClick={onClose}>Cancel</button>
        <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} type="button" onClick={onConfirm}>{confirmLabel}</button>
      </>
    }>
      <p className="muted" style={{ margin: 0 }}>{message}</p>
    </Modal>
  )
}
