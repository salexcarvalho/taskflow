import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Button, Card } from '../components/ui'

export default function RegisterPage() {
  const navigate = useNavigate()
  const { setUser, refreshWorkspaces } = useAuth()
  const [error, setError] = useState(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: '',
      email: '',
      password: '',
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
      workspace_name: '',
      legal_name: '',
      cnpj: '',
      billing_email: '',
      workspace_phone_primary: '',
      workspace_phone_secondary: '',
      workspace_address_zipcode: '',
      workspace_address_street: '',
      workspace_address_number: '',
      workspace_address_complement: '',
      workspace_address_district: '',
      workspace_address_city: '',
      workspace_address_state: '',
    },
  })

  const onSubmit = async (data) => {
    setError(null)
    try {
      const normalizedData = Object.fromEntries(
        Object.entries(data).map(([key, value]) => {
          if (typeof value !== 'string') {
            return [key, value]
          }
          const trimmed = value.trim()
          if (key === 'name' || key === 'email' || key === 'password') {
            return [key, trimmed]
          }
          return [key, trimmed === '' ? null : trimmed]
        })
      )

      const response = await api.post('/auth/register', normalizedData)
      localStorage.setItem('access_token', response.data.access_token)
      localStorage.setItem('refresh_token', response.data.refresh_token)

      const meResponse = await api.get('/auth/me')
      setUser(meResponse.data)
      await refreshWorkspaces()
      navigate('/onboarding/plans?new=1')
    } catch (err) {
      setError(err.response?.data?.detail || 'Erro ao criar conta. Tente novamente.')
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-4xl">
        <div className="mb-6 text-center">
          <h1 className="text-3xl font-heading font-bold text-slate-900">TaskFlow</h1>
          <p className="mt-2 text-slate-600">Crie sua conta SaaS com dados pessoais e da empresa</p>
        </div>

        <Card>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" autoComplete="off">
            {error ? (
              <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </div>
            ) : null}

            <section className="space-y-4">
              <h2 className="text-lg font-heading font-semibold text-slate-900">Conta</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Nome completo *
                  </label>
                  <input
                    id="name"
                    className="input"
                    placeholder="Seu nome completo"
                    {...register('name', { required: 'Nome é obrigatório.' })}
                  />
                  {errors.name ? <p className="mt-1 text-sm text-rose-600">{errors.name.message}</p> : null}
                </div>

                <div>
                  <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Email *
                  </label>
                  <input
                    id="email"
                    type="email"
                    className="input"
                    placeholder="seu@email.com"
                    {...register('email', {
                      required: 'Email é obrigatório.',
                      pattern: { value: /^\S+@\S+$/i, message: 'Email inválido.' },
                    })}
                  />
                  {errors.email ? <p className="mt-1 text-sm text-rose-600">{errors.email.message}</p> : null}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Senha *
                  </label>
                  <input
                    id="password"
                    type="password"
                    className="input"
                    placeholder="Mínimo 8 caracteres"
                    {...register('password', {
                      required: 'Senha é obrigatória.',
                      minLength: { value: 8, message: 'Senha deve ter pelo menos 8 caracteres.' },
                    })}
                  />
                  {errors.password ? <p className="mt-1 text-sm text-rose-600">{errors.password.message}</p> : null}
                </div>

                <div>
                  <label htmlFor="workspace_name" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Nome do workspace
                  </label>
                  <input
                    id="workspace_name"
                    className="input"
                    placeholder="Ex.: Minha Empresa"
                    {...register('workspace_name')}
                  />
                </div>
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="text-lg font-heading font-semibold text-slate-900">Dados pessoais (PF)</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cpf" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    CPF
                  </label>
                  <input id="cpf" className="input" placeholder="000.000.000-00" {...register('cpf')} />
                </div>

                <div>
                  <label htmlFor="phone_primary" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Telefone principal
                  </label>
                  <input id="phone_primary" className="input" placeholder="(00) 00000-0000" {...register('phone_primary')} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="phone_secondary" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Telefone secundário
                  </label>
                  <input id="phone_secondary" className="input" placeholder="(00) 00000-0000" {...register('phone_secondary')} />
                </div>

                <div>
                  <label htmlFor="address_zipcode" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    CEP
                  </label>
                  <input id="address_zipcode" className="input" placeholder="00000-000" {...register('address_zipcode')} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[2fr_1fr_1fr]">
                <div>
                  <label htmlFor="address_street" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Rua
                  </label>
                  <input id="address_street" className="input" {...register('address_street')} />
                </div>

                <div>
                  <label htmlFor="address_number" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Número
                  </label>
                  <input id="address_number" className="input" {...register('address_number')} />
                </div>

                <div>
                  <label htmlFor="address_state" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    UF
                  </label>
                  <input id="address_state" maxLength={2} className="input" placeholder="SP" {...register('address_state')} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="address_complement" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Complemento
                  </label>
                  <input id="address_complement" className="input" {...register('address_complement')} />
                </div>

                <div>
                  <label htmlFor="address_district" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Bairro
                  </label>
                  <input id="address_district" className="input" {...register('address_district')} />
                </div>

                <div>
                  <label htmlFor="address_city" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Cidade
                  </label>
                  <input id="address_city" className="input" {...register('address_city')} />
                </div>
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="text-lg font-heading font-semibold text-slate-900">Dados da empresa (PJ)</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="legal_name" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Razão social
                  </label>
                  <input id="legal_name" className="input" {...register('legal_name')} />
                </div>

                <div>
                  <label htmlFor="cnpj" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    CNPJ
                  </label>
                  <input id="cnpj" className="input" placeholder="00.000.000/0000-00" {...register('cnpj')} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="billing_email" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Email de cobrança
                  </label>
                  <input id="billing_email" type="email" className="input" {...register('billing_email')} />
                </div>

                <div>
                  <label htmlFor="workspace_phone_primary" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Telefone empresa
                  </label>
                  <input id="workspace_phone_primary" className="input" placeholder="(00) 00000-0000" {...register('workspace_phone_primary')} />
                </div>

                <div>
                  <label htmlFor="workspace_phone_secondary" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Telefone secundário
                  </label>
                  <input id="workspace_phone_secondary" className="input" placeholder="(00) 00000-0000" {...register('workspace_phone_secondary')} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_2fr_1fr_1fr]">
                <div>
                  <label htmlFor="workspace_address_zipcode" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    CEP empresa
                  </label>
                  <input id="workspace_address_zipcode" className="input" placeholder="00000-000" {...register('workspace_address_zipcode')} />
                </div>

                <div>
                  <label htmlFor="workspace_address_street" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Rua
                  </label>
                  <input id="workspace_address_street" className="input" {...register('workspace_address_street')} />
                </div>

                <div>
                  <label htmlFor="workspace_address_number" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Número
                  </label>
                  <input id="workspace_address_number" className="input" {...register('workspace_address_number')} />
                </div>

                <div>
                  <label htmlFor="workspace_address_state" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    UF
                  </label>
                  <input id="workspace_address_state" maxLength={2} className="input" placeholder="SP" {...register('workspace_address_state')} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="workspace_address_complement" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Complemento
                  </label>
                  <input id="workspace_address_complement" className="input" {...register('workspace_address_complement')} />
                </div>

                <div>
                  <label htmlFor="workspace_address_district" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Bairro
                  </label>
                  <input id="workspace_address_district" className="input" {...register('workspace_address_district')} />
                </div>

                <div>
                  <label htmlFor="workspace_address_city" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Cidade
                  </label>
                  <input id="workspace_address_city" className="input" {...register('workspace_address_city')} />
                </div>
              </div>
            </section>

            <div className="flex flex-col gap-2 border-t border-slate-200 pt-4">
              <Button type="submit">
                Criar conta
              </Button>
              <p className="text-center text-sm text-slate-600">
                Já tem conta?{' '}
                <Link to="/login" className="font-semibold text-slate-900 hover:underline">
                  Fazer login
                </Link>
              </p>
            </div>
          </form>
        </Card>
      </div>
    </div>
  )
}
