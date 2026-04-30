export const registerDefaultValues = {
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
}

export function normalizeRegisterPayload(data) {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => {
      if (typeof value !== 'string') return [key, value]
      const trimmed = value.trim()
      if (key === 'name' || key === 'email' || key === 'password') return [key, trimmed]
      return [key, trimmed === '' ? null : trimmed]
    }),
  )
}