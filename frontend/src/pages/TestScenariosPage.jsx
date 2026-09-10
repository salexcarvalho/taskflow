import { useMemo, useState } from 'react'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import * as testingApi from '../api/testing'
import { useAuth } from '../context/AuthContext'
import { Button, Card } from '../components/ui'
import TestCoverageSummary from '../features/testing/components/TestCoverageSummary'
import TestFilterBar from '../features/testing/components/TestFilterBar'
import TestModuleList from '../features/testing/components/TestModuleList'
import TestScenarioDetail from '../features/testing/components/TestScenarioDetail'
import TestScenarioTable from '../features/testing/components/TestScenarioTable'

const EMPTY_FILTERS = {
  search: '',
  app: '',
  priority: '',
  coverage: '',
  result: '',
  category: '',
}

export default function TestScenariosPage() {
  const { activeWorkspaceId, can } = useAuth()
  const queryClient = useQueryClient()
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [selectedModuleKey, setSelectedModuleKey] = useState(null)
  const [openScenarioId, setOpenScenarioId] = useState(null)
  const [msg, setMsg] = useState('')

  const canEditResult = can('test_scenario', 'result')
  const enabled = Boolean(activeWorkspaceId)

  const { data: progress } = useQuery({
    queryKey: ['test-progress', activeWorkspaceId],
    queryFn: () => testingApi.getTestProgress(),
    enabled,
  })

  const moduleFilters = {
    app: filters.app || undefined,
    priority: filters.priority || undefined,
    e2e_coverage: filters.coverage || undefined,
    search: filters.search || undefined,
  }

  const { data: modules = [], isLoading: modulesLoading } = useQuery({
    queryKey: ['test-modules', activeWorkspaceId, moduleFilters],
    queryFn: () => testingApi.getTestModules(moduleFilters),
    enabled,
  })

  // Carrega os cenários dos módulos visíveis: o filtro por módulo é apenas
  // um recorte da mesma lista, então a seleção não dispara refetch.
  const visibleModules = useMemo(
    () => (selectedModuleKey ? modules.filter((module) => module.key === selectedModuleKey) : modules),
    [modules, selectedModuleKey]
  )

  const scenarioQueries = useQueries({
    queries: visibleModules.map((module) => ({
      queryKey: ['test-scenarios', activeWorkspaceId, module.key],
      queryFn: () => testingApi.getModuleScenarios(module.key),
      enabled,
    })),
  })

  const scenariosLoading = scenarioQueries.some((query) => query.isLoading)
  const allScenarios = useMemo(
    () => scenarioQueries.flatMap((query) => query.data || []),
    [scenarioQueries]
  )

  const scenarios = useMemo(
    () =>
      allScenarios.filter((scenario) => {
        if (filters.result && scenario.test.result !== filters.result) return false
        if (filters.category && scenario.test.category !== filters.category) return false
        return true
      }),
    [allScenarios, filters.category, filters.result]
  )

  const apps = useMemo(
    () => [...new Set(modules.map((module) => module.app).filter(Boolean))].sort(),
    [modules]
  )
  const categories = useMemo(
    () => [...new Set(allScenarios.map((scenario) => scenario.test.category).filter(Boolean))].sort(),
    [allScenarios]
  )

  const openScenario = useMemo(
    () => scenarios.find((scenario) => scenario.id === openScenarioId) || null,
    [scenarios, openScenarioId]
  )

  const resultMutation = useMutation({
    mutationFn: ({ taskId, result }) => testingApi.updateTestResult(taskId, result),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['test-scenarios', activeWorkspaceId] })
      queryClient.invalidateQueries({ queryKey: ['test-modules', activeWorkspaceId] })
      queryClient.invalidateQueries({ queryKey: ['test-progress', activeWorkspaceId] })
      setMsg('Resultado atualizado.')
      setTimeout(() => setMsg(''), 3000)
    },
    onError: (error) => {
      setMsg(error?.response?.data?.detail || 'Não foi possível atualizar o resultado.')
    },
  })

  const downloadMutation = useMutation({
    mutationFn: () =>
      testingApi.downloadCoverageReport({
        app: filters.app || undefined,
        priority: filters.priority || undefined,
      }),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'cobertura-testes.pdf'
      link.click()
      URL.revokeObjectURL(url)
    },
    onError: () => {
      setMsg('Relatório PDF indisponível neste servidor (WeasyPrint sem libs nativas).')
    },
  })

  const handleFilterChange = (field, value) => {
    setFilters((current) => ({ ...current, [field]: value }))
  }

  return (
    <div className="space-y-6">
      <Card soft className="page-hero flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-heading font-bold text-slate-900">Cenários de Teste</h1>
          <p className="mt-1 text-slate-500">
            Cada cenário Gherkin importado de <code className="font-mono text-sm">specs/tests</code> é uma tarefa rastreável — com board, histórico e responsável.
          </p>
        </div>
        <Button
          variant="secondary"
          onClick={() => downloadMutation.mutate()}
          disabled={downloadMutation.isPending || !progress?.total_scenarios}
        >
          {downloadMutation.isPending ? 'Gerando…' : 'Relatório PDF'}
        </Button>
      </Card>

      {msg ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700">{msg}</div>
      ) : null}

      <TestCoverageSummary progress={progress} />

      <TestFilterBar
        filters={filters}
        apps={apps}
        categories={categories}
        onChange={handleFilterChange}
        onReset={() => {
          setFilters(EMPTY_FILTERS)
          setSelectedModuleKey(null)
        }}
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[360px_1fr]">
        <TestModuleList
          modules={modules}
          isLoading={modulesLoading}
          selectedKey={selectedModuleKey}
          onSelect={setSelectedModuleKey}
        />

        <TestScenarioTable
          scenarios={scenarios}
          isLoading={scenariosLoading}
          canEditResult={canEditResult}
          pendingTaskId={resultMutation.isPending ? resultMutation.variables?.taskId : null}
          onOpen={(scenario) => setOpenScenarioId(scenario.id)}
          onResultChange={(taskId, result) => resultMutation.mutate({ taskId, result })}
        />
      </div>

      <TestScenarioDetail
        scenario={openScenario}
        canEditResult={canEditResult}
        isSaving={resultMutation.isPending}
        onResultChange={(taskId, result) => resultMutation.mutate({ taskId, result })}
        onClose={() => setOpenScenarioId(null)}
      />
    </div>
  )
}
