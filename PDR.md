# TaskFlow — Product Design Document (PDR)

> Sistema de Gestão de Tarefas e Planejamento — Documento de Design de Produto v1.0

---

## 1. Visão Geral do Produto

### 1.1 Definição do Problema

Equipes pequenas e médias enfrentam difficulties na gestão de tarefas diárias. As soluções existentes no mercado (Jira, Asana, Trello) ou são excessivamente complexas para times de 2-50 pessoas, ou não oferecem recursos suficientes para planejamento estratégico e relatórios detalhados.

### 1.2 Solução Proposta

O TaskFlow é um sistema web de gestão de tarefas que combina:
- Board visual Kanban para acompanhamento operacional diário
- Área de planejamento estratégico com vínculo a tarefas
- Relatórios em PDF para gestão e prestação de contas
- Interface leve, rápida e intuitiva sem curva de aprendizado íngreme

### 1.3 Objetivo Principal

Fornecer uma ferramenta de produtividade que permita controle total de tarefas sem configuração excessiva, com foco em simplicidade operacional e facilidade de manutenção.

---

## 2. Análise de Mercado

### 2.1 Concorrentes Diretos

| Concorrente | Pontos Fortes | Pontos Fracos |
|-------------|---------------|---------------|
| Jira | Funcionalidade completa, ecossistema robusto | Configuração complexa, custo elevado, curva de aprendizado íngreme |
| Asana | Interface intuitiva, boa colaboração | Recursos de planejamento limitados, preço médio |
| Trello | Simplicidade, board Kanban nativo | Sem planejamento estratégico, relatórios básicos |
| ClickUp | Multifuncional | Interface sobrecarregada, performance variável |

### 2.2 Diferenciação do TaskFlow

- **Leveza**: Sem microsserviços, sem configuração de servidor elaborada
- **Planejamento integrado**: Vinculação direta de tarefas a planos estratégicos
- **PDF server-side**: Relatórios gerados no backend com controle total de layout
- **Custo zero de licença**: Código aberto, deploy em qualquer VPS

### 2.3 Oportunidades de Mercado

- Agências, consultorias e software houses pequenas com entregas por cliente
- Startups B2B e pequenas empresas que precisam de controle sem overhead
- Equipes de operações/implantação que precisam de relatórios simples
- Times que querem sair de planilhas, Trello solto e WhatsApp sem adotar uma suite enterprise

---

## 3. Personas

### 3.1 Persona Primária: Ana — Gestora de Operações/Entrega

- **Idade**: 35 anos
- **Perfil**: Coordena entregas em agência, consultoria ou software house pequena
- **Dor principal**: "Preciso saber o que está atrasado e prestar contas sem montar relatório manual"
- **Necessidade**: Ver projetos por cliente, distribuir tarefas, acompanhar gargalos e exportar relatório
- **Comportamento**: Alterna entre dashboard, Kanban, clientes e relatórios
- **Meta**: Manter previsibilidade de entrega e visibilidade para cliente/diretoria

### 3.2 Persona Secundária: João — Tech Lead/Founder Operacional

- **Idade**: 32 anos
- **Perfil**: Lidera time de 5 a 15 pessoas em startup ou software house
- **Dor principal**: "Ferramentas grandes viram trabalho extra antes de ajudar"
- **Necessidade**: Criar tarefas rápido, mover board, acompanhar foco e priorizar o dia
- **Comportamento**: Usa teclado, quer atalhos e telas objetivas
- **Meta**: Entregar mais com menos reunião e menos configuração

### 3.3 Persona Terciária: Maria — Product/Ops Manager

- **Idade**: 34 anos
- **Perfil**: Gerencia prioridades, stakeholders e relatórios em empresa de 20 a 50 pessoas
- **Dor principal**: "Preciso provar progresso sem depender de prints e planilhas"
- **Necessidade**: Criar projetos, vincular tarefas, revisar métricas e controlar permissões
- **Comportamento**: Gosta de dashboards visuais, filtros e exportação
- **Meta**: Demonstrar valor entregue e planejar próximos ciclos

---

## 4. Jobs to Be Done

### 4.1 Jobs Funcionais

| Job | Contexto | Resultado Esperado |
|-----|----------|-------------------|
| Criar tarefa | Estou trabalhando em uma feature | Nova tarefa aparece no board |
| Mover tarefa | Terminei uma tarefa | Arrastei para "Done", status atualizado |
| Atribuir tarefa | Tenho uma task para um membro | Selecionei assignee, ele foi notificado |
| Criar planejamento | Preciso planejar o Q2 | Plano criado com objetivos |
| Vincular tarefa a plano | Esta task faz parte do Sprint Q2 | Task vinculada ao plano |
| Exportar relatório | Preciso enviar progresso para diretoria | PDF baixado com filtros aplicados |

### 4.2 Jobs Emocionais

| Job | Emotion | Solução |
|-----|---------|--------|
| Ver progresso do time | Orgulho | Dashboard com métricas claras |
| Não parecer desorganizado | Confiança | Board visual proof of work |
| Ser eficiente | Satisfação | UI rápida, sem load times |
| Entender o todo | Clareza | Planejamento mostra contexto |

### 4.3 Jobs Sociais

| Job | Contexto | Impacto |
|-----|----------|---------|
| Mostrar trabalho | Reunião de standup | Board visível para todos |
| Delegar | Preciso passar tarefa | Atribuição clara |
| Feedback | Terminei uma task | Notificação para reporter |

---

## 5. Proposta de Valor

### 5.1 Proposta de Valor Principal

> TaskFlow entrega produtividade real sem configuração excessiva. Board visual, planejamento estruturado e relatórios em PDF — tudo em um sistema leve, rápido e fácil de manter.

### 5.2 Pilares de Valor

| Pilar | Descrição | Métrica |
|-------|-----------|--------|
| Simplicidade | Zero configuração, deploy em minutos | Tempo de setup < 30 min |
| Leveza | Sistema rápido, sem recursos pesados | Load < 2s |
| Funcionalidade | Board + Planejamento + PDF | Cobertura de features |
| Manutenção | Código limpo, estrutura simples | LOC por featurer |

### 5.3 Diferenciadores Competitivos

1. **Planejamento integrado com tarefas**: Não existe em boards simples como Trello
2. **PDF server-side**: Relatórios com controle total de layout, não limitada como tools
3. **Monolítico mas escalável**: Cresce com o time, migração para PostgreSQL ready

---

## 6. Product Scope

### 6.1 Escopo do MVP (v1.0)

**Incluído:**
- Autenticação (e-mail/senha, JWT)
- CRUD completo de tarefas
- Board Kanban com drag & drop
- Área de planejamento com vínculo a tarefas
- Exportação de relatórios em PDF com filtros
- Dashboard com métricas básicas

**Não Included (Future):**
- Comentários em tarefas
- Notificações em tempo real
- Automações (webhooks, triggers)
-API pública
- Integrações (Slack, GitHub)
- Template de projetos

### 6.2 Critérios de Pronto (Definition of Ready)

Uma feature está pronta para release quando:
- [ ] Implementada no backend com testes unitários
- [ ] Implementada no frontend com Estados de loading/error
- [ ] Documentação de API atualizada
- [ ] Review de código realizada
- [ ] Teste manual em ambiente local

### 6.3 Critérios de Done (Definition of Done)

Uma feature está completa quando:
- [ ] Unit tests passando (>80% coverage)
- [ ] Integration tests passando
- [ ] Homologação em ambiente de staging
- [ ] Documentação atualizada
- [ ] Aprovada pelo Product Owner

---

## 7. User Stories

### 7.1 Autenticação

| ID | User Story | Critério de Aceitação |
|----|-----------|----------------------|
| AUTH-01 | Como usuário, quero fazer login com e-mail e senha | Recebo access token válido por 8h |
| AUTH-02 | Como usuário, quero manter a sessão ativa | Token refresh funciona por 7 dias |
| AUTH-03 | Como admin, quero gerenciar usuários | Posso criar, editar, desativar usuários |

### 7.2 Board Kanban

| ID | User Story | Critério de Aceitação |
|----|-----------|----------------------|
| BOARD-01 | Como usuário, quero visualizar o board | Colunas renderizadas com tarefas |
| BOARD-02 | Como usuário, quero criar uma tarefa | Task aparece na coluna correta |
| BOARD-03 | Como usuário, quiero mover tarefa com drag & drop | Column_id e position atualizados |
| BOARD-04 | Como usuário, quero visualizar detalhes da tarefa | Modal abre com todos os campos |

### 7.3 Planejamento

| ID | User Story | Critério de Aceitação |
|----|-----------|----------------------|
| PLAN-01 | Como usuário, quero criar um plano | Plano salvo com status "draft" |
| PLAN-02 | Como usuário, quero adicionar objetivos | Objetivos aparecem no detail |
| PLAN-03 | Como usuário, quero vincular tarefas | Tugas vinculadas ao plano |
| PLAN-04 | Como usuário, quero ver progresso % | Progress calculado em tempo real |

### 7.4 Relatórios

| ID | User Story | Critério de Aceitação |
|----|-----------|----------------------|
| REPORT-01 | Como usuário, quero filtrar por período | PDF contém apenas tarefas do período |
| REPORT-02 | Como usuário, quiero filtrar por status | PDF segregado por status |
| REPORT-03 | Como usuário, querer exportar PDF | Arquivo baixado automaticamente |

---

## 8. Métricas de Produto

### 8.1 North Star Metric

**Tempo Médio de Setup**: < 30 minutos do clone ao primeiro uso

### 8.2 métricas de Engajamento

| Métrica | Target | Como Medir |
|---------|--------|------------|
| TASks criadas/dia/usuario | > 5 | Eventos de criação |
| Movimentações no board | > 10/dia | Eventos de move |
| Planos criados/mês | > 2 | Contagem mensal |
| PDFs exportados/semana | > 3 | Contagem semanal |

### 8.3 métricas de Retenção

| Métrica | Target | Como Medir |
|---------|--------|------------|
| Day 1 Retention | > 60% | Usuários que voltam no dia 2 |
| Day 7 Retention | > 40% | Usuários que voltam na semana |
| Day 30 Retention | > 25% | Usuários que voltam no mês |

### 8.4 métricas Técnicas

| Métrica | Target | Como Medir |
|---------|--------|------------|
| API Response Time | < 200ms | P95 em produção |
| Frontend Load Time | < 3s | Lighthouse score |
| Uptime | > 99.5% | Monitoramento |
| Error Rate | < 1% | Sentry |

---

## 9. Roadmap de Features

### 9.1 Fase 1 — MVP Core (Semanas 1-4)

- [ ] Autenticação completa
- [ ] CRUD de tarefas
- [ ] Board Kanban básico
- [ ] Dashboard com métricas

### 9.2 Fase 2 — Board Plus (Semanas 5-8)

- [ ] Drag & drop completo
- [ ] Colunas configuráveis
- [ ] WIP limits
- [ ] Filtros no board

### 9.3 Fase 3 — Planejamento (Semanas 9-12)

- [ ] Módulo de planos
- [ ] Objetivos
- [ ] Vínculo tarefa-plano
- [ ] Progress tracking

### 9.4 Fase 4 — Relatórios (Semanas 13-16)

- [ ] 5 tipos de relatório
- [ ] Filtros avançados
- [ ] Exportação PDF
- [ ] Agendamento (future)

### 9.5 Fase 5 — Expansão (Semanas 17-20)

- [ ] Comentários
- [ ] Notificações
- [ ] Automações
- [ ] API pública

---

## 10. Riscos e Mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|-------|--------------|---------|----------|
| Escopo muito grande | Alta | Alto | MVP estrito, feature freeze |
| Performance SQLite | Média | Médio | Query optimization, indexes |
| Complexidade drag & drop | Alta | Usar @dnd-kit bem testado |
| Geração de PDF | Média | Alto | WeasyPrint com templates simples |
| Manutenibilidade | Média | Alto | Estrutura limpa, testes |

---

## 11. Orçamento e Recursos

### 11.1 Recursos Necessários

| Recurso | Quantidade | Custo Estimado |
|---------|------------|----------------|
| Desenvolvedor Full-Stack | 1 | R$ 8.000/mês |
| Servidor VPS | 1 | R$ 150/mês |
| Domínio | 1 | R$ 50/ano |

### 11.2 Estimativa de Esforço

| Fase | Horas Totais |
|------|-------------|
| Fase 1 | 160h |
| Fase 2 | 120h |
| Fase 3 | 80h |
| Fase 4 | 80h |
| Total | 440h |

---

## 12. Próximos Passos

1. **Revisão de PDR**: Validar com stakeholder
2. **Criação de SPECS**: Detalhar cada feature
3. **Setup do projeto**: Repositório, CI/CD básico
4. **Desenvolvimento da Fase 1**: Autenticação + CRUD
5. **Testes de usabilidade**: Validar com personas

---

> Documento aprovado para início de desenvolvimento.
> Versão: 1.0
> Data: Abril 2026
