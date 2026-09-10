function extractChecklistMinutes(line) {
  const pipePattern = /^(.*)\|\s*(\d+)\s*min(?:utos?)?$/i
  const parenthesisPattern = /^(.*)\((\d+)\s*min(?:utos?)?\)$/i
  const pipeMatch = pipePattern.exec(line)

  if (pipeMatch) {
    return {
      title: pipeMatch[1].trim(),
      estimated_minutes: Number.parseInt(pipeMatch[2], 10),
    }
  }

  const parenthesisMatch = parenthesisPattern.exec(line)
  if (parenthesisMatch) {
    return {
      title: parenthesisMatch[1].trim(),
      estimated_minutes: Number.parseInt(parenthesisMatch[2], 10),
    }
  }

  return null
}

export function normalizeChecklistItem(item) {
  if (typeof item === 'string') {
    const title = item.trim()
    return title ? { title, estimated_minutes: null, completed: false } : null
  }

  if (!item || typeof item !== 'object') {
    return null
  }

  const title = String(item.title || item.description || '').trim()
  if (!title) {
    return null
  }

  const estimatedMinutes = Number(item.estimated_minutes)

  return {
    title,
    description: item.description ? String(item.description).trim() : null,
    estimated_minutes: Number.isFinite(estimatedMinutes) ? estimatedMinutes : null,
    completed: Boolean(item.completed || item.done),
  }
}

export function formatChecklistForTextarea(items) {
  if (!Array.isArray(items)) {
    return ''
  }

  return items
    .map((item) => normalizeChecklistItem(item))
    .filter(Boolean)
    .map((item) => (item.estimated_minutes ? `${item.title} | ${item.estimated_minutes} min` : item.title))
    .join('\n')
}

export function parseChecklistTextarea(value) {
  return String(value || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parsed = extractChecklistMinutes(line)
      if (!parsed) {
        return {
          title: line,
          estimated_minutes: null,
          completed: false,
        }
      }

      return {
        title: parsed.title || line,
        estimated_minutes: Number.isInteger(parsed.estimated_minutes) ? parsed.estimated_minutes : null,
        completed: false,
      }
    })
}

export function sumChecklistMinutes(items) {
  return items.reduce((total, item) => total + (Number.isFinite(item.estimated_minutes) ? item.estimated_minutes : 0), 0)
}

export function getMemberDisplayName(member) {
  return member?.user_name || member?.user_email || `Usuário #${member?.user_id}`
}