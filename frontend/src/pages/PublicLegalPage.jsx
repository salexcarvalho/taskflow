import { Link, useLocation } from 'react-router-dom'

const STORAGE_KEY = 'tf_support_content'

const META = {
  privacy: {
    title: 'Política de Privacidade',
    fallback: 'A Política de Privacidade ainda não foi configurada pelo administrador do sistema.\n\nPara mais informações, entre em contato via suporte@taskflow.io.',
  },
  terms: {
    title: 'Termos de Uso',
    fallback: 'Os Termos de Uso ainda não foram configurados pelo administrador do sistema.\n\nPara mais informações, entre em contato via suporte@taskflow.io.',
  },
}

function getContent(key) {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    return stored[key] || null
  } catch {
    return null
  }
}

export default function PublicLegalPage() {
  const { pathname } = useLocation()
  const type = pathname.includes('terms') ? 'terms' : 'privacy'
  const meta = META[type]
  const content = getContent(type) || meta.fallback

  return (
    <div className="flex flex-col min-h-screen" style={{ background: '#f6faf9', color: '#2a3434' }}>
      <header
        className="sticky top-0 z-50 flex items-center justify-between px-6 lg:px-16 py-4"
        style={{ background: 'rgba(246,250,249,0.92)', backdropFilter: 'blur(12px)', borderBottom: '1px solid #d9e5e4' }}
      >
        <Link to="/" className="flex items-center gap-3 no-underline">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg,#1b6969,#025d5d)', color: '#e0fffe' }}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
              <path d="M5 7h9M5 12h14M5 17h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <circle cx="19" cy="17" r="3" stroke="currentColor" strokeWidth="1.8" />
              <path d="M17.8 17l.8 1 1.6-1.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span className="font-heading text-xl font-extrabold tracking-tight" style={{ color: '#1b6969' }}>TaskFlow</span>
        </Link>
        <Link
          to="/login"
          className="px-4 py-2 rounded-full text-sm font-bold transition-colors hover:opacity-70"
          style={{ color: '#1b6969' }}
        >
          Entrar
        </Link>
      </header>

      <main className="flex-1 px-6 lg:px-16 py-16">
        <div className="max-w-2xl mx-auto">
          <nav className="mb-6 text-sm" style={{ color: '#566161' }}>
            <Link to="/" className="hover:underline" style={{ color: '#1b6969' }}>Início</Link>
            <span className="mx-2">·</span>
            <span>{meta.title}</span>
          </nav>

          <h1 className="font-heading text-4xl font-extrabold tracking-tight mb-8" style={{ color: '#2a3434' }}>
            {meta.title}
          </h1>

          <div
            className="rounded-2xl p-8"
            style={{ background: '#ffffff', border: '1px solid #d9e5e4' }}
          >
            <p className="whitespace-pre-wrap text-base leading-relaxed" style={{ color: '#566161' }}>
              {content}
            </p>
          </div>

          <div className="mt-8 flex gap-4 text-sm" style={{ color: '#566161' }}>
            {type !== 'privacy' && (
              <Link to="/privacy" className="hover:underline" style={{ color: '#1b6969' }}>Política de Privacidade</Link>
            )}
            {type !== 'terms' && (
              <Link to="/terms" className="hover:underline" style={{ color: '#1b6969' }}>Termos de Uso</Link>
            )}
            <a href="mailto:suporte@taskflow.io" className="hover:underline" style={{ color: '#1b6969' }}>Suporte</a>
          </div>
        </div>
      </main>

      <footer
        className="px-6 lg:px-16 py-6 text-center text-sm"
        style={{ borderTop: '1px solid #d9e5e4', color: '#566161' }}
      >
        © {new Date().getFullYear()} TaskFlow
      </footer>
    </div>
  )
}
