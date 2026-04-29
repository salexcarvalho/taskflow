import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Button, Card } from '../components/ui'

const tabs = [
  { id: 'profile', label: 'Perfil' },
  { id: 'security', label: 'Segurança' },
]

async function fetchProfile() {
  const response = await api.get('/auth/me')
  return response.data
}

async function updateProfile(data) {
  const response = await api.patch('/auth/me', data)
  return response.data
}

async function changePassword(data) {
  const response = await api.post('/auth/change-password', data)
  return response.data
}

export default function AccountPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTab = searchParams.get('tab') || 'profile'
  const [activeTab, setActiveTab] = useState(initialTab)
  const { user, setUser } = useAuth()
  const queryClient = useQueryClient()

  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: fetchProfile,
  })

  const {
    register: registerProfile,
    handleSubmit: handleSubmitProfile,
    reset: resetProfile,
    formState: { errors: profileErrors },
  } = useForm({
    defaultValues: {
      name: '',
      cpf: '',
      phone_primary: '',
      phone_secondary: '',
      address_zipcode: '',
      address_street: '',
      address_number: '',
      address_complement: '',
      address_district: '',
      address_city: '',
      address_state: '',
    },
  })

  const {
    register: registerPassword,
    handleSubmit: handleSubmitPassword,
    reset: resetPassword,
    formState: { errors: passwordErrors },
    watch,
  } = useForm()

  useEffect(() => {
    if (profile) {
      resetProfile({
        name: profile.name || '',
        cpf: profile.cpf || '',
        phone_primary: profile.phone_primary || '',
        phone_secondary: profile.phone_secondary || '',
        address_zipcode: profile.address_zipcode || '',
        address_street: profile.address_street || '',
        address_number: profile.address_number || '',
        address_complement: profile.address_complement || '',
        address_district: profile.address_district || '',
        address_city: profile.address_city || '',
        address_state: profile.address_state || '',
      })
    }
  }, [profile, resetProfile])

  useEffect(() => {
    const urlTab = searchParams.get('tab')
    if (urlTab && tabs.some((tab) => tab.id === urlTab) && urlTab !== activeTab) {
      setActiveTab(urlTab)
    }
  }, [searchParams, activeTab])

  useEffect(() => {
    setSearchParams({ tab: activeTab }, { replace: true })
  }, [activeTab, setSearchParams])

  const updateMutation = useMutation({
    mutationFn: updateProfile,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['profile'] })
      setUser(data)
    },
  })

  const passwordMutation = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      resetPassword()
    },
  })

  const onSubmitProfile = (data) => {
    updateMutation.mutate(data)
  }

  const onSubmitPassword = (data) => {
    passwordMutation.mutate(data)
  }

  if (isLoading) {
    return (
      <Card>
        <p className="text-sm text-slate-500">Carregando...</p>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card soft className="page-hero">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Perfil e segurança</p>
        <h1 className="text-3xl font-heading font-bold text-slate-900">Minha Conta</h1>
        <p className="text-slate-600">Gerencie seu perfil e segurança</p>
      </Card>

      <div className="flex w-fit gap-1 rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-elevated)] p-1" role="tablist" aria-label="Seções da conta">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-[color:var(--bg-surface)] text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'profile' && (
        <div role="tabpanel" id="panel-profile">
          <Card>
            <form onSubmit={handleSubmitProfile(onSubmitProfile)} className="space-y-4" autoComplete="off">
              {updateMutation.error ? (
                <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  Não foi possível atualizar o perfil. Tente novamente.
                </div>
              ) : null}

              <div>
                <label htmlFor="name" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Nome completo
                </label>
                <input
                  id="name"
                  className="input"
                  {...registerProfile('name', { required: 'Nome é obrigatório.' })}
                />
                {profileErrors.name ? (
                  <p className="mt-1 text-sm text-rose-600">{profileErrors.name.message}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="cpf" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  CPF
                </label>
                <input
                  id="cpf"
                  className="input"
                  placeholder="000.000.000-00"
                  {...registerProfile('cpf')}
                />
                {profileErrors.cpf ? (
                  <p className="mt-1 text-sm text-rose-600">{profileErrors.cpf.message}</p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="phone_primary" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Telefone principal
                  </label>
                  <input
                    id="phone_primary"
                    className="input"
                    placeholder="(00) 00000-0000"
                    {...registerProfile('phone_primary')}
                  />
                </div>

                <div>
                  <label htmlFor="phone_secondary" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Telefone secundário
                  </label>
                  <input
                    id="phone_secondary"
                    className="input"
                    placeholder="(00) 00000-0000"
                    {...registerProfile('phone_secondary')}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="address_zipcode" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    CEP
                  </label>
                  <input
                    id="address_zipcode"
                    className="input"
                    placeholder="00000-000"
                    {...registerProfile('address_zipcode')}
                  />
                </div>

                <div>
                  <label htmlFor="address_state" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Estado
                  </label>
                  <input
                    id="address_state"
                    className="input"
                    placeholder="SP"
                    maxLength={2}
                    {...registerProfile('address_state')}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="address_street" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Rua
                </label>
                <input
                  id="address_street"
                  className="input"
                  {...registerProfile('address_street')}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="address_number" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Número
                  </label>
                  <input
                    id="address_number"
                    className="input"
                    {...registerProfile('address_number')}
                  />
                </div>

                <div>
                  <label htmlFor="address_complement" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Complemento
                  </label>
                  <input
                    id="address_complement"
                    className="input"
                    {...registerProfile('address_complement')}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="address_district" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Bairro
                </label>
                <input
                  id="address_district"
                  className="input"
                  {...registerProfile('address_district')}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="address_city" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Cidade
                  </label>
                  <input
                    id="address_city"
                    className="input"
                    {...registerProfile('address_city')}
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? 'Salvando...' : 'Salvar alterações'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {activeTab === 'security' && (
        <div role="tabpanel" id="panel-security">
          <Card>
            <h2 className="mb-4 text-xl font-heading font-semibold text-slate-900">
              Alterar senha
            </h2>

            <form onSubmit={handleSubmitPassword(onSubmitPassword)} className="space-y-4" autoComplete="off">
              {passwordMutation.isSuccess ? (
                <div role="alert" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                  Senha alterada com sucesso.
                </div>
              ) : null}

              {passwordMutation.error ? (
                <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  {passwordMutation.error.response?.data?.detail || 'Não foi possível alterar a senha. Verifique a senha atual.'}
                </div>
              ) : null}

              <div>
                <label htmlFor="current_password" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Senha atual
                </label>
                <input
                  id="current_password"
                  type="password"
                  className="input"
                  {...registerPassword('current_password', { required: 'Senha atual é obrigatória.' })}
                />
                {passwordErrors.current_password ? (
                  <p className="mt-1 text-sm text-rose-600">{passwordErrors.current_password.message}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="new_password" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Nova senha
                </label>
                <input
                  id="new_password"
                  type="password"
                  className="input"
                  {...registerPassword('new_password', { required: 'Nova senha é obrigatória.', minLength: { value: 8, message: 'Senha deve ter pelo menos 8 caracteres.' } })}
                />
                {passwordErrors.new_password ? (
                  <p className="mt-1 text-sm text-rose-600">{passwordErrors.new_password.message}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="confirm_password" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Confirmar nova senha
                </label>
                <input
                  id="confirm_password"
                  type="password"
                  className="input"
                  {...registerPassword('confirm_password', {
                    required: 'Confirmação é obrigatória.',
                    validate: (value) => value === watch('new_password') || 'As senhas não conferem.',
                  })}
                />
                {passwordErrors.confirm_password ? (
                  <p className="mt-1 text-sm text-rose-600">{passwordErrors.confirm_password.message}</p>
                ) : null}
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={passwordMutation.isPending}>
                  {passwordMutation.isPending ? 'Alterando...' : 'Alterar senha'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  )
}
