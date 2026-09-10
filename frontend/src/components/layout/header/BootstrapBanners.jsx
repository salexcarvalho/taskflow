import { Link } from 'react-router-dom'

export default function BootstrapBanners({ bootstrap, requiresBootstrapOnboarding }) {
  return (
    <>
      {requiresBootstrapOnboarding ? (
        <div className="border-t border-amber-200 bg-amber-50/90">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-2 text-sm sm:px-6 lg:px-8">
            <p className="text-amber-900">
              Primeiro acesso pendente. Finalize a configuração inicial do workspace antes de continuar.
            </p>
            <Link to="/onboarding/plans?new=1&source=bootstrap" className="font-semibold text-amber-900 hover:underline">
              Abrir onboarding
            </Link>
          </div>
        </div>
      ) : null}

      {bootstrap?.is_seeded_admin && !bootstrap?.has_active_workspace ? (
        <div className="border-t border-rose-200 bg-rose-50/90">
          <div className="mx-auto w-full max-w-7xl px-4 py-2 text-sm text-rose-700 sm:px-6 lg:px-8">
            Usuário seed sem workspace ativo. Revise o bootstrap da API antes de usar telas dependentes de tenant.
          </div>
        </div>
      ) : null}
    </>
  )
}