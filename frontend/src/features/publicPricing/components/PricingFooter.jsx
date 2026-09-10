import { Link } from 'react-router-dom'
import { mailto, SUPPORT_EMAIL } from '../../../lib/branding'
import CookiePreferencesLink from '../../../components/consent/CookiePreferencesLink'

export default function PricingFooter({ logo, systemName }) {
  return (
    <footer className="px-6 lg:px-16 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm" style={{ background: '#f6faf9', borderTop: '1px solid #d9e5e4', color: '#566161' }}>
      <div className="flex items-center gap-3">
        {logo ? (
          <img src={logo} alt={systemName} className="h-7 max-w-[9rem] object-contain" />
        ) : (
          <span className="font-heading font-bold" style={{ color: '#1b6969' }}>{systemName}</span>
        )}
        <span style={{ color: '#d9e5e4' }}>·</span>
        <span>© {new Date().getFullYear()}</span>
      </div>
      <div className="flex items-center gap-6">
        <Link to="/privacy" className="hover:underline" style={{ color: 'inherit' }}>Privacidade</Link>
        <Link to="/terms" className="hover:underline" style={{ color: 'inherit' }}>Termos de Uso</Link>
        <CookiePreferencesLink style={{ color: 'inherit' }} />
        <a href={mailto(SUPPORT_EMAIL)} className="hover:underline" style={{ color: 'inherit' }}>Suporte</a>
        <Link to="/login" className="hover:underline" style={{ color: 'inherit' }}>Login</Link>
      </div>
    </footer>
  )
}