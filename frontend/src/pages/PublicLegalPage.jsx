import { Link, useLocation } from 'react-router-dom'
import { useBrand } from '../context/BrandContext'
import { SUPPORT_EMAIL, mailto } from '../lib/branding'

const STORAGE_KEY = 'tf_support_content'

const META = {
  privacy: {
    title: 'Política de Privacidade',
    fallback: 'A Política de Privacidade ainda não foi configurada pelo administrador do sistema.\n\nPara mais informações, entre em contato pelo suporte.',
  },
  terms: {
    title: 'Termos de Uso',
    fallback: 'Os Termos de Uso ainda não foram configurados pelo administrador do sistema.\n\nPara mais informações, entre em contato pelo suporte.',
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
  const brand = useBrand()
  const type = pathname.includes('terms') ? 'terms' : 'privacy'
  const meta = META[type]
  const content = getContent(type) || meta.fallback
  const systemName = brand.systemName
  const logo = brand.logoLightUrl || brand.logoUrl

  return (
    <div className="flex flex-col min-h-screen" style={{ background: '#f6faf9', color: '#2a3434' }}>
      <header
        className="sticky top-0 z-50 flex items-center justify-between px-6 lg:px-16 py-4"
        style={{ background: 'rgba(246,250,249,0.92)', backdropFilter: 'blur(12px)', borderBottom: '1px solid #d9e5e4' }}
      >
        <Link to="/" className="flex items-center gap-3 no-underline">
          {logo ? (
            <img src={logo} alt={systemName} className="h-9 max-w-[11rem] object-contain" />
          ) : (
            <span className="font-heading text-xl font-extrabold tracking-tight" style={{ color: '#1b6969' }}>{systemName}</span>
          )}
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
            <a href={mailto(SUPPORT_EMAIL)} className="hover:underline" style={{ color: '#1b6969' }}>Suporte</a>
          </div>
        </div>
      </main>

      <footer
        className="px-6 lg:px-16 py-6 text-center text-sm"
        style={{ borderTop: '1px solid #d9e5e4', color: '#566161' }}
      >
        © {new Date().getFullYear()} {systemName}
      </footer>
    </div>
  )
}
