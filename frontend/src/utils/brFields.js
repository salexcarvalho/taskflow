export function digitsOnly(value = '') {
  return String(value ?? '').replace(/\D/g, '')
}

export function formatCPF(value = '') {
  const digits = digitsOnly(value).slice(0, 11)

  if (digits.length <= 3) return digits
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`
}

export function formatCNPJ(value = '') {
  const digits = digitsOnly(value).slice(0, 14)

  if (digits.length <= 2) return digits
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`
  if (digits.length <= 12) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`
}

export function formatCEP(value = '') {
  const digits = digitsOnly(value).slice(0, 8)

  if (digits.length <= 5) return digits
  return `${digits.slice(0, 5)}-${digits.slice(5)}`
}

export function formatCpfOrCnpj(value = '') {
  const digits = digitsOnly(value)
  return digits.length <= 11 ? formatCPF(digits) : formatCNPJ(digits)
}

export function formatStateCode(value = '') {
  return String(value ?? '').replace(/[^a-z]/gi, '').toUpperCase().slice(0, 2)
}

export function createMaskHandler(formatter) {
  return (event) => {
    event.target.value = formatter(event.target.value)
  }
}

export function isValidCPF(value = '') {
  const digits = digitsOnly(value)

  if (digits.length !== 11 || digits === digits[0]?.repeat(11)) {
    return false
  }

  let total = 0
  for (let index = 0; index < 9; index += 1) {
    total += Number(digits[index]) * (10 - index)
  }

  const digit1 = (total * 10 % 11) % 10
  if (digit1 !== Number(digits[9])) {
    return false
  }

  total = 0
  for (let index = 0; index < 10; index += 1) {
    total += Number(digits[index]) * (11 - index)
  }

  const digit2 = (total * 10 % 11) % 10
  return digit2 === Number(digits[10])
}

export function isValidCNPJ(value = '') {
  const digits = digitsOnly(value)

  if (digits.length !== 14 || digits === digits[0]?.repeat(14)) {
    return false
  }

  const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]

  const total1 = weights1.reduce((sum, weight, index) => sum + Number(digits[index]) * weight, 0)
  const digit1 = (total1 % 11) % 10

  const total2 = weights2.reduce((sum, weight, index) => sum + Number(digits[index]) * weight, 0)
  const digit2 = (total2 % 11) % 10

  return digit1 === Number(digits[12]) && digit2 === Number(digits[13])
}

export function validateCPFField(value) {
  const digits = digitsOnly(value)

  if (!digits) return true
  if (digits.length !== 11) return 'CPF deve conter 11 dígitos.'
  return isValidCPF(digits) || 'CPF inválido.'
}

export function validateCNPJField(value) {
  const digits = digitsOnly(value)

  if (!digits) return true
  if (digits.length !== 14) return 'CNPJ deve conter 14 dígitos.'
  return isValidCNPJ(digits) || 'CNPJ inválido.'
}

export function validateCEPField(value) {
  const digits = digitsOnly(value)

  if (!digits) return true
  return digits.length === 8 || 'CEP deve conter 8 dígitos.'
}

export function validateCpfOrCnpjField(value) {
  const digits = digitsOnly(value)

  if (!digits) return true
  if (digits.length <= 11) return validateCPFField(digits)
  return validateCNPJField(digits)
}