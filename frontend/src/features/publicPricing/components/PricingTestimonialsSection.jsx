import { TESTIMONIALS } from '../constants/content'

export default function PricingTestimonialsSection({ systemName }) {
  return (
    <section className="py-16 px-6" style={{ background: '#ffffff', borderTop: '1px solid #d9e5e4', borderBottom: '1px solid #d9e5e4' }}>
      <div className="max-w-4xl mx-auto text-center">
        <p className="text-sm font-bold uppercase tracking-widest mb-10" style={{ color: '#566161' }}>Quem já usa o {systemName}</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {TESTIMONIALS.map(({ name, role, company, text }) => (
            <div key={name} className="rounded-2xl p-6 text-left" style={{ background: '#f6faf9', border: '1px solid #d9e5e4' }}>
              <p className="text-sm leading-relaxed mb-5" style={{ color: '#566161' }}>&quot;{text}&quot;</p>
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center font-heading font-extrabold text-sm"
                  style={{ background: 'linear-gradient(135deg,#1b6969,#025d5d)', color: '#e0fffe' }}
                >
                  {name[0]}
                </div>
                <div>
                  <p className="text-sm font-bold" style={{ color: '#2a3434' }}>{name}</p>
                  <p className="text-xs" style={{ color: '#566161' }}>{role} · {company}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}