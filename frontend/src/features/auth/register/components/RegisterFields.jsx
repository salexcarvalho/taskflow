import { Link } from 'react-router-dom'
import {
  createMaskHandler,
  formatCEP,
  formatCNPJ,
  formatCPF,
  formatStateCode,
  validateCEPField,
  validateCNPJField,
  validateCPFField,
} from '../../../../utils/brFields'

function InputField({ id, label, type = 'text', placeholder, register, error, maxLength }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold uppercase tracking-[0.14em] text-[color:var(--text-secondary)]">
        {label}
      </label>
      <input
        id={id}
        type={type}
        maxLength={maxLength}
        className="input"
        placeholder={placeholder}
        {...register}
      />
      {error ? <p className="mt-1 text-xs text-rose-600">{error.message}</p> : null}
    </div>
  )
}

function SectionTitle({ children }) {
  return (
    <div className="mt-2 border-t border-[color:var(--border)] pt-4">
      <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--color-primary-dark)]">
        {children}
      </h3>
    </div>
  )
}

function AccountTypeToggle({ accountType, onAccountTypeChange }) {
  return (
    <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-elevated)] p-1">
      <button
        type="button"
        onClick={() => onAccountTypeChange('pf')}
        className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
          accountType === 'pf'
            ? 'bg-[color:var(--bg-surface)] text-[color:var(--text-primary)] shadow-sm'
            : 'text-[color:var(--text-secondary)] hover:text-[color:var(--text-primary)]'
        }`}
      >
        Pessoa física
      </button>
      <button
        type="button"
        onClick={() => onAccountTypeChange('pj')}
        className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
          accountType === 'pj'
            ? 'bg-[color:var(--bg-surface)] text-[color:var(--text-primary)] shadow-sm'
            : 'text-[color:var(--text-secondary)] hover:text-[color:var(--text-primary)]'
        }`}
      >
        Pessoa jurídica
      </button>
    </div>
  )
}

function PersonalFields({ errors, register, viaCepLoading, viaCepError }) {
  return (
    <>
      <SectionTitle>Dados pessoais</SectionTitle>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <InputField
          id="cpf"
          label="CPF"
          placeholder="000.000.000-00"
          maxLength={14}
          register={register('cpf', {
            onChange: createMaskHandler(formatCPF),
            validate: validateCPFField,
          })}
          error={errors.cpf}
        />
        <InputField id="phone_primary" label="Telefone principal" placeholder="(00) 00000-0000" register={register('phone_primary')} />
        <InputField id="phone_secondary" label="Telefone secundário" placeholder="(00) 00000-0000" register={register('phone_secondary')} />
      </div>

      <SectionTitle>Endereço pessoal</SectionTitle>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="sm:col-span-1">
          <InputField
            id="address_zipcode"
            label="CEP"
            placeholder="00000-000"
            maxLength={9}
            register={register('address_zipcode', {
              onChange: createMaskHandler(formatCEP),
              validate: validateCEPField,
            })}
            error={errors.address_zipcode}
          />
          {viaCepLoading ? <p className="mt-1 text-xs text-[color:var(--text-muted)]">Buscando endereço...</p> : null}
          {!errors.address_zipcode && viaCepError ? <p className="mt-1 text-xs text-amber-600">{viaCepError}</p> : null}
        </div>
        <div className="sm:col-span-2">
          <InputField id="address_street" label="Rua" register={register('address_street')} />
        </div>
        <InputField id="address_number" label="Número" register={register('address_number')} />
        <InputField id="address_complement" label="Complemento" placeholder="Apto, bloco, sala..." register={register('address_complement')} />
        <InputField id="address_district" label="Bairro" register={register('address_district')} />
        <InputField id="address_city" label="Cidade" register={register('address_city')} />
        <InputField
          id="address_state"
          label="UF"
          maxLength={2}
          register={register('address_state', { onChange: createMaskHandler(formatStateCode) })}
        />
      </div>
    </>
  )
}

function CompanyFields({ errors, register, viaCepWorkspaceLoading, viaCepWorkspaceError }) {
  return (
    <>
      <SectionTitle>Dados da empresa</SectionTitle>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <InputField id="legal_name" label="Razão social" register={register('legal_name')} />
        <InputField
          id="cnpj"
          label="CNPJ"
          placeholder="00.000.000/0000-00"
          maxLength={18}
          register={register('cnpj', {
            onChange: createMaskHandler(formatCNPJ),
            validate: validateCNPJField,
          })}
          error={errors.cnpj}
        />
        <InputField id="billing_email" label="E-mail de cobrança" type="email" register={register('billing_email')} />
        <InputField id="workspace_phone_primary" label="Telefone principal" placeholder="(00) 00000-0000" register={register('workspace_phone_primary')} />
        <InputField id="workspace_phone_secondary" label="Telefone secundário" placeholder="(00) 00000-0000" register={register('workspace_phone_secondary')} />
      </div>

      <SectionTitle>Endereço da empresa</SectionTitle>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="sm:col-span-1">
          <InputField
            id="workspace_address_zipcode"
            label="CEP"
            placeholder="00000-000"
            maxLength={9}
            register={register('workspace_address_zipcode', {
              onChange: createMaskHandler(formatCEP),
              validate: validateCEPField,
            })}
            error={errors.workspace_address_zipcode}
          />
          {viaCepWorkspaceLoading ? <p className="mt-1 text-xs text-[color:var(--text-muted)]">Buscando endereço...</p> : null}
          {!errors.workspace_address_zipcode && viaCepWorkspaceError ? <p className="mt-1 text-xs text-amber-600">{viaCepWorkspaceError}</p> : null}
        </div>
        <div className="sm:col-span-2">
          <InputField id="workspace_address_street" label="Rua" register={register('workspace_address_street')} />
        </div>
        <InputField id="workspace_address_number" label="Número" register={register('workspace_address_number')} />
        <InputField id="workspace_address_complement" label="Complemento" placeholder="Sala, bloco..." register={register('workspace_address_complement')} />
        <InputField id="workspace_address_district" label="Bairro" register={register('workspace_address_district')} />
        <InputField id="workspace_address_city" label="Cidade" register={register('workspace_address_city')} />
        <InputField
          id="workspace_address_state"
          label="UF"
          maxLength={2}
          register={register('workspace_address_state', { onChange: createMaskHandler(formatStateCode) })}
        />
      </div>
    </>
  )
}

export default function RegisterFields({
  accountType,
  errors,
  onAccountTypeChange,
  onSubmit,
  register,
  viaCepError,
  viaCepLoading,
  viaCepWorkspaceError,
  viaCepWorkspaceLoading,
}) {
  return (
    <>
      <AccountTypeToggle accountType={accountType} onAccountTypeChange={onAccountTypeChange} />

      <form onSubmit={onSubmit} className="space-y-4" autoComplete="off">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <InputField
              id="name"
              label="Nome *"
              placeholder="Seu nome completo"
              register={register('name', { required: 'Nome é obrigatório.' })}
              error={errors.name}
            />
          </div>
          <InputField
            id="email"
            label="E-mail *"
            type="email"
            placeholder="seu@email.com"
            register={register('email', {
              required: 'E-mail é obrigatório.',
              pattern: { value: /^\S+@\S+$/i, message: 'E-mail inválido.' },
            })}
            error={errors.email}
          />
          <InputField
            id="password"
            label="Senha *"
            type="password"
            placeholder="Mínimo 8 caracteres"
            register={register('password', {
              required: 'Senha é obrigatória.',
              minLength: { value: 8, message: 'Senha deve ter pelo menos 8 caracteres.' },
            })}
            error={errors.password}
          />
          <div className="sm:col-span-2">
            <InputField
              id="workspace_name"
              label="Nome do workspace"
              placeholder="Ex.: Agência Lume"
              register={register('workspace_name')}
            />
          </div>
        </div>

        {accountType === 'pf' ? (
          <PersonalFields errors={errors} register={register} viaCepError={viaCepError} viaCepLoading={viaCepLoading} />
        ) : (
          <CompanyFields
            errors={errors}
            register={register}
            viaCepWorkspaceError={viaCepWorkspaceError}
            viaCepWorkspaceLoading={viaCepWorkspaceLoading}
          />
        )}

        <div className="pt-2">
          <button type="submit" className="btn btn-primary btn-lg w-full">
            Criar conta
          </button>
        </div>

        <p className="text-sm text-[color:var(--text-secondary)]">
          Já tem uma conta?
          <Link to="/login" className="ml-1 font-semibold text-[color:var(--color-primary-dark)] hover:underline">
            Entrar
          </Link>
        </p>
      </form>
    </>
  )
}