import { formatCEP, formatCPF, formatStateCode } from '../../../utils/brFields'

export const profileDefaultValues = {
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
}

export function buildProfileFormValues(profile) {
  return {
    name: profile?.name || '',
    cpf: formatCPF(profile?.cpf || ''),
    phone_primary: profile?.phone_primary || '',
    phone_secondary: profile?.phone_secondary || '',
    address_zipcode: formatCEP(profile?.address_zipcode || ''),
    address_street: profile?.address_street || '',
    address_number: profile?.address_number || '',
    address_complement: profile?.address_complement || '',
    address_district: profile?.address_district || '',
    address_city: profile?.address_city || '',
    address_state: formatStateCode(profile?.address_state || ''),
  }
}