export default function Modal({ open, title, onClose, children }) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="card max-h-[90vh] w-full max-w-xl overflow-y-auto"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-heading font-semibold text-slate-900">{title}</h2>
          <button type="button" className="btn btn-ghost px-2 py-1" onClick={onClose}>
            x
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
