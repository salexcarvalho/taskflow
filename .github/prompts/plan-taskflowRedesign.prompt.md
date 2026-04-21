## Plan: Redesign SaaS do TaskFlow

Redesenho completo da experiência, mantendo a base visual já existente e elevando para padrão competitivo de MicroSaaS moderno (Linear/Notion-like), com foco em velocidade de execução, dark mode completo e rollout incremental por módulos.  
Escopo confirmado: frontend + backend (incluindo persistência de Branding e Favorites).

**Conceito Visual do Produto (alvo de design)**
1. Linguagem visual: minimalista, técnica, limpa, sem ruído.
2. Base cromática: neutros consistentes + uma cor primária do workspace (sem ruptura total da identidade atual).
3. Prioridades: low, medium, high, critical com semântica visual clara e consistente em lista, card e board.
4. Tipografia: hierarquia forte para leitura rápida (título, métricas, ação principal).
5. Dark mode: obrigatório e completo em todos os componentes base.
6. Estados de interação: hover, active, disabled e focus padronizados no design system.

**Steps**
1. Fase 1 - Fundação visual e tokens (bloqueia as demais)  
Unificar tokens e dark mode em taskflow/frontend/src/index.css e taskflow/frontend/tailwind.config.js, removendo inconsistências visuais hardcoded dos componentes base.
2. Fase 2 - Navegação (depende da fase 1, paralela ao backend)  
Refatorar shell em taskflow/frontend/src/components/layout/Layout.jsx com sidebar fixa colapsável, topbar leve e seção Favorites.
3. Fase 3 - Backend de suporte (paralela à fase 2, bloqueia dashboard/settings finais)  
Adicionar persistência de branding/favorites e ampliar agregações de dashboard em taskflow/backend/app/models/workspace.py, taskflow/backend/app/routers/workspaces.py, taskflow/backend/app/routers/dashboard.py e taskflow/backend/app/routers/focus.py.
4. Fase 4 - Dashboard principal (depende de 1 e 3)  
Redesenhar taskflow/frontend/src/pages/DashboardPage.jsx com grid moderno, cards leves e hierarquia objetiva para: resumo do dia, execução atual, tempo focado, atrasos, IA e progresso.
5. Fase 5 - Visual de tasks (depende de 1 e 3)  
Evoluir taskflow/frontend/src/components/tasks/TaskCard.jsx e taskflow/frontend/src/components/tasks/TaskRow.jsx com quick actions, badges semânticas, avatar consistente e microinterações.
6. Fase 6 - Modo foco dedicado (depende de 1 e 3)  
Reestruturar taskflow/frontend/src/pages/FocusPage.jsx para layout minimalista centralizado, contador grande, estado claro e alertas suaves de 30 min e 1h.
7. Fase 7 - Settings completo (depende de 2 e 3)  
Reorganizar taskflow/frontend/src/pages/SettingsPage.jsx em Branding, Favorites, Usuários e permissões, Preferências, com persistência real.
8. Fase 8 - Componentização final (depende de 4-7)  
Consolidar biblioteca reutilizável: Button, Card, Badge, Avatar, Modal, Dropdown, Sidebar, TaskCard, TimerDisplay, StatCard.
9. Fase 9 - Rollout incremental (depende de 8)  
Entrega por módulos: Dashboard -> Tasks -> Focus -> Settings, com validação por etapa.

**Layout do Dashboard (descrição clara para implementação)**
1. Linha superior: resumo do dia + progresso geral.
2. Coluna principal: tarefas em execução e recomendações de IA de ação imediata.
3. Coluna lateral: tempo focado (dia/semana), tarefas atrasadas e atalho para iniciar foco.
4. Cartões: superfície limpa, sombra leve, densidade controlada, ações rápidas sem sobrecarga.

**Design das Tasks**
1. TaskCard (Kanban): título curto, badges de prioridade/status, responsável, tempo de foco, quick actions.
2. TaskRow (lista): leitura escaneável por colunas (status, prioridade, responsável, prazo, foco), ação no hover e alternativa acessível para mobile.
3. Microinterações: mover tarefa, concluir tarefa e iniciar foco com feedback curto e não intrusivo.

**Design do Modo Foco**
1. Estrutura centralizada e sem distrações.
2. Nome da tarefa em destaque no topo da área central.
3. Timer grande como elemento principal.
4. Estado executando/pausado sempre visível.
5. Alertas visuais suaves em 30 min e 1h com recomendação de pausa/movimento.

**Estrutura de Navegação**
1. Sidebar fixa colapsável com: Dashboard, Tasks, Board, Planning, Focus, Reports, Settings.
2. Seção Favorites na sidebar.
3. Topbar leve com contexto da página e ações rápidas.

**Settings (Branding + Favorites + Gestão)**
1. Branding: logo, cor primária, nome do workspace.
2. Favorites: tarefas, boards e planos favoritos persistidos.
3. Usuários e permissões: gestão de membros e papéis com RBAC.
4. Preferências: dark/light, notificações e comportamento do timer.

**Relevant files**
- taskflow/frontend/src/index.css
- taskflow/frontend/tailwind.config.js
- taskflow/frontend/src/components/layout/Layout.jsx
- taskflow/frontend/src/components/ui/Button.jsx
- taskflow/frontend/src/components/ui/Card.jsx
- taskflow/frontend/src/components/ui/Badge.jsx
- taskflow/frontend/src/components/ui/Avatar.jsx
- taskflow/frontend/src/components/ui/Modal.jsx
- taskflow/frontend/src/components/ui/Dropdown.jsx
- taskflow/frontend/src/components/ui/TimerDisplay.jsx
- taskflow/frontend/src/components/tasks/TaskCard.jsx
- taskflow/frontend/src/components/tasks/TaskRow.jsx
- taskflow/frontend/src/pages/DashboardPage.jsx
- taskflow/frontend/src/pages/FocusPage.jsx
- taskflow/frontend/src/pages/SettingsPage.jsx
- taskflow/backend/app/models/workspace.py
- taskflow/backend/app/schemas/workspace.py
- taskflow/backend/app/routers/workspaces.py
- taskflow/backend/app/routers/dashboard.py
- taskflow/backend/app/routers/focus.py
- taskflow/backend/app/services/authorization_service.py
- taskflow/backend/app/services/task_service.py

**Verification**
1. Backend: validar testes em taskflow/backend/tests para RBAC, workspace, dashboard e foco.
2. Frontend: validar build/lint e comportamento de tema claro/escuro nas páginas-chave.
3. Responsividade: checagem desktop/mobile em Dashboard, Tasks, Focus e Settings.
4. UX funcional: confirmar rapidez nas ações críticas (iniciar foco, concluir tarefa, localizar atrasadas, ajustar preferências).

**Decisions**
- Incluído: redesign visual completo + ajustes backend para persistência real.
- Excluído nesta fase: troca de stack, reescrita total de estado global e mudanças de framework.
- Estratégia: rollout incremental por módulos para reduzir regressão.

Se aprovar este plano, o próximo passo é executar a fase 1 (fundação visual/tokens), que destrava todo o restante com baixo risco.
