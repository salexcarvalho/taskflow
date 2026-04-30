import { useCallback } from 'react'
import { useForm } from 'react-hook-form'
import { Avatar, Button } from '../../../components/ui'
import { ROLE_LABELS } from '../constants/usersDisplay'
import { getMemberName } from '../utils/usersDisplay'
import { useViaCEP } from '../../auth/register/hooks/useViaCEP'
import {
  createMaskHandler,
  formatCEP,
  formatCPF,
  formatStateCode,
  validateCEPField,
  validateCPFField,
} from '../../../utils/brFields'

const WORKSPACE_STATUS_LABELS = {
  active: 'Ativo',
  suspended: 'Suspenso',
  removed: 'Removido',
}

export default function UserModal({ user, roles, onClose, onSave, isSaving = false }) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      role: user?.role === 'owner' ? 'admin' : (user?.role || 'member'),
      status: user?.status || 'active',
      is_active: user?.user_is_active === false ? 'inactive' : 'active',
      name: user?.user_name || '',
      email: user?.user_email || '',
      cpf: formatCPF(user?.cpf || ''),
      phone_primary: user?.phone_primary || '',
      phone_secondary: user?.phone_secondary || '',
      address_zipcode: formatCEP(user?.address_zipcode || ''),
      address_street: user?.address_street || '',
      address_number: user?.address_number || '',
      address_complement: user?.address_complement || '',
      address_district: user?.address_district || '',
      address_city: user?.address_city || '',
      address_state: formatStateCode(user?.address_state || ''),
    },
  })

  const addressZipcode = watch('address_zipcode')

  const applyAddress = useCallback((data) => {
    Object.entries(data).forEach(([key, value]) => setValue(key, value))
  }, [setValue])

  const { loading: viaCepLoading, error: viaCepError } = useViaCEP(addressZipcode, applyAddress)

  const name = getMemberName(user)
  const workspaceRoleLabel = ROLE_LABELS[user?.role] || user?.role || 'Membro'
  const workspaceStatusLabel = WORKSPACE_STATUS_LABELS[user?.status] || 'Ativo'
  const accountStatusLabel = user?.user_is_active === false ? 'Conta inativa' : 'Conta ativa'
  const twoFactorLabel = user?.two_factor_enabled ? '2FA ativo' : '2FA desligado'

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-6 backdrop-blur-md sm:py-8" role="dialog" aria-modal="true" aria-labelledby="user-modal-title">
      <div className="dialog-panel max-h-[calc(100vh-3rem)] w-full max-w-6xl overflow-y-auto sm:max-h-[calc(100vh-4rem)] lg:w-[75vw]" onClick={(event) => event.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center gap-4 border-b border-[color:var(--border)] bg-[color:var(--bg-surface)]/96 px-6 py-4 backdrop-blur">
          <Avatar name={name} size="lg" src={user?.avatar_url} className="h-12 w-12 text-sm" />
          <div className="min-w-0">
            <h2 id="user-modal-title" className="truncate text-xl font-heading font-semibold text-slate-900">{name}</h2>
            <p className="truncate text-sm text-slate-500">{user?.user_email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de usuário"
            className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-[color:var(--border)] text-slate-500 transition hover:bg-[color:var(--bg-soft)] hover:text-slate-800"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <form onSubmit={handleSubmit(onSave)} className="flex flex-col gap-5 px-6 py-5" autoComplete="off">
          <div className="grid gap-4">
            <div className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--bg-elevated)] p-4 shadow-[0_16px_40px_-32px_rgba(15,23,42,0.4)]">
              <div className="flex items-start gap-4">
                <div className="min-w-0 flex-1">
                  <div className="mt-3 flex flex-wrap gap-2">
                    <MetaBadge tone="primary">{workspaceRoleLabel}</MetaBadge>
                    <MetaBadge tone={user?.status === 'suspended' ? 'danger' : 'neutral'}>{workspaceStatusLabel}</MetaBadge>
                    <MetaBadge tone={user?.user_is_active === false ? 'warning' : 'success'}>{accountStatusLabel}</MetaBadge>
                    <MetaBadge tone="neutral">{twoFactorLabel}</MetaBadge>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <FormSection
            title="Acesso e vínculo"
            description="Ajuste o papel no workspace e o status geral da conta sem sair desta ficha."
          >
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Papel no workspace" htmlFor="member-role">
                <select id="member-role" className="input" {...register('role')}>
                  {roles.map((role) => <option key={role} value={role}>{ROLE_LABELS[role] || role}</option>)}
                </select>
              </Field>
              <Field label="Conta" htmlFor="member-account-status">
                <select id="member-account-status" className="input" {...register('is_active')}>
                  <option value="active">Ativa</option>
                  <option value="inactive">Inativa</option>
                </select>
              </Field>
              <Field label="Status no workspace" htmlFor="member-workspace-status">
                <select id="member-workspace-status" className="input" {...register('status')}>
                  <option value="active">Ativo</option>
                  <option value="suspended">Suspenso</option>
                  <option value="removed">Removido</option>
                </select>
              </Field>
            </div>
          </FormSection>

          <FormSection
            title="Identificação e contato"
            description="Mantenha os dados cadastrais e os canais de contato atualizados para relatórios e comunicação."
          >
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <Field label="Nome" htmlFor="member-name" className="xl:col-span-2">
                <input id="member-name" className="input" {...register('name')} />
              </Field>
              <Field label="E-mail" htmlFor="member-email" className="xl:col-span-2">
                <input id="member-email" type="email" className="input" {...register('email')} />
              </Field>
              <Field error={errors.cpf?.message} label="CPF" htmlFor="member-cpf">
                <input
                  id="member-cpf"
                  className="input"
                  maxLength={14}
                  placeholder="000.000.000-00"
                  {...register('cpf', {
                    onChange: createMaskHandler(formatCPF),
                    validate: validateCPFField,
                  })}
                />
              </Field>
              <Field label="Telefone principal" htmlFor="member-phone-primary">
                <input id="member-phone-primary" className="input" placeholder="(00) 00000-0000" {...register('phone_primary')} />
              </Field>
              <Field label="Telefone secundário" htmlFor="member-phone-secondary">
                <input id="member-phone-secondary" className="input" placeholder="Opcional" {...register('phone_secondary')} />
              </Field>
            </div>
          </FormSection>

          <FormSection
            title="Endereço"
            description="Esses campos ajudam a consolidar a ficha completa do usuário no workspace."
          >
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <Field
                error={errors.address_zipcode?.message}
                footnote={!errors.address_zipcode?.message ? (viaCepLoading ? 'Buscando endereço...' : viaCepError) : ''}
                footnoteTone={viaCepLoading ? 'muted' : 'warning'}
                label="CEP"
                htmlFor="member-address-zipcode"
              >
                <input
                  id="member-address-zipcode"
                  className="input"
                  maxLength={9}
                  placeholder="00000-000"
                  {...register('address_zipcode', {
                    onChange: createMaskHandler(formatCEP),
                    validate: validateCEPField,
                  })}
                />
              </Field>
              <Field label="Rua" htmlFor="member-address-street" className="xl:col-span-2">
                <input id="member-address-street" className="input" {...register('address_street')} />
              </Field>
              <Field label="Número" htmlFor="member-address-number">
                <input id="member-address-number" className="input" {...register('address_number')} />
              </Field>
              <Field label="Complemento" htmlFor="member-address-complement">
                <input id="member-address-complement" className="input" {...register('address_complement')} />
              </Field>
              <Field label="Bairro" htmlFor="member-address-district">
                <input id="member-address-district" className="input" {...register('address_district')} />
              </Field>
              <Field label="Cidade" htmlFor="member-address-city">
                <input id="member-address-city" className="input" {...register('address_city')} />
              </Field>
              <Field label="UF" htmlFor="member-address-state">
                <input
                  id="member-address-state"
                  className="input uppercase"
                  maxLength={2}
                  {...register('address_state', { onChange: createMaskHandler(formatStateCode) })}
                />
              </Field>
            </div>
          </FormSection>

          <div className="sticky bottom-0 -mx-6 flex justify-end gap-2 border-t border-[color:var(--border)] bg-[color:var(--bg-surface)]/96 px-6 py-4 backdrop-blur">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isSaving}>Cancelar</Button>
            <Button type="submit" disabled={isSaving}>{isSaving ? 'Salvando...' : 'Salvar alterações'}</Button>
          </div>
        </form>
      </div>
    </div>
  )
}

function FormSection({ title, description, children }) {
  return (
    <section className="rounded-2xl border border-[color:var(--border)] bg-[color:var(--bg-surface)] p-4 shadow-[0_12px_34px_-30px_rgba(15,23,42,0.32)]">
      <div className="mb-4">
        <h3 className="text-sm font-heading font-semibold text-slate-900">{title}</h3>
        <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
      </div>
      {children}
    </section>
  )
}

function Field({ label, htmlFor, className = '', children, error, footnote, footnoteTone = 'muted' }) {
  const footnoteClassName = footnoteTone === 'warning' ? 'text-amber-600' : 'text-slate-500'

  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</label>
      {children}
      {error ? <p className="mt-1 text-sm text-rose-600">{error}</p> : null}
      {!error && footnote ? <p className={`mt-1 text-xs ${footnoteClassName}`}>{footnote}</p> : null}
    </div>
  )
}

function InfoItem({ label, value, className = '' }) {
  return (
    <div className={className}>
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-1 break-words text-sm text-slate-700">{value}</p>
    </div>
  )
}

function SummaryRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-elevated)] px-3 py-2">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</span>
      <span className="text-sm font-semibold text-slate-700">{value}</span>
    </div>
  )
}

function MetaBadge({ children, tone = 'neutral' }) {
  const toneClassName = {
    danger: 'border-rose-200 bg-rose-50 text-rose-700',
    neutral: 'border-slate-200 bg-slate-50 text-slate-600',
    primary: 'border-[color:var(--color-primary)]/15 bg-[color:var(--color-primary-light)]/60 text-[color:var(--color-primary-dark)]',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    warning: 'border-amber-200 bg-amber-50 text-amber-700',
  }[tone]

  return (
    <div className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${toneClassName}`}>
      {children}
    </div>
  )
}