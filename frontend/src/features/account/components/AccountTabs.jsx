import { ACCOUNT_TABS } from '../constants/accountTabs'

export default function AccountTabs({ activeTab, onChange }) {
  return (
    <div className="flex w-fit gap-1 rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-elevated)] p-1" role="tablist" aria-label="Seções da conta">
      {ACCOUNT_TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          aria-controls={`panel-${tab.id}`}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === tab.id
              ? 'bg-[color:var(--bg-surface)] text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}