# TaskFlow — Roadmap de Implementação

> Cronograma detalhado de desenvolvimento v1.0

---

## Visão Geral

| Fase | Período | Duração | Status |
|------|---------|---------|--------|
| Fase 1 | Semanas 1-4 | 4 semanas | Pending |
| Fase 2 | Semanas 5-8 | 4 semanas | Pending |
| Fase 3 | Semanas 9-12 | 4 semanas | Pending |
| Fase 4 | Semanas 13-16 | 4 semanas | Pending |

---

## Fase 1 — Core MVP (Semanas 1-4)

**Objetivo**: Sistema mínimo funcional com autenticação e CRUD de tarefas.

### Semana 1 — Setup e Autenticação

| Dia | Tarefa | Responsável |
|-----|--------|--------------|
| 1 | Setup repositório + estrutura básica | Dev |
| 2 | Setup FastAPI + SQLAlchemy | Dev |
| 3 | Model User + hash bcrypt | Dev |
| 4 | JWT tokens (access + refresh) | Dev |
| 5 | Login PATCH | Dev |

**Entregável**: Usuário consegue fazer login.

### Semana 2 — Tarefas CRUD

| Dia | Tarefa | Responsável |
|-----|--------|--------------|
| 6 | Model Task + Board + Column | Dev |
| 7 | API CRUD de tasks | Dev |
| 8 |API CRUD de boards | Dev |
| 9 | Listar tasks com filtros | Dev |
| 10 | Detalhe de task + histórico | Dev |

**Entregável**: CRUD completo de tarefas.

### Semana 3 — Frontend Core

| Dia | Tarefa | Responsável |
|-----|--------|--------------|
| 11 | Setup Vite + React + Tailwind | Dev |
| 12 | AuthContext + API client | Dev |
| 13 | Login page + protected routes | Dev |
| 14 | Task list page | Dev |
| 15 | Task form (create/edit) | Dev |

**Entregável**: Frontend funcional com tarefas.

### Semana 4 — Dashboard + Polish

| Dia | Tarefa | Responsável |
|-----|--------|--------------|
| 16 | Dashboard com métricas | Dev |
| 17 | User management (admin) | Dev |
| 18 | UI refinements | Dev |
| 19 | Unit tests | Dev |
| 20 | Bug fixing + Polish | Dev |

**Entregável**: MVP Core completo.

### Critérios de Aceitação (Fase 1)

- [ ] Login com JWT funciona
- [ ] Criar/editar/excluir tarefas
- [ ] Listar com filtros
- [ ] Dashboard com métricas
- [ ] >80% coverage em testes

---

## Fase 2 — Board Kanban (Semanas 5-8)

**Objetivo**: Board visual Kanban com drag & drop.

### Semana 5 — Board Backend

| Dia | Tarefa | Responsável |
|-----|--------|--------------|
| 21 | Model Board + Column | Dev |
| 22 | API for boards | Dev |
| 23 | Move endpoint (/move) | Dev |
| 24 | Position recalculation | Dev |
| 25 | Status sync on move | Dev |

**Entregável**: API de board configurada.

### Semana 6 — Board Frontend

| Dia | Tarefa | Responsável |
|-----|--------|--------------|
| 26 | Board view component | Dev |
| 27 | Column component | Dev |
| 28 | TaskCard component | Dev |
| 29 | @dnd-kit setup | Dev |
| 30 | Basic drag & drop | Dev |

**Entregável**: Board visual básico.

### Semana 7 — Drag & Drop Avançado

| Dia | Tarefa | Responsável |
|-----|--------|--------------|
| 31 | Drag entre colunas | Dev |
| 32 | Reordenação | Dev |
| 33 | Optimistic update | Dev |
| 34 | Sync com servidor | Dev |
| 35 | Animations | Dev |

**Entregável**: Drag & drop completo.

### Semana 8 — Colunas Configuráveis

| Dia | Tarefa | Responsável |
|-----|--------|--------------|
| 36 | Adicionar coluna | Dev |
| 37 | Renomear coluna | Dev |
| 38 | Reordenar colunas | Dev |
| 39 | WIP limits (opcional) | Dev |
| 40 | UI polish + tests | Dev |

**Entregável**: Board Kanban completo.

### Critérios de Aceitação (Fase 2)

- [ ] Board visual com colunas
- [ ] Drag & drop funcionando
- [ ] Colunas configuráveis
- [ ] Position atualizada corretamente
- [ ] Status sync automático

---

## Fase 3 — Planejamento (Semanas 9-12)

**Objetivo**: Módulo de planejamento estratégico.

### Semana 9 — Modelos de Plano

| Dia | Tarefa | Responsável |
|-----|--------|--------------|
| 41 | Model Plan + PlanObjective | Dev |
| 42 | Model PlanTask (vínculo) | Dev |
| 43 | API CRUD de planos | Dev |
| 44 | API de objetivos | Dev |
| 45 | Vincular tarefas | Dev |

**Entregável**: Backend de planejamento.

### Semana 10 — Frontend de Planos

| Dia | Tarefa | Responsável |
|-----|--------|--------------|
| 46 | Plans list page | Dev |
| 47 | PlanForm | Dev |
| 48 | Plan detail page | Dev |
| 49 | Objectives | Dev |
| 50 | Vincular tarefas UI | Dev |

**Entregável**:Frontend de planejamento.

### Semana 11 — Progress Tracking

| Dia | Tarefa | Responsável |
|-----|--------|--------------|
| 51 | Calcular progresso | Dev |
| 52 | Progress bar | Dev |
| 53 | Gráficos visuais | Dev |
| 54 | Filtros avançados | Dev |
| 55 | UI refinements | Dev |

**Entregável**:Progress tracking.

### Semana 12 — Integração

| Dia | Tarefa | Responsável |
|-----|--------|--------------|
| 56 | Testes integração | Dev |
| 57 | Bug fixing | Dev |
| 58 | Documentação | Dev |
| 59 | Polish | Dev |
| 60 | Code review | Dev |

**Entregável**:Planejamento completo.

### Critérios de Aceitação (Fase 3)

- [ ] Criar planos
- [ ] Adicionar objetivos
- [ ] Vincular tarefas existentes
- [ ] Progress calculado
- [ ] Listagem de planos

---

## Fase 4 — Relatórios PDF (Semanas 13-16)

**Objetivo**: Relatórios em PDF com exportação.

### Semana 13 — Backend PDF

| Dia | Tarefa | Responsável |
|-----|--------|--------------|
| 61 | WeasyPrint setup | Dev |
| 62 | Template summary | Dev |
| 63 | Template detailed | Dev |
| 64 | Filtros dinâmicos | Dev |
| 65 | PDF generation endpoint | Dev |

**Entregável**:Geração de PDF.

### Semana 14 — Relatórios

| Dia | Tarefa | Responsável |
|-----|--------|--------------|
| 66 | 5 tipos de relatório | Dev |
| 67 | Resumo geral | Dev |
| 68 | Por status | Dev |
| 69 | Por responsável | Dev |
| 70 | Por planejamento | Dev |

**Entregável**:Todos os relatórios.

### Semana 15 — Frontend

| Dia | Tarefa | Responsável |
|-----|--------|--------------|
| 71 | Reports page | Dev |
| 72 | Filtros UI | Dev |
| 73 | Export button | Dev |
| 74 | Download handling | Dev |
| 75 | Preview | Dev |

**Entregável**:Frontend de relatórios.

### Semana 16 — Finalização

| Dia | Tarefa | Responsável |
|-----|--------|--------------|
| 76 | Testes E2E | Dev |
| 77 | Bug fixing | Dev |
| 78 | Performance tuning | Dev |
| 79 | Documentação | Dev |
| 80 | Deploy + Handover | Dev |

**Entregável**:Release v1.0.

### Critérios de Aceitação (Fase 4)

- [ ] Relatório summary funciona
- [ ] Relatório detailed funciona
- [ ] Filtros funcionando
- [ ] PDF baixando
- [ ] Todos os 5 tipos OK

---

## Timeline Visual

```
Semanas:   1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16
Fase 1:   ████
Fase 2:       ████
Fase 3:           ████
Fase 4:               ████
```

---

## Milestones

| Milestone | Data | Critério |
|----------|------|----------|
| M1: Auth | Semana 2 | Login funcionando |
| M2: CRUD | Semana 4 | Tasks CRUD OK |
| M3: Board | Semana 8 | Kanban completo |
| M4: Plans | Semana 12 | Planejamento OK |
| M5: PDF | Semana 16 | Relatórios OK |
| RELEASE | Semana 16 | v1.0 production ready |

---

## Dependências Entre Fases

### Pré-Fase 2
- [ ] FASE-1 completa
- [ ] Models de board no banco

### Pré-Fase 3
- [ ] FASE-2 completa
- [ ] Tasks CRUD funcionando

### Pré-Fase 4
- [ ] FASE-3 completa
- [ ] Plans vinculados

---

## Riscos e Mitigações

| Risco | Fase | Mitigação |
|-------|-----|-----------|
| Drag & drop complexity | 2 | Usar @dnd-kit bem testado |
| WeasyPrint issues | 4 | Docker container |
| Performance SQLite | Todas | Índices + queries otimizadas |

---

## Recursos

|Recurso | Quantidade | Estimativa |
|--------|------------|-------------|
| Desenvolvedor | 1 | 80 dias |
| Servidor | 1 | R$ 150/mês |

---

> Roadmap aprovado para implementação.
> Versão: 1.0
> Data: Abril 2026