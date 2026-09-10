import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import * as rbacApi from '../api/rbac'
import { Card } from '../components/ui'
import ChargebacksTab from '../features/billing/components/ChargebacksTab'
import OverviewTab from '../features/billing/components/OverviewTab'
import SubscribersTab from '../features/billing/components/SubscribersTab'
import { BILLING_TABS } from '../features/billing/constants/billingDisplay'

export default function BillingPage() {
  const [activeTab, setActiveTab] = useState('overview')
  const { activeWorkspaceId, platformRole } = useAuth()

  const { data: rbacMe } = useQuery({
    queryKey: ['rbac', 'me', activeWorkspaceId],
    queryFn: () => rbacApi.getRbacMe(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  const canManageBilling = Boolean(rbacMe?.permissions?.billing?.manage)
  const isPlatformAdmin = platformRole === 'super_admin'
  const availableTabs = isPlatformAdmin
    ? BILLING_TABS
    : BILLING_TABS.filter((tab) => tab.id === 'overview')

  return (
    <div className="space-y-6">
      <Card soft className="page-hero">
        <h1 className="text-3xl font-heading font-bold text-slate-900">Visão financeira</h1>
        <p className="mt-1 text-slate-500">Gerencie assinaturas, receita recorrente e disputas em tempo real.</p>
      </Card>

      <div className="flex gap-1 rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-elevated)] p-1 w-fit">
        {availableTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-md px-4 py-1.5 text-sm font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-[color:var(--bg-surface)] text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && <OverviewTab workspaceId={activeWorkspaceId} canManageBilling={canManageBilling} />}
      {isPlatformAdmin && activeTab === 'subscribers' && <SubscribersTab />}
      {isPlatformAdmin && activeTab === 'chargebacks' && <ChargebacksTab />}
    </div>
  )
}
