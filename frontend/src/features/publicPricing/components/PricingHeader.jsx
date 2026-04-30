import { Link } from 'react-router-dom'

export default function PricingHeader({ logo, systemName }) {
  return (
    <header className="sticky top-0 z-50 flex items-center justify-between px-6 lg:px-16 py-4" style={{ background: 'rgba(246,250,249,0.92)', backdropFilter: 'blur(12px)', borderBottom: '1px solid #d9e5e4' }}>
      <Link to="/" className="flex items-center gap-3 no-underline">
        {logo ? (
          <img src={logo} alt={systemName} className="h-9 max-w-[11rem] object-contain" />
        ) : (
          <span className="font-heading text-xl font-extrabold tracking-tight" style={{ color: '#1b6969' }}>{systemName}</span>
        )}
      </Link>

      <nav className="hidden md:flex items-center gap-8">
        <a href="#diferenciais" className="text-sm font-semibold" style={{ color: '#1b6969' }}>Diferenciais</a>
        <a href="#produto" className="text-sm font-semibold" style={{ color: '#1b6969' }}>Produto</a>
        <a href="#como-funciona" className="text-sm font-semibold" style={{ color: '#1b6969' }}>Como funciona</a>
        <a href="#planos" className="text-sm font-semibold" style={{ color: '#1b6969' }}>Planos</a>
      </nav>

      <div className="flex items-center gap-3">
        <Link
          to="/login"
          className="px-4 py-2 rounded-full text-sm font-bold transition-colors hover:opacity-70"
          style={{ color: '#1b6969' }}
        >
          Entrar
        </Link>
        <Link
          to="/register"
          className="px-5 py-2 rounded-full text-sm font-bold transition-all hover:opacity-90 active:scale-[0.98]"
          style={{ background: 'linear-gradient(90deg,#1b6969,#025d5d)', color: '#e0fffe', boxShadow: '0 4px 14px rgba(27,105,105,0.3)' }}
        >
          Testar agora
        </Link>
      </div>
    </header>
  )
}