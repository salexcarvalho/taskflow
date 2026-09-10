import { mailto, SUPPORT_EMAIL } from '../../../lib/branding'
import { getFaqItems } from '../constants/content'
import { FaqItem } from './PricingPrimitives'

export default function PricingFaqSection({ systemName }) {
  const faqItems = getFaqItems(systemName)

  return (
    <section className="py-20 px-6 lg:px-16">
      <div className="max-w-2xl mx-auto">
        <p className="text-sm font-bold uppercase tracking-widest mb-3 text-center" style={{ color: '#566161' }}>FAQ</p>
        <h2 className="font-heading text-3xl font-extrabold tracking-tight text-center mb-10" style={{ color: '#2a3434' }}>
          Perguntas frequentes
        </h2>
        <div className="space-y-3">
          {faqItems.map((item) => (
            <FaqItem key={item.q} q={item.q} a={item.a} />
          ))}
        </div>

        <div className="mt-10 rounded-2xl px-8 py-6 text-center" style={{ background: '#f0fafa', border: '1px solid #d9e5e4' }}>
          <p className="text-sm font-semibold mb-1" style={{ color: '#2a3434' }}>Ainda tem dúvidas?</p>
          <p className="text-sm mb-4" style={{ color: '#566161' }}>Nossa equipe responde sobre onboarding, pricing e operação em até 24h úteis.</p>
          <a
            href={mailto(SUPPORT_EMAIL)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold transition-all hover:opacity-80 cursor-pointer"
            style={{ background: '#1b6969', color: '#e0fffe' }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
              <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
            </svg>
            Falar com especialista
          </a>
        </div>
      </div>
    </section>
  )
}