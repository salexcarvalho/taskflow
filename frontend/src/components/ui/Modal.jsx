export default function Modal({ open, title, onClose, children }) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/55 px-4 py-6 backdrop-blur-md sm:py-8" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="dialog-panel max-h-[calc(100vh-3rem)] w-full max-w-xl overflow-y-auto sm:max-h-[calc(100vh-4rem)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 mb-4 flex items-center justify-between border-b border-[color:var(--border)] bg-[color:var(--bg-surface)]/96 px-5 py-4 backdrop-blur">
          <h2 className="text-xl font-heading font-semibold text-slate-900">{title}</h2>
          <button
            type="button"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[color:var(--border)] text-slate-500 transition hover:bg-[color:var(--bg-soft)] hover:text-slate-800"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="px-5 pb-5">{children}</div>
      </div>
    </div>
  )
}
