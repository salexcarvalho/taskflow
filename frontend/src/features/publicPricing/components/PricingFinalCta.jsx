import { Link } from 'react-router-dom'
import { mailto, SALES_EMAIL } from '../../../lib/branding'

export default function PricingFinalCta({ systemName }) {
  return (
    <section className="py-20 px-6 text-center" style={{ background: '#1b6969' }}>
      <div className="max-w-xl mx-auto">
        <h2 className="font-heading text-4xl font-extrabold tracking-tight mb-4" style={{ color: '#e0fffe' }}>
          Coloque o {systemName} para operar a seu favor
        </h2>
        <p className="text-lg mb-10" style={{ color: 'rgba(224,255,254,0.75)' }}>
          Crie sua conta, configure seu workspace e veja por que o {systemName} funciona melhor quando execução e automação precisam conviver no mesmo sistema.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            to="/register"
            className="px-8 py-4 rounded-full font-bold text-base transition-all hover:opacity-90 active:scale-[0.98]"
            style={{ background: '#a8efee', color: '#025d5d', boxShadow: '0 8px 24px rgba(0,0,0,0.2)' }}
          >
            Iniciar avaliação gratuita
          </Link>
          <a
            href={mailto(SALES_EMAIL, `Demo ${systemName}`)}
            className="px-8 py-4 rounded-full font-bold text-base transition-all hover:opacity-80"
            style={{ border: '1px solid rgba(168,239,238,0.4)', color: '#e0fffe' }}
          >
            Solicitar demo
          </a>
        </div>
      </div>
    </section>
  )
}