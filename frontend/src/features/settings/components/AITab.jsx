import { useEffect, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import * as aiApi from '../../../api/ai'
import { Button, Card } from '../../../components/ui'

export default function AITab({ user }) {
  const [saveMessage, setSaveMessage] = useState('')
  const canManageAi = user?.role === 'super_admin'

  const { data: config, error, refetch, isFetching } = useQuery({
    queryKey: ['ai', 'config'],
    queryFn: aiApi.getAiConfig,
    retry: false,
    enabled: canManageAi,
  })

  const { data: health, refetch: refetchHealth, isFetching: isCheckingHealth } = useQuery({
    queryKey: ['ai', 'health'],
    queryFn: aiApi.getAiHealth,
    enabled: false,
  })

  const form = useForm({
    defaultValues: {
      provider: 'openrouter',
      base_url: 'https://openrouter.ai/api/v1',
      default_model: 'google/gemini-2.0-flash-exp-1219',
      api_key: '',
      enabled: true,
    },
  })

  useEffect(() => {
    if (!config) return
    form.reset({
      provider: config.provider || 'openrouter',
      base_url: config.base_url || 'https://openrouter.ai/api/v1',
      default_model: config.default_model || '',
      api_key: '',
      enabled: Boolean(config.enabled),
    })
  }, [config, form])

  const saveMutation = useMutation({
    mutationFn: aiApi.updateAiConfig,
    onSuccess: async () => {
      await refetch()
      await refetchHealth()
      setSaveMessage('Configuração de IA salva.')
      form.setValue('api_key', '')
      setTimeout(() => setSaveMessage(''), 3000)
    },
  })

  const provider = form.watch('provider')
  const isOllama = provider === 'ollama'

  const onSave = form.handleSubmit((values) => {
    saveMutation.mutate({
      provider: values.provider,
      base_url: values.base_url,
      default_model: values.default_model,
      enabled: Boolean(values.enabled),
      ...(values.api_key ? { api_key: values.api_key } : {}),
    })
  })

  if (!canManageAi) {
    return (
      <Card>
        <h2 className="mb-4 text-xl font-heading font-semibold text-slate-900">IA</h2>
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Configuração global de provider disponível apenas para o Super-administrador da plataforma.
        </p>
      </Card>
    )
  }

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-heading font-semibold text-slate-900">IA</h2>
          <p className="mt-1 text-sm text-slate-500">
            Configure provider global para insights, próxima ação e quebra de tarefas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className={`rounded-full px-2.5 py-1 ${health?.status === 'ok' ? 'bg-emerald-100 text-emerald-700' : health?.status === 'error' ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>
            {health?.status === 'ok' ? 'Provider saudável' : health?.status === 'error' ? 'Falha na validação' : 'Sem validação ativa'}
          </span>
          <button
            type="button"
            onClick={() => refetchHealth()}
            className="rounded-lg border border-[color:var(--border)] px-3 py-1.5 text-sm text-slate-700 hover:bg-[color:var(--bg-soft)]"
            disabled={isCheckingHealth}
          >
            {isCheckingHealth ? 'Testando...' : 'Testar conexão'}
          </button>
        </div>
      </div>

      {saveMessage ? (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{saveMessage}</div>
      ) : null}

      {error ? (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error?.response?.data?.detail || error?.message || 'Não foi possível carregar a configuração de IA.'}
        </div>
      ) : null}

      {health?.status === 'error' && health?.error ? (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {health.error}
        </div>
      ) : null}

      <form onSubmit={onSave} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ai-provider">Provider</label>
            <select id="ai-provider" className="input" {...form.register('provider')}>
              <option value="openrouter">OpenRouter</option>
              <option value="ollama">Ollama local</option>
            </select>
          </div>
          <label className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-2.5 sm:mt-6">
            <span className="text-sm font-semibold text-slate-700">Provider habilitado</span>
            <input type="checkbox" className="h-4 w-4 rounded accent-[color:var(--color-primary-dark)]" {...form.register('enabled')} />
          </label>
        </div>

        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ai-base-url">Base URL</label>
          <input
            id="ai-base-url"
            className="input"
            placeholder={isOllama ? 'http://localhost:11434' : 'https://openrouter.ai/api/v1'}
            {...form.register('base_url', { required: true })}
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ai-model">Modelo padrão</label>
          <input
            id="ai-model"
            className="input"
            placeholder={isOllama ? 'llama3.2' : 'google/gemini-2.0-flash-exp-1219'}
            {...form.register('default_model', { required: true })}
          />
        </div>

        {isOllama ? (
          <p className="rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-elevated)] px-3 py-2 text-sm text-slate-600">
            Ollama local não exige API key. Garanta que o servidor esteja rodando no host informado.
          </p>
        ) : (
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ai-api-key">API key</label>
            <input
              id="ai-api-key"
              type="password"
              className="input"
              placeholder={config?.masked_api_key ? `Atual: ${config.masked_api_key}` : 'sk-or-v1-...'}
              {...form.register('api_key')}
            />
            <p className="mt-1 text-xs text-slate-500">
              Deixe em branco para preservar a chave atual. Provider atual {config?.configured ? 'configurado' : 'não configurado'}.
            </p>
          </div>
        )}

        <div className="rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-elevated)] px-4 py-3 text-sm text-slate-600">
          <p><span className="font-semibold text-slate-900">Provider ativo:</span> {config?.provider || provider}</p>
          <p><span className="font-semibold text-slate-900">Modelo:</span> {health?.model || config?.default_model || '-'}</p>
          <p><span className="font-semibold text-slate-900">Saúde:</span> {health?.status || 'desconhecida'}</p>
        </div>

        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => refetch()} disabled={isFetching}>
            Recarregar
          </Button>
          <Button type="submit" disabled={saveMutation.isPending}>
            {saveMutation.isPending ? 'Salvando...' : 'Salvar configuração'}
          </Button>
        </div>
      </form>
    </Card>
  )
}