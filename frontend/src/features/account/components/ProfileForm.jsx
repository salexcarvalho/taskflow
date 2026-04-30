import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { Button, Card } from '../../../components/ui'
import { buildProfileFormValues, profileDefaultValues } from '../constants/profileForm'

export default function ProfileForm({ mutation, onSubmit, profile }) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ defaultValues: profileDefaultValues })

  useEffect(() => {
    if (profile) reset(buildProfileFormValues(profile))
  }, [profile, reset])

  return (
    <div role="tabpanel" id="panel-profile">
      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" autoComplete="off">
          {mutation.error ? (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              Não foi possível atualizar o perfil. Tente novamente.
            </div>
          ) : null}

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
            placeholder="000.000.000-00"
            registration={register('cpf')}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="phone_primary" label="Telefone principal" placeholder="(00) 00000-0000" registration={register('phone_primary')} />
            <FormField id="phone_secondary" label="Telefone secundário" placeholder="(00) 00000-0000" registration={register('phone_secondary')} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="address_zipcode" label="CEP" placeholder="00000-000" registration={register('address_zipcode')} />
            <FormField id="address_state" label="Estado" maxLength={2} placeholder="SP" registration={register('address_state')} />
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
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Salvando...' : 'Salvar alterações'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}

function FormField({ error, id, label, maxLength, placeholder, registration }) {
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
        {...registration}
      />
      {error ? (
        <p className="mt-1 text-sm text-rose-600">{error}</p>
      ) : null}
    </div>
  )
}