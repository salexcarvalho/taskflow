# Módulo Cenários de Teste

Importa arquivos Markdown de cenários Gherkin (formato
[`_template-cenario.md`](./_template-cenario.md)) e transforma cada cenário numa
task rastreável do TaskFlow.

## Princípio

**Um cenário de teste é uma Task.** Board, filtros, histórico e relatórios que já
existem para tasks genéricas passam a valer para testes sem duplicação. O que é
específico de teste mora em `task_test_metadata` (1:1 com `tasks`), mantendo a
tabela `tasks` limpa para quem não usa o módulo.

Dois eixos independentes:

| Eixo | Onde mora | Para quê |
|---|---|---|
| Coluna do Kanban | `tasks.column_id` | fluxo de trabalho — quem faz o quê, agora |
| Resultado do teste | `task_test_metadata.result` | dado de qualidade para o relatório |

`result` ∈ `not_started`, `in_progress`, `passed`, `failed`, `blocked`.

**Automação:** ao gravar um resultado terminal (`passed`/`failed`/`blocked`), a task
move sozinha para a coluna cujo status resolve como `done` — continua editável
manualmente depois. Pode ser desligado por chamada com `auto_move: false`.

## Formato aceito

- `# Cenários de Teste — <nome>` — título do módulo (obrigatório)
- Bloco de citação (`>`) com `App`, `Seção`, `Rota(s)`, `Spec relacionada`,
  `E2e Playwright existente`, `Perfis relevantes`, `Prioridade`
- Tabela `## Resumo` com `ID | Título | Categoria | Prioridade | Status`
- Um bloco `## <ID> — <título>` por cenário, com ```` ```gherkin ```` e,
  opcionalmente, `**Dados de teste**`

A chave do módulo (`G-01`) é derivada do prefixo dos IDs dos cenários
(`G-01-01` → `G-01`). Um arquivo cujos cenários apontem para módulos diferentes
é rejeitado com erro no relatório de importação.

`cobertura_e2e` é inferida da linha `E2e Playwright existente`: um caminho de
spec vira `dedicada`, "parcial"/"indireto" vira `parcial`, vazio vira `nenhuma`.
Para forçar, adicione `> Cobertura e2e: parcial`.

Arquivos começando com `_` (como este template) são ignorados pelo importador.

## Importando

```bash
cd backend && source venv/bin/activate

PYTHONPATH=. DATABASE_URL=sqlite:///./taskflow.db \
  python scripts/import_test_scenarios.py \
    --dir /caminho/para/ScoutManager/specs/tests \
    --workspace acme-workspace \
    --board "Testes — ScoutManager" \
    --project "ScoutManager"
```

O board e o projeto são criados se não existirem — o board já nasce com as
colunas `A Fazer` / `Testando` / `Concluído`.

Use `--dry-run` para ver o que mudaria sem gravar nada.

### Reimportação

Idempotente: casa por `scenario_key`. Numa task já existente atualiza `titulo`,
`categoria`, `gherkin`, `test_module_id` e prioridade — e **nunca** sobrescreve
`result` nem a coluna do Kanban, que são progresso do time, não dado do arquivo.

## API

| Método | Rota | Faz |
|---|---|---|
| `GET` | `/api/v1/test-modules` | lista módulos (filtros: `app`, `priority`, `e2e_coverage`, `search`) |
| `GET` | `/api/v1/test-modules/{chave}/tasks` | cenários de um módulo (filtros: `result`, `category`) |
| `PATCH` | `/api/v1/tasks/{id}/test-result` | atualiza só o resultado; dispara a automação e grava em `task_history` |
| `GET` | `/api/v1/test-runs` | progresso agregado por resultado/prioridade/app |
| `GET` | `/api/v1/test-runs/report.pdf` | relatório PDF de cobertura (WeasyPrint) |
| `POST` | `/api/v1/test-runs/import` | dispara a mesma importação a partir de um diretório do host |

RBAC — recurso `test_scenario`: `read` (todos os papéis), `result`
(admin/manager/member), `import` (admin/manager).

O relatório PDF depende das libs nativas do WeasyPrint (pango/cairo). Sem elas a
rota responde `503` com a mensagem explicando — o resto do módulo segue funcionando.
