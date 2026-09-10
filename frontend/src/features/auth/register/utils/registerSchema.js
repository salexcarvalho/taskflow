import { z } from 'zod'

function onlyDigits(value) {
  return String(value || '').replace(/\D/g, '')
}

function isValidCpf(value) {
  const digits = onlyDigits(value)
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false
  let sum = 0
  for (let i = 0; i < 9; i += 1) sum += Number(digits[i]) * (10 - i)
  let digit1 = ((sum * 10) % 11) % 10
  if (digit1 !== Number(digits[9])) return false
  sum = 0
  for (let i = 0; i < 10; i += 1) sum += Number(digits[i]) * (11 - i)
  const digit2 = ((sum * 10) % 11) % 10
  return digit2 === Number(digits[10])
}

function isValidCnpj(value) {
  const digits = onlyDigits(value)
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) return false
  const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  const sum1 = weights1.reduce((acc, w, i) => acc + Number(digits[i]) * w, 0)
  const digit1 = (sum1 % 11) % 10
  const sum2 = weights2.reduce((acc, w, i) => acc + Number(digits[i]) * w, 0)
  const digit2 = (sum2 % 11) % 10
  return digit1 === Number(digits[12]) && digit2 === Number(digits[13])
}

const optionalString = z.string().optional().or(z.literal(''))

const optionalCpf = optionalString.refine(
  (value) => !value || isValidCpf(value),
  'CPF inválido',
)

const optionalCnpj = optionalString.refine(
  (value) => !value || isValidCnpj(value),
  'CNPJ inválido',
)

const optionalZipcode = optionalString.refine(
  (value) => !value || onlyDigits(value).length === 8,
  'CEP deve conter 8 dígitos',
)

const optionalPhone = optionalString.refine(
  (value) => !value || (onlyDigits(value).length >= 10 && onlyDigits(value).length <= 11),
  'Telefone deve ter 10 ou 11 dígitos (com DDD)',
)

const optionalEmail = optionalString.refine(
  (value) => !value || z.string().email().safeParse(value).success,
  'E-mail inválido',
)

export const registerSchema = z.object({
  name: z.string().min(2, 'Informe seu nome completo'),
  email: z.string().email('E-mail inválido'),
  password: z.string().min(8, 'Senha deve ter pelo menos 8 caracteres'),
  cpf: optionalCpf,
  phone_primary: optionalPhone,
  phone_secondary: optionalPhone,
  address_zipcode: optionalZipcode,
  address_street: optionalString,
  address_number: optionalString,
  address_complement: optionalString,
  address_district: optionalString,
  address_city: optionalString,
  address_state: optionalString,
  workspace_name: optionalString,
  legal_name: optionalString,
  cnpj: optionalCnpj,
  billing_email: optionalEmail,
  workspace_phone_primary: optionalPhone,
  workspace_phone_secondary: optionalPhone,
  workspace_address_zipcode: optionalZipcode,
  workspace_address_street: optionalString,
  workspace_address_number: optionalString,
  workspace_address_complement: optionalString,
  workspace_address_district: optionalString,
  workspace_address_city: optionalString,
  workspace_address_state: optionalString,
})
