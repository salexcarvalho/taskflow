import { useState } from 'react'
import { Card } from '../components/ui'

const STORAGE_KEY = 'tf_support_content'

const SECTIONS = [
  {
    key: 'privacy',
    label: 'Política de Privacidade',
    description: 'Exibida no widget de suporte e acessível a todos os usuários.',
    placeholder: 'Descreva como os dados dos usuários são coletados, armazenados e utilizados...',
  },
  {
    key: 'terms',
    label: 'Termos de Uso',
    description: 'Condições de uso da plataforma aceitas pelos usuários ao criar conta.',
    placeholder: 'Descreva as regras, responsabilidades e limitações de uso do sistema...',
  },
  {
    key: 'help',
    label: 'Conteúdo de Suporte',
    description: 'Texto de ajuda exibido na aba Ajuda do widget de suporte.',
    placeholder: 'Descreva como obter ajuda, canais de suporte disponíveis, horários de atendimento...',
  },
]

function getStoredContent() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
  } catch {
    return {}
  }
}

function saveContent(updates) {
  const existing = getStoredContent()
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...existing, ...updates }))
}

export default function AdminContentPage() {
  const stored = getStoredContent()
  const [values, setValues] = useState({
    privacy: stored.privacy || '',
    terms: stored.terms || '',
    help: stored.help || '',
  })
  const [saved, setSaved] = useState({})

  function handleSave(key) {
    saveContent({ [key]: values[key] })
    setSaved((prev) => ({ ...prev, [key]: true }))
    setTimeout(() => setSaved((prev) => ({ ...prev, [key]: false })), 2500)
  }

  return (
    <div className="space-y-6">
      <Card className="page-hero page-hero-tight relative overflow-hidden border-transparent bg-gradient-to-r from-[color:var(--color-primary-dark)] to-[color:var(--color-primary)] text-white">
        <div className="hero-decoration pointer-events-none absolute right-0 top-0 h-32 w-32 rounded-full bg-white/15 blur-2xl" aria-hidden="true" />
        <div className="relative max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-100">Administração</p>
          <h1 className="text-2xl font-heading font-bold text-white">Conteúdo Institucional</h1>
          <p className="text-sm text-cyan-50/90">
            Gerencie os textos de Política de Privacidade, Termos de Uso e Suporte exibidos no sistema.
          </p>
        </div>
      </Card>

      <div className="space-y-5">
        {SECTIONS.map(({ key, label, description, placeholder }) => (
          <Card key={key} className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-heading font-semibold text-[color:var(--text-primary)]">{label}</h2>
                <p className="mt-0.5 text-sm text-[color:var(--text-muted)]">{description}</p>
              </div>
              <button
                type="button"
                onClick={() => handleSave(key)}
                className={`btn shrink-0 text-sm transition-all ${
                  saved[key]
                    ? 'btn-secondary border-emerald-300 bg-emerald-50 text-emerald-700'
                    : 'btn-primary'
                }`}
              >
                {saved[key] ? (
                  <span className="flex items-center gap-1.5">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-4 w-4" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    Salvo
                  </span>
                ) : 'Salvar'}
              </button>
            </div>

            <textarea
              value={values[key]}
              onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))}
              placeholder={placeholder}
              rows={8}
              className="input w-full resize-y rounded-xl text-sm leading-relaxed"
              aria-label={label}
            />

            <p className="text-xs text-[color:var(--text-muted)]">
              {values[key].length} caracteres
            </p>
          </Card>
        ))}
      </div>

      <Card className="border-dashed bg-[color:var(--bg-elevated)]/60">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[color:var(--color-primary-light)]">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-[color:var(--color-primary-dark)]" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4M12 8h.01" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-semibold text-[color:var(--text-primary)]">Integração futura</p>
            <p className="mt-0.5 text-sm text-[color:var(--text-muted)]">
              O conteúdo está salvo localmente. Em uma versão futura, será sincronizado via API e disponibilizado globalmente para todos os workspaces.
            </p>
          </div>
        </div>
      </Card>
    </div>
  )
}
