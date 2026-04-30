import { useMemo, useRef, useState } from 'react'
import { BRANDING_CROP_PRESETS } from '../constants/settingsTabs'

export default function useBrandingCrop(form) {
  const [cropDialog, setCropDialog] = useState(null)
  const canvasRef = useRef(null)

  const cropMetrics = useMemo(() => {
    if (!cropDialog?.imageWidth || !cropDialog?.imageHeight) return null

    const baseScale = Math.max(
      cropDialog.viewportWidth / cropDialog.imageWidth,
      cropDialog.viewportHeight / cropDialog.imageHeight
    )
    const scale = baseScale * cropDialog.zoom
    const renderWidth = cropDialog.imageWidth * scale
    const renderHeight = cropDialog.imageHeight * scale
    const maxPanX = Math.max(0, (renderWidth - cropDialog.viewportWidth) / 2)
    const maxPanY = Math.max(0, (renderHeight - cropDialog.viewportHeight) / 2)

    return {
      renderWidth,
      renderHeight,
      panX: maxPanX * (cropDialog.panXPct / 100),
      panY: maxPanY * (cropDialog.panYPct / 100),
    }
  }, [cropDialog])

  const updateCropDialog = (patch) => {
    setCropDialog((current) => (current ? { ...current, ...patch } : current))
  }

  const closeCropDialog = () => setCropDialog(null)

  const applyCrop = () => {
    if (!cropDialog || !cropMetrics) return

    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const img = new Image()
    img.onload = () => {
      canvas.width = cropDialog.viewportWidth
      canvas.height = cropDialog.viewportHeight
      ctx.clearRect(0, 0, cropDialog.viewportWidth, cropDialog.viewportHeight)
      ctx.drawImage(
        img,
        (cropDialog.viewportWidth - cropMetrics.renderWidth) / 2 + cropMetrics.panX,
        (cropDialog.viewportHeight - cropMetrics.renderHeight) / 2 + cropMetrics.panY,
        cropMetrics.renderWidth,
        cropMetrics.renderHeight
      )
      form.setValue(cropDialog.field, canvas.toDataURL('image/png'), { shouldDirty: true })
      closeCropDialog()
    }
    img.src = cropDialog.src
  }

  const onUploadImage = (field, file) => {
    if (!file) return
    const preset = BRANDING_CROP_PRESETS[field] || BRANDING_CROP_PRESETS.logoLightDataUrl

    const reader = new FileReader()
    reader.onload = (event) => {
      const src = event.target.result
      const img = new Image()
      img.onload = () => {
        setCropDialog({
          ...preset,
          field,
          src,
          imageWidth: img.width,
          imageHeight: img.height,
          zoom: 1,
          panXPct: 0,
          panYPct: 0,
        })
      }
      img.src = src
    }
    reader.readAsDataURL(file)
  }

  return {
    applyCrop,
    canvasRef,
    closeCropDialog,
    cropDialog,
    cropMetrics,
    onUploadImage,
    updateCropDialog,
  }
}