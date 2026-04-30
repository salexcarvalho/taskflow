import { Button, Modal } from '../../../components/ui'
import { clamp } from '../constants/settingsTabs'

export default function BrandingCropModal({
  cropDialog,
  cropMetrics,
  onApply,
  onClose,
  onUpdate,
}) {
  return (
    <Modal open={Boolean(cropDialog)} title={cropDialog?.title || 'Recortar imagem'} onClose={onClose}>
      {cropDialog && cropMetrics ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-elevated)] p-4">
            <div
              className="mx-auto overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-100"
              style={{ width: cropDialog.viewportWidth, height: cropDialog.viewportHeight }}
            >
              <img
                src={cropDialog.src}
                alt="Pré-visualização do recorte"
                className="pointer-events-none select-none"
                style={{
                  width: cropMetrics.renderWidth,
                  height: cropMetrics.renderHeight,
                  maxWidth: 'none',
                  transform: `translate(${(cropDialog.viewportWidth - cropMetrics.renderWidth) / 2 + cropMetrics.panX}px, ${(cropDialog.viewportHeight - cropMetrics.renderHeight) / 2 + cropMetrics.panY}px)`,
                  transformOrigin: 'top left',
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="space-y-2 text-sm font-semibold text-slate-700">
              <span>Zoom</span>
              <input
                type="range"
                min="1"
                max="3"
                step="0.05"
                value={cropDialog.zoom}
                onChange={(event) => onUpdate({ zoom: Number(event.target.value) })}
                className="w-full"
              />
            </label>

            <label className="space-y-2 text-sm font-semibold text-slate-700">
              <span>Horizontal</span>
              <input
                type="range"
                min="-100"
                max="100"
                step="1"
                value={cropDialog.panXPct}
                onChange={(event) => onUpdate({ panXPct: clamp(Number(event.target.value), -100, 100) })}
                className="w-full"
              />
            </label>

            <label className="space-y-2 text-sm font-semibold text-slate-700">
              <span>Vertical</span>
              <input
                type="range"
                min="-100"
                max="100"
                step="1"
                value={cropDialog.panYPct}
                onChange={(event) => onUpdate({ panYPct: clamp(Number(event.target.value), -100, 100) })}
                className="w-full"
              />
            </label>
          </div>

          <p className="text-xs text-slate-500">{cropDialog.helper}</p>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="button" onClick={onApply}>Aplicar recorte</Button>
          </div>
        </div>
      ) : null}
    </Modal>
  )
}