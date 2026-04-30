import { useCallback, useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Avatar, Button, Card } from '../../../components/ui'
import { buildProfileFormValues, profileDefaultValues } from '../constants/profileForm'
import { useViaCEP } from '../../auth/register/hooks/useViaCEP'
import {
  createMaskHandler,
  formatCEP,
  formatCPF,
  formatStateCode,
  validateCEPField,
  validateCPFField,
} from '../../../utils/brFields'

const AVATAR_FRAME_SIZE = 240
const AVATAR_EXPORT_SIZE = 512
const AVATAR_EXPORT_TYPE = 'image/jpeg'
const AVATAR_EXPORT_QUALITY = 0.9

export default function ProfileForm({
  avatarRemoveMutation,
  avatarUploadMutation,
  mutation,
  onAvatarRemove,
  onAvatarUpload,
  onSubmit,
  profile,
}) {
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm({ defaultValues: profileDefaultValues })
  const avatarInputRef = useRef(null)
  const [avatarCropDraft, setAvatarCropDraft] = useState(null)
  const [avatarEditorError, setAvatarEditorError] = useState('')
  const [isPreparingAvatar, setIsPreparingAvatar] = useState(false)
  const avatarMutationError = avatarUploadMutation?.error || avatarRemoveMutation?.error
  const isAvatarBusy = Boolean(avatarUploadMutation?.isPending || avatarRemoveMutation?.isPending || isPreparingAvatar)
  const profileName = watch('name') || profile?.name || 'Usuário'
  const addressZipcode = watch('address_zipcode')
  const cropMetrics = avatarCropDraft ? getAvatarCropMetrics(avatarCropDraft, AVATAR_FRAME_SIZE) : null

  const applyAddress = useCallback((data) => {
    Object.entries(data).forEach(([key, value]) => setValue(key, value))
  }, [setValue])

  const { loading: viaCepLoading, error: viaCepError } = useViaCEP(addressZipcode, applyAddress)

  useEffect(() => {
    if (profile) reset(buildProfileFormValues(profile))
  }, [profile, reset])

  const handleAvatarSelection = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setAvatarEditorError('')
    setIsPreparingAvatar(true)

    try {
      if (!file.type.startsWith('image/')) {
        throw new Error('Selecione uma imagem válida para o avatar.')
      }

      const draft = await createAvatarCropDraft(file)
      setAvatarCropDraft(clampAvatarCropDraft(draft, AVATAR_FRAME_SIZE))
    } catch (error) {
      setAvatarCropDraft(null)
      setAvatarEditorError(error instanceof Error ? error.message : 'Não foi possível preparar a imagem.')
    } finally {
      setIsPreparingAvatar(false)
    }
  }

  const handleCropChange = (field) => (event) => {
    const nextValue = Number(event.target.value)
    setAvatarCropDraft((current) => (current ? clampAvatarCropDraft({ ...current, [field]: nextValue }, AVATAR_FRAME_SIZE) : current))
  }

  const handleApplyCrop = async () => {
    if (!avatarCropDraft) return

    setAvatarEditorError('')
    setIsPreparingAvatar(true)

    try {
      const croppedFile = await buildCroppedAvatarFile(
        avatarCropDraft,
        AVATAR_FRAME_SIZE,
        AVATAR_EXPORT_SIZE,
      )
      await onAvatarUpload(croppedFile)
      setAvatarCropDraft(null)
    } catch (error) {
      setAvatarEditorError(error instanceof Error ? error.message : 'Não foi possível recortar a imagem.')
    } finally {
      setIsPreparingAvatar(false)
    }
  }

  return (
    <div role="tabpanel" id="panel-profile">
      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" autoComplete="off">
          {mutation.error ? (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              Não foi possível atualizar o perfil. Tente novamente.
            </div>
          ) : null}

          <div className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--bg-elevated)]/5 p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <Avatar className="h-16 w-16 text-lg" name={profileName} size="lg" src={profile?.avatar_url} />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[color:var(--color-primary)]">Avatar do usuário</p>
                <p className="mt-1 text-sm text-[color:var(--text-secondary)]">Envie uma imagem e ajuste o recorte antes do upload para usar no menu, no perfil e nas listagens do sistema.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <input
                    ref={avatarInputRef}
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    type="file"
                    onChange={handleAvatarSelection}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={isAvatarBusy}
                  >
                    {avatarUploadMutation?.isPending ? 'Enviando avatar...' : 'Enviar imagem'}
                  </Button>
                  {profile?.avatar_url ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={async () => {
                        setAvatarEditorError('')
                        try {
                          await onAvatarRemove()
                        } catch (error) {
                          setAvatarEditorError(error instanceof Error ? error.message : 'Não foi possível remover o avatar.')
                        }
                      }}
                      disabled={isAvatarBusy}
                    >
                      {avatarRemoveMutation?.isPending ? 'Removendo...' : 'Remover avatar'}
                    </Button>
                  ) : null}
                </div>
                <p className="mt-2 text-xs text-slate-500">PNG, JPG, WEBP ou GIF. O editor recorta em formato quadrado antes do envio.</p>
                {avatarCropDraft && cropMetrics ? (
                  <div className="mt-4 rounded-2xl border border-[color:var(--border)] bg-[color:var(--bg-surface)] p-4">
                    <div className="flex flex-col gap-4 lg:flex-row">
                      <div className="flex justify-center lg:w-[280px]">
                        <div className="relative h-[240px] w-[240px] overflow-hidden rounded-[28px] border border-white/70 bg-slate-100 shadow-inner">
                          <img
                            src={avatarCropDraft.sourceUrl}
                            alt="Prévia do recorte do avatar"
                            className="pointer-events-none absolute left-1/2 top-1/2 max-w-none select-none"
                            draggable="false"
                            style={{
                              width: `${cropMetrics.displayWidth}px`,
                              height: `${cropMetrics.displayHeight}px`,
                              transform: `translate(calc(-50% + ${avatarCropDraft.offsetX}px), calc(-50% + ${avatarCropDraft.offsetY}px))`,
                            }}
                          />
                          <div className="pointer-events-none absolute inset-0 rounded-[28px] ring-1 ring-slate-200/80" />
                          <div className="pointer-events-none absolute inset-3 rounded-[22px] border border-white/70 shadow-[0_0_0_999px_rgba(15,23,42,0.18)]" />
                        </div>
                      </div>

                      <div className="flex-1 space-y-4">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">Ferramenta de recorte</p>
                          <p className="mt-1 text-sm text-slate-500">Ajuste o enquadramento e envie já recortado para o avatar.</p>
                        </div>

                        <RangeField
                          label="Zoom"
                          max={3}
                          min={1}
                          step={0.01}
                          value={avatarCropDraft.zoom}
                          onChange={handleCropChange('zoom')}
                        />

                        <RangeField
                          label="Horizontal"
                          max={cropMetrics.maxOffsetX}
                          min={-cropMetrics.maxOffsetX}
                          step={1}
                          value={avatarCropDraft.offsetX}
                          onChange={handleCropChange('offsetX')}
                        />

                        <RangeField
                          label="Vertical"
                          max={cropMetrics.maxOffsetY}
                          min={-cropMetrics.maxOffsetY}
                          step={1}
                          value={avatarCropDraft.offsetY}
                          onChange={handleCropChange('offsetY')}
                        />

                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            onClick={handleApplyCrop}
                            disabled={isAvatarBusy}
                          >
                            {isPreparingAvatar ? 'Preparando imagem...' : 'Aplicar recorte e enviar'}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => {
                              setAvatarCropDraft(null)
                              setAvatarEditorError('')
                            }}
                            disabled={isAvatarBusy}
                          >
                            Cancelar recorte
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}
                {avatarMutationError || avatarEditorError ? (
                  <p className="mt-2 text-sm text-rose-600">{avatarEditorError || getAvatarMutationMessage(avatarMutationError)}</p>
                ) : null}
              </div>
            </div>
          </div>

          <FormField
            error={errors.name?.message}
            id="name"
            label="Nome completo"
            registration={register('name', { required: 'Nome é obrigatório.' })}
          />

          <FormField
            error={errors.cpf?.message}
            id="cpf"
            label="CPF"
            maxLength={14}
            placeholder="000.000.000-00"
            registration={register('cpf', {
              onChange: createMaskHandler(formatCPF),
              validate: validateCPFField,
            })}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="phone_primary" label="Telefone principal" placeholder="(00) 00000-0000" registration={register('phone_primary')} />
            <FormField id="phone_secondary" label="Telefone secundário" placeholder="(00) 00000-0000" registration={register('phone_secondary')} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FormField
                error={errors.address_zipcode?.message}
                id="address_zipcode"
                label="CEP"
                maxLength={9}
                placeholder="00000-000"
                registration={register('address_zipcode', {
                  onChange: createMaskHandler(formatCEP),
                  validate: validateCEPField,
                })}
              />
              {!errors.address_zipcode?.message && viaCepLoading ? (
                <p className="mt-1 text-xs text-[color:var(--text-muted)]">Buscando endereço...</p>
              ) : null}
              {!errors.address_zipcode?.message && viaCepError ? (
                <p className="mt-1 text-xs text-amber-600">{viaCepError}</p>
              ) : null}
            </div>
            <FormField
              id="address_state"
              label="Estado"
              maxLength={2}
              placeholder="SP"
              registration={register('address_state', { onChange: createMaskHandler(formatStateCode) })}
            />
          </div>

          <FormField id="address_street" label="Rua" registration={register('address_street')} />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="address_number" label="Número" registration={register('address_number')} />
            <FormField id="address_complement" label="Complemento" registration={register('address_complement')} />
          </div>

          <FormField id="address_district" label="Bairro" registration={register('address_district')} />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="address_city" label="Cidade" registration={register('address_city')} />
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={mutation.isPending || isAvatarBusy}>
              {mutation.isPending ? 'Salvando...' : 'Salvar alterações'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}

function RangeField({ label, min, max, step, value, onChange }) {
  const isDisabled = max <= min

  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between gap-3 text-sm font-semibold text-slate-700">
        <span>{label}</span>
        <span className="text-xs font-medium text-slate-500">{Math.round(value)}</span>
      </div>
      <input
        type="range"
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200"
        min={min}
        max={max}
        step={step}
        value={isDisabled ? 0 : value}
        onChange={onChange}
        disabled={isDisabled}
      />
    </label>
  )
}

async function createAvatarCropDraft(file) {
  const sourceUrl = await readFileAsDataUrl(file)
  const { width, height } = await readImageDimensions(sourceUrl)

  return {
    fileName: file.name,
    imageHeight: height,
    imageWidth: width,
    offsetX: 0,
    offsetY: 0,
    sourceUrl,
    zoom: 1,
  }
}

function getAvatarCropMetrics(draft, frameSize) {
  const baseScale = Math.max(frameSize / draft.imageWidth, frameSize / draft.imageHeight)
  const scale = baseScale * draft.zoom
  const displayWidth = draft.imageWidth * scale
  const displayHeight = draft.imageHeight * scale

  return {
    displayHeight,
    displayWidth,
    maxOffsetX: Math.max(0, (displayWidth - frameSize) / 2),
    maxOffsetY: Math.max(0, (displayHeight - frameSize) / 2),
    scale,
  }
}

function clampAvatarCropDraft(draft, frameSize) {
  const normalizedZoom = clamp(draft.zoom, 1, 3)
  const normalizedDraft = { ...draft, zoom: normalizedZoom }
  const metrics = getAvatarCropMetrics(normalizedDraft, frameSize)

  return {
    ...normalizedDraft,
    offsetX: clamp(normalizedDraft.offsetX, -metrics.maxOffsetX, metrics.maxOffsetX),
    offsetY: clamp(normalizedDraft.offsetY, -metrics.maxOffsetY, metrics.maxOffsetY),
  }
}

async function buildCroppedAvatarFile(draft, frameSize, exportSize) {
  const image = await loadImage(draft.sourceUrl)
  const metrics = getAvatarCropMetrics(draft, frameSize)
  const visibleSourceSize = frameSize / metrics.scale
  const imageLeft = (frameSize - metrics.displayWidth) / 2 + draft.offsetX
  const imageTop = (frameSize - metrics.displayHeight) / 2 + draft.offsetY

  const sourceX = clamp(-imageLeft / metrics.scale, 0, draft.imageWidth - visibleSourceSize)
  const sourceY = clamp(-imageTop / metrics.scale, 0, draft.imageHeight - visibleSourceSize)

  const canvas = document.createElement('canvas')
  canvas.width = exportSize
  canvas.height = exportSize

  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Não foi possível preparar o recorte do avatar.')
  }

  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, exportSize, exportSize)
  context.drawImage(
    image,
    sourceX,
    sourceY,
    visibleSourceSize,
    visibleSourceSize,
    0,
    0,
    exportSize,
    exportSize,
  )

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (value) => {
        if (value) {
          resolve(value)
          return
        }
        reject(new Error('Não foi possível exportar o avatar recortado.'))
      },
      AVATAR_EXPORT_TYPE,
      AVATAR_EXPORT_QUALITY,
    )
  })

  const outputName = draft.fileName.replace(/\.[^.]+$/, '') || 'avatar'
  return new File([blob], `${outputName}.jpg`, { type: AVATAR_EXPORT_TYPE })
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'))
    reader.readAsDataURL(file)
  })
}

function readImageDimensions(sourceUrl) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve({ height: image.naturalHeight, width: image.naturalWidth })
    image.onerror = () => reject(new Error('Não foi possível abrir a imagem selecionada.'))
    image.src = sourceUrl
  })
}

function loadImage(sourceUrl) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Não foi possível processar a imagem do avatar.'))
    image.src = sourceUrl
  })
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}

function getAvatarMutationMessage(error) {
  return error?.response?.data?.detail || 'Não foi possível atualizar o avatar. Verifique o formato e tente novamente.'
}

function FormField({ error, hint, id, label, maxLength, placeholder, registration, type = 'text' }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-slate-700">
        {label}
      </label>
      <input
        id={id}
        className="input"
        maxLength={maxLength}
        placeholder={placeholder}
        type={type}
        {...registration}
      />
      {hint && !error ? (
        <p className="mt-1 text-sm text-slate-500">{hint}</p>
      ) : null}
      {error ? (
        <p className="mt-1 text-sm text-rose-600">{error}</p>
      ) : null}
    </div>
  )
}