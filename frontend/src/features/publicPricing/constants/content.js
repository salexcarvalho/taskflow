export function getFaqItems(systemName) {
  return [
    {
      q: `Como o ${systemName} funciona no produto?`,
      a: 'São assistentes operacionais aplicados ao fluxo real do workspace. Eles ajudam seu time a priorizar, identificar gargalos, sugerir próxima ação e decompor tarefas sem exigir um stack de automação complexo.',
    },
  {
    q: 'Preciso saber programar para usar?',
    a: 'Não. A plataforma foi pensada para operações, produto, liderança e times técnicos. Você configura workspaces, tarefas, prioridades, membros e uso de IA pela interface.',
  },
  {
    q: 'Como funciona a cobrança?',
    a: 'Os planos seguem uma estrutura pronta para Stripe com cobrança mensal ou anual. Você pode começar no plano gratuito, testar planos pagos e migrar conforme a operação cresce.',
  },
  {
    q: 'A IA substitui meu time?',
    a: 'Não. O papel da IA aqui é reduzir trabalho manual e acelerar decisão operacional. O time continua no controle, com permissões, orçamento e contexto do workspace.',
  },
  {
    q: 'Consigo escalar com segurança entre times e clientes?',
    a: 'Sim. A base do produto já inclui workspaces, RBAC, favoritos, dashboards, orçamentos de IA e estrutura de cobrança por plano para crescer com controle.',
  },
  ]
}

export function getFeatureItems(systemName) {
  return [
    {
      title: `${systemName} aplicado ao trabalho real`,
      desc: 'Priorização diária, detecção de tarefas travadas, próxima ação e decomposição inteligente sem depender de fluxos artificiais.',
      icon: 'ai',
    },
  {
    title: 'Interface simples e poderosa',
    desc: 'Boards, projetos, modo foco, relatórios e configurações em uma navegação direta para times que precisam operar rápido.',
    icon: 'focus',
  },
  {
    title: 'Centralização por workspace',
    desc: 'Operações, membros, permissões, identidade visual, preferências e custos de IA organizados dentro de um mesmo contexto operacional.',
    icon: 'kanban',
  },
  {
    title: 'Escalabilidade com governança',
    desc: 'RBAC, orçamentos por workspace, catálogo de planos e cobrança estruturada para sair do piloto e virar operação recorrente.',
    icon: 'reports',
  },
  {
    title: 'Automação inteligente com controle',
    desc: 'Heurística local, OpenRouter quando faz sentido, fallback e observabilidade para manter custo e confiabilidade sob controle.',
    icon: 'ai',
  },
  ]
}

export const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Configure seu workspace e agente',
    desc: 'Defina branding, membros, permissões, orçamento de IA e o contexto operacional que o agente vai usar.',
  },
  {
    step: '02',
    title: 'Defina tarefas, boards e prioridades',
    desc: 'Centralize backlog, projetos, foco e dashboards em um fluxo único para o time operar sem ruído.',
  },
  {
    step: '03',
    title: 'Execute automaticamente com IA',
    desc: 'Receba sugestões práticas, detecte gargalos e avance com próxima ação clara em vez de gestão manual fragmentada.',
  },
]

export const VALUE_PROOF_ITEMS = [
  {
    title: 'Mais produtividade operacional',
    desc: 'Painel executivo, próxima ação e visão diária reduzem tempo gasto decidindo o que fazer em seguida.',
  },
  {
    title: 'Menos trabalho manual',
    desc: 'IA útil no fluxo, foco integrado e gestão centralizada substituem planilhas, múltiplas ferramentas e follow-up disperso.',
  },
  {
    title: 'Escala com clareza',
    desc: 'Workspaces, RBAC e cobrança por plano ajudam a crescer sem perder controle, contexto ou previsibilidade.',
  },
]