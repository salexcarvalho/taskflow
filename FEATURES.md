# FEATURES — Estado Real e Escopo Futuro

Data de referência: **2026-04-19**.

## 1) Implementadas

- Autenticação JWT (`login`, `refresh`, `logout`, `me`)
- Gestão de usuários (admin)
- Gestão de workspaces, membros e convites
- Transferência de ownership entre membros ativos do workspace
- RBAC central por recurso/ação
- Boards/colunas/tarefas com tenantização por workspace
- Planejamento (`plans`, `objectives`, vínculo com tarefas) tenantizado
- Dashboard tenant-aware
- Dashboard executivo com resumo diário, tempo focado, atrasos e sugestões de IA
- Modo foco com persistência backend (`focus_sessions`)
- IA OpenRouter útil e de baixo custo (priorização/stuck/next action/breakdown + budget)
- Billing estrutural por plano (free/pro/business)
- Migrations Alembic incrementais
- Navegação SaaS com sidebar colapsável, seção de favoritos e dark mode
- Settings com branding, favoritos, usuários/permissões e preferências de foco
- Reports com visão de execução, foco semanal e custo estimado de IA

## 2) Parcialmente Implementadas

- Kanban frontend: visualização pronta; drag-and-drop completo ainda não implementado
- Modo foco: alertas 30/60 min no frontend, sem worker backend dedicado
- Billing: sem integração com gateway de pagamento
- Audit logs e notifications: modelo pronto, sem operação ponta a ponta
- Seeders técnicos para cenários de demo e RBAC
- Testes: cobertura inicial, ainda insuficiente para integração completa

## 3) Ausentes

- Relatórios PDF operacionais ponta a ponta
- Rotas operacionais para auditoria/notificações
- Entitlements completos de IA por plano com quotas efetivas em produção
- Suíte E2E cobrindo fluxos multi-tenant

## 4) Priorização Recomendada

1. Operação SaaS (audit/notificações/billing real)
2. Cobertura de testes de integração e E2E
3. Evolução de UX Kanban (D&D com reorder consistente)
