import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import * as billingApi from '../api/billing'
import { normalizePlanCatalog } from '../lib/planCatalog'
import { useBrand } from '../context/BrandContext'
import { SALES_EMAIL, mailto } from '../lib/branding'
import PricingFaqSection from '../features/publicPricing/components/PricingFaqSection'
import PricingFeaturesSection from '../features/publicPricing/components/PricingFeaturesSection'
import PricingFinalCta from '../features/publicPricing/components/PricingFinalCta'
import PricingFooter from '../features/publicPricing/components/PricingFooter'
import PricingHowItWorksSection from '../features/publicPricing/components/PricingHowItWorksSection'
import PricingHeader from '../features/publicPricing/components/PricingHeader'
import PricingHeroSection from '../features/publicPricing/components/PricingHeroSection'
import PricingPlansSection from '../features/publicPricing/components/PricingPlansSection'
import PricingShowcaseSection from '../features/publicPricing/components/PricingShowcaseSection'
import PricingValueProofSection from '../features/publicPricing/components/PricingValueProofSection'
import heroImage from '../../tmp-test-screenshots/03-dashboard-brand.png'

const RECOMMENDED_NAME = 'Planivus'
const PRODUCT_CATEGORY = 'AI Automation OS'

export default function PublicPricingPage() {
  const [annual, setAnnual] = useState(false)
  const navigate = useNavigate()
  const brand = useBrand()
  const brandSystemName = String(brand.systemName || '').trim()
  const systemName = !brandSystemName || ['taskflow', 'sistema'].includes(brandSystemName.toLowerCase())
    ? RECOMMENDED_NAME
    : brandSystemName
  const logo = brand.logoLightUrl || brand.logoUrl
  const plansQuery = useQuery({
    queryKey: ['billing', 'public-plans'],
    queryFn: billingApi.getPlans,
  })

  const plans = useMemo(() => normalizePlanCatalog(plansQuery.data), [plansQuery.data])

  const handleSelect = (plan) => {
    if (plan.contact_sales || plan.monthly_price_brl == null) {
      window.open(mailto(SALES_EMAIL, `Enterprise Plan ${systemName}`), '_blank', 'noopener,noreferrer')
      return
    }
    navigate('/register')
  }

  return (
    <div className="flex flex-col min-h-screen" style={{ background: '#f6faf9', color: '#2a3434' }}>
      <PricingHeader logo={logo} systemName={systemName} />

      <main>
        <PricingHeroSection annual={annual} heroImage={heroImage} onAnnualChange={setAnnual} productCategory={PRODUCT_CATEGORY} systemName={systemName} />
        <PricingFeaturesSection systemName={systemName} />
        <PricingShowcaseSection systemName={systemName} />
        <PricingHowItWorksSection />
        <PricingValueProofSection systemName={systemName} />
        <PricingPlansSection annual={annual} onSelect={handleSelect} plans={plans} plansQuery={plansQuery} systemName={systemName} />
        <PricingFaqSection systemName={systemName} />
        <PricingFinalCta systemName={systemName} />
      </main>
      <PricingFooter logo={logo} systemName={systemName} />
    </div>
  )
}
