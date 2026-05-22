import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { useBrand } from '../context/BrandContext'
import CookiePreferencesLink from '../components/consent/CookiePreferencesLink'
import { SUPPORT_EMAIL, mailto } from '../lib/branding'
import { getPublishedDocument } from '../api/legal'

const KEY_MAP = {
  terms: 'terms_of_use',
  privacy: 'privacy_policy',
}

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

export default function PublicLegalPage() {
  const { pathname } = useLocation()
  const brand = useBrand()
  const type = pathname.includes('terms') ? 'terms' : 'privacy'
  const meta = META[type]
  const systemName = brand.systemName
  const logo = brand.logoLightUrl || brand.logoUrl

  const [content, setContent] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const docKey = KEY_MAP[type]
    getPublishedDocument(docKey)
      .then((doc) => setContent(doc.content))
      .catch(() => setContent(null))
      .finally(() => setLoading(false))
  }, [type])

  const displayContent = content ?? meta.fallback

  return (
    <div className="flex flex-col min-h-screen" style={{ background: '#f6faf9', color: '#2a3434' }}>
      <header
        className="sticky top-0 z-50 flex items-center justify-between px-6 lg:px-16 py-4"
        style={{ background: 'rgba(246,250,249,0.92)', backdropFilter: 'blur(12px)', borderBottom: '1px solid #d9e5e4' }}
      >
        <Link to="/" className="flex items-center gap-3 no-underline">
          {logo ? (
            <img src={logo} alt={systemName} className="max-w-[11rem] object-contain" />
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
            {loading ? (
              <div className="flex justify-center py-8" aria-live="polite">
                <output
                  className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-cyan-600"
                  aria-label="Carregando documento"
                />
              </div>
            ) : content ? (
              <div className="prose prose-slate max-w-none text-base leading-relaxed" style={{ color: '#566161' }}>
                <ReactMarkdown
                  components={{
                    h1: ({ children }) => <h1 style={{ color: '#2a3434', fontSize: '1.5rem', fontWeight: 800, marginBottom: '1rem', marginTop: '1.5rem' }}>{children}</h1>,
                    h2: ({ children }) => <h2 style={{ color: '#2a3434', fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.75rem', marginTop: '1.5rem', borderBottom: '1px solid #d9e5e4', paddingBottom: '0.25rem' }}>{children}</h2>,
                    h3: ({ children }) => <h3 style={{ color: '#2a3434', fontSize: '1rem', fontWeight: 600, marginBottom: '0.5rem', marginTop: '1rem' }}>{children}</h3>,
                    p: ({ children }) => <p style={{ marginBottom: '0.875rem', color: '#566161' }}>{children}</p>,
                    ul: ({ children }) => <ul style={{ paddingLeft: '1.5rem', marginBottom: '0.875rem', listStyleType: 'disc' }}>{children}</ul>,
                    ol: ({ children }) => <ol style={{ paddingLeft: '1.5rem', marginBottom: '0.875rem', listStyleType: 'decimal' }}>{children}</ol>,
                    li: ({ children }) => <li style={{ marginBottom: '0.25rem', color: '#566161' }}>{children}</li>,
                    strong: ({ children }) => <strong style={{ color: '#2a3434', fontWeight: 600 }}>{children}</strong>,
                    em: ({ children }) => <em style={{ color: '#566161' }}>{children}</em>,
                    hr: () => <hr style={{ border: 'none', borderTop: '1px solid #d9e5e4', margin: '1.5rem 0' }} />,
                    blockquote: ({ children }) => <blockquote style={{ borderLeft: '3px solid #1b6969', paddingLeft: '1rem', color: '#566161', fontStyle: 'italic', margin: '1rem 0' }}>{children}</blockquote>,
                    table: ({ children }) => <div style={{ overflowX: 'auto', marginBottom: '1rem' }}><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>{children}</table></div>,
                    thead: ({ children }) => <thead style={{ background: '#f6faf9' }}>{children}</thead>,
                    th: ({ children }) => <th style={{ padding: '0.5rem 0.75rem', textAlign: 'left', borderBottom: '2px solid #d9e5e4', color: '#2a3434', fontWeight: 600, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{children}</th>,
                    td: ({ children }) => <td style={{ padding: '0.5rem 0.75rem', borderBottom: '1px solid #d9e5e4', color: '#566161' }}>{children}</td>,
                    a: ({ href, children }) => <a href={href} style={{ color: '#1b6969', textDecoration: 'underline' }} target="_blank" rel="noopener noreferrer">{children}</a>,
                    code: ({ children }) => <code style={{ background: '#f6faf9', padding: '0.1rem 0.3rem', borderRadius: '3px', fontSize: '0.85em', color: '#1b6969' }}>{children}</code>,
                  }}
                >
                  {content}
                </ReactMarkdown>
              </div>
            ) : (
              <p className="whitespace-pre-wrap text-base leading-relaxed" style={{ color: '#566161' }}>
                {meta.fallback}
              </p>
            )}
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
        <span>© {new Date().getFullYear()} {systemName}</span>
        <span className="mx-2 opacity-30">·</span>
        <CookiePreferencesLink style={{ color: 'inherit' }} />
      </footer>
    </div>
  )
}
