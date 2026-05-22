# TaskFlow — Architecture Decision Records (ADR)

> Registro de Decisões Arquiteturais v1.0

---

## Formato de ADR

Cada ADR segue o formato:
- **ID**: Identificador sequencial
- **Título**: Decisão curta
- **Status**: Proposed | Accepted | Deprecated | Superseded
- **Contexto**: O que motivou a decisão
- **Decisão**: O que foi decidido
- **Consequências**: Resultados positivos e negativos

---

## ADR-001: Usar Arquitetura Monolítica

**Status**: Accepted

### Contexto
Necesitamos de um sistema simples de manter e deployar. Soluções baseadas em microsserviços adicionam complexidade operacional desnecessária para um MVP.

### Decisão
Usar arquitetura monolítica com backend FastAPI + frontend React. Um único repositório, um deploy.

### Consequências
- **Positivo**: Deploy simples, menos infraestrutura, desenvolvimento rápido
- **Negativo**: Escalabilidade vertical only, menos granularidade
- **Mitigação**: SQLAlchemy permite migração futura se necessário

---

## ADR-002: Backend com Python + FastAPI

**Status**: Accepted

### Contexto
PrecISamos de alta performance, tipagem nativa e documentação automática.

### Decisão
Usar Python 3.11+ com FastAPI.

### Justificativas Técnicas
- Tipagem com Pydantic nativamente
- Documentação OpenAPI automática em /docs
- Performance superior a Flask/Django
- ASGI para async

### Consequências
- **Positivo**: Type safety, docs auto, performance
- **Negativo**: Ecossistema menor que Django
- **Mitigação**: Ecossistema suficiente para o escopo

---

## ADR-003: Frontend com React + Vite

**Status**: Accepted

### Contexto
PrecISamos de um framework moderno, rápido de build e com bom ecossistema de componentes.

### Decisão
Usar React 18 + Vite + TailwindCSS.

### Justificativas Técnicas
- Vite: build < 1s, HMR instantâneo
- React 18: concurrent features
- TailwindCSS: utility-first sem CSS dívida

### Consequências
- **Positivo**: Build rápido, DX excelente
- **Negativo**: Tailwind pode gerar classes verbose
- **Mitigação**: Componentes reutilizáveis

---

## ADR-004: Banco de Dados SQLite

**Status**: Accepted

### Contexto
MVP com 2-50 usuários. PostgreSQL adiciona necessidade de servidor.

### Decisão
Usar SQLite como banco padrão.

### Limites
- ~50 usuários simultâneos
- ~10.000 tarefas
- Arquivo único para backup

### Consequências
- **Positivo**: Zero configuração, backup simples
- **Negativo**: Concorrência limitada, sem replicação
- **Mitigação**: SQLAlchemy permite migrar para PostgreSQL easily

---

## ADR-005: ORM com SQLAlchemy

**Status**: Accepted

### Contexto
Abstrair o banco para permitir future migração.

### Decisão
Usar SQLAlchemy 2.0 com Alembic para migrations.

### Padrões
- Declarative mapping
- Async option disabled (_sync足够)
- Migrations versionadas

### Consequências
- **Positivo**: Migração trivial PostgreSQL
- **Negativo**: Overhead de performance menial
- **Mitigação**: Query optimization

---

## ADR-006: Autenticação com JWT

**Status**: Accepted

### Contexto
Sistema stateless, sem necessidade de session store.

### Decisão
Usar JWT com:
- Access token: 8h validade
- Refresh token: 7 dias, com rotação
- Armazenar refresh token no banco

### Consequências
- **Positivo**: Stateless, múltiples instâncias
- **Negativo**: Logout não instantâneo
- **Mitigação**: Refresh token em banco para revogação

---

## ADR-007: Drag & Drop com @dnd-kit

**Status**: Accepted

### Contexto
PrecISamos de biblioteca moderna e acessível para drag & drop.

### Decisão
Usar @dnd-kit/core (não react-beautiful-dnd).

### Justificativas
- Suporte a touch e keyboard
- Menos bundle size
- Ativamente mantido
- API modular

### Consequências
- **Positivo**: Moderno, acessível
- **Negativo**: Curva de aprendizado menor
- **Mitigação**: Documentação excelente

---

## ADR-008: Estado Servidor com React Query

**Status**: Accepted

### Contexto
PrecISamos gerenciamento de estado servidor (cache, sync, loading).

### Decisão
Usar TanStack Query v5.

### Casos de Uso
- GET queries com cache automático
- Mutations com invalidation
- Optimistic updates para drag & drop
- Prefetching

### Consequências
- **Positivo**: DX excelente, cache automático
- **Negativo**: Mais umadependência
- **Mitigação**: Substitui Redux completo

---

## ADR-009: PDF Server-Side com WeasyPrint

**Status**: Accepted

### Contexto
PrecISamos de controle total sobre o layout dos relatórios PDF.

### Decisão
Usar WeasyPrint + Jinja2 templates.

### Fluxo
1. Query com filtros
2. Template Jinja2 → HTML
3. WeasyPrint → PDF
4. Streaming response

### Consequências
- **Positivo**: Controle total, CSS completo
- **Negativo**: Dependência de sistema (GTK)
- **Mitigação**: Docker container

---

## ADR-010: Estrutura de Pastas por Domínio

**Status**: Accepted

### Contexto
PrecISamos de organização clara que escal.

### Decisão
Estrutura:
```
backend/
├── app/
│   ├── models/      # Domain models
│   ├── schemas/    # Pydantic schemas
│   ├── routers/   # API routes
│   └── services/   # Business logic
```

### Consequências
- **Positivo**: Separação clara, escalável
- **Negativo**: Mais arquivos inicial
- **Mitigação**: Templates consistent

---

## ADR-011: API Versionada por URL

**Status**: Accepted

### Contexto
Preparar para futuras breaking changes.

### Decisão
Versão inicial: `/api/v1/`

### Estratégia
- Breaking changes = nova versão
- Suporte a versões anteriores
- Deprecation warnings

### Consequências
- **Positivo**: Backward compatibility
- **Negativo**: Manutenção de múltiplas versões
- **Mitigação**: Limitar a 2 versões ativas

---

## ADR-012: Testes com Pytest + Vitest

**Status**: Accepted

### Contexto
PrecISamos de testes unitários e de integração.

### Decisão
- Backend: pytest + pytest-asyncio
- Frontend: vitest + testing-library

### Cobertura Target
- Backend: >80%
- Frontend: >70% (components)

### Consequências
- **Positivo**: DX excellent, coverage reports
- **Negativo**: Setup adicional
- **Mitigação**: GitHub Actions

---

## ADR-013: Formato de Data ISO 8601

**Status**: Accepted

### Contexto
PrecISamos de formato de data consistente.

### Decisão
Usar ISO 8601:
- Dates: YYYY-MM-DD
- Datetimes: YYYY-MM-DDTHH:MM:SSZ
- Timezone: UTC (armazenado), local (display)

### Consequências
- **Positivo**: Padrão universal
- **Negativo**: Parse adicional no frontend
- **Mitigação**: Biblioteca date-fns

---

## ADR-014: Soft Delete Default

**Status**: Accepted

### Contexto
Preservar dados históricos even em tarefas deletadas.

### Decisão
Usar soft delete (deleted_at) por padrão.
Hard delete apenas para admins.

### Consequências
- **Positivo**: Dados preservados
- **Negativo**: Queries com filtro
- **Mitigação**: Index em deleted_at

---

## ADR-015: Index Strategy

**Status**: Accepted

### Contexto
Performance de queries no SQLite.

### Decisão
Criar índices em:
- users(email)
- tasks(board_id, column_id, status)
- tasks(assignee_id, status)
- tasks(due_date)
- plans(owner_id, status)

### Consequências
- **Positivo**: Queries rápidas
- **Negativo**: Write overhead menial
- **Mitigação**: SQLite handles well

---

## ADR-016: Error Handling

**Status**: Accepted

### Contexto
PrecISamos de erro handling consistente.

### Decisão
- Backend: Exception handlers, detail em JSON
- Frontend: Error boundaries, toast notifications

### Códigos de Erro
- 400: Validation error
- 401: Not authenticated
- 403: Not authorized
- 404: Not found
- 422: Business rule violation
- 500: Internal error

### Consequências
- **Positivo**: DX excelente
- **Negativo**: Verbose
- **Mitigação**: Sentry para 500

---

## ADR-017: Logging

**Status**: Accepted

### Contexto
PrecISamos de logs para debug e auditoria.

### Decisão
Usar Python logging:
- Nivel por ambiente (DEBUG dev, INFO prod)
- Structured logging (JSON)
- Request IDs para correlation

### Consequências
- **Positivo**: Debugging fácil
- **Negativo**: Performance overhead
- **Mitigação**: async logging

---

## Summary Table

| ADR | Decisão | Status |
|-----|--------|-------|
| 001 | Monolith | Accepted |
| 002 | FastAPI | Accepted |
| 003 | React+Vite | Accepted |
| 004 | SQLite | Accepted |
| 005 | SQLAlchemy | Accepted |
| 006 | JWT | Accepted |
| 007 | @dnd-kit | Accepted |
| 008 | React Query | Accepted |
| 009 | WeasyPrint | Accepted |
| 010 | Domain folders | Accepted |
| 011 | API versioning | Accepted |
| 012 | Pytest+Vitest | Accepted |
| 013 | ISO 8601 | Accepted |
| 014 | Soft delete | Accepted |
| 015 | Index strategy | Accepted |
| 016 | Error handling | Accepted |
| 017 | Logging | Accepted |

---

> ADRs revisados e aceitos.
> Versão: 1.0
> Data: Abril 2026