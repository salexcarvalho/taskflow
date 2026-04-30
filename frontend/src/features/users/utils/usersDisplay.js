import { AVATAR_COLORS } from '../constants/usersDisplay'

export function getAvatarColor(str) {
  let hash = 0
  for (const char of (str || 'U')) hash = char.charCodeAt(0) + ((hash << 5) - hash)
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

export function getMemberName(member) {
  return member?.user_name || member?.user_email || 'Usuário'
}

export function getDisplayRole(role) {
  return role === 'owner' ? 'admin' : role
}

export function formatJoinedAt(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function formatDateTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function filterMembers(members, search, roleFilter) {
  const normalizedSearch = search.toLowerCase().trim()

  return members.filter((member) => {
    const name = getMemberName(member).toLowerCase()
    const email = (member.user_email || '').toLowerCase()
    const cpf = (member.cpf || '').toLowerCase()
    const phonePrimary = (member.phone_primary || '').toLowerCase()
    const phoneSecondary = (member.phone_secondary || '').toLowerCase()
    const city = (member.address_city || '').toLowerCase()
    const state = (member.address_state || '').toLowerCase()
    const matchSearch = !normalizedSearch || [name, email, cpf, phonePrimary, phoneSecondary, city, state]
      .some((value) => value.includes(normalizedSearch))
    const matchRole = !roleFilter || member.role === roleFilter
    return matchSearch && matchRole
  })
}