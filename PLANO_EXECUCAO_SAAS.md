# PLANO_EXECUCAO_SAAS.md

## 1. Resumo
Este plano implementa três entregas principais no TaskFlow:

1. Dropdown no nome do usuário com opções `Minha conta`, `Alterar senha`, `Configuração` e `Sair`.
2. Modelo de **Projetos** reaproveitando `plans`, com regra obrigatória: **toda task deve ter 1 projeto**.
3. Cadastro BR completo com validação estrita:
   - Usuário (PF): CPF, telefones e endereço.
   - Workspace (PJ): CNPJ, razão social, telefones e endereço.

Decisões fixadas:
- `plans` vira conceito funcional de `projects` (com compatibilidade legada).
- Cardinalidade task-projeto: `1:1` (uma task pertence a um único projeto).
- Fluxo de cadastro: auto-cadastro público + convite/admin.
- Alteração de senha exige senha atual.
- Validação BR estrita (CPF/CNPJ com dígito, telefone BR e endereço obrigatório).

## 2. Mudanças de Backend e Dados
### 2.1 Conta e autenticação
- Criar endpoints:
  - `POST /api/v1/auth/register`
  - `PATCH /api/v1/auth/me`
  - `POST /api/v1/auth/change-password`
- Expandir `GET /api/v1/auth/me` para retornar dados de perfil estendido.

### 2.2 Cadastro BR
- Usuário:
  - Campos: `cpf`, `phone_primary`, `phone_secondary`, `address_zipcode`, `address_street`, `address_number`, `address_complement`, `address_district`, `address_city`, `address_state`.
- Workspace:
  - Campos: `cnpj`, `legal_name`, `billing_email`, `phone_primary`, `phone_secondary`, `address_zipcode`, `address_street`, `address_number`, `address_complement`, `address_district`, `address_city`, `address_state`.
- Regras:
  - Normalização para formato persistido.
  - Validação estrita para CPF/CNPJ.
  - Endereço obrigatório conforme escopo PF/PJ.

### 2.3 Projetos e tasks
- Criar alias de API para projetos:
  - `GET/POST/PATCH/DELETE /api/v1/projects...` usando a base atual de `plans`.
- Manter compatibilidade de `/plans` durante transição.
- Em `tasks`:
  - Adicionar `project_id` (FK para `plans.id`).
  - Tornar obrigatório após backfill.
  - Adicionar filtro `project_id` em listagem e relatórios.
- Migração:
  - Criar projeto padrão por workspace (`Backlog`).
  - Atribuir tasks sem projeto ao projeto padrão.
  - Aplicar `NOT NULL` em `tasks.project_id`.

## 3. Mudanças de Frontend/UX
### 3.1 Header e dropdown de usuário
- Substituir bloco atual de avatar/nome por componente dropdown.
- Itens:
  - `Minha conta` -> rota `/account`
  - `Alterar senha` -> seção de segurança em `/account`
  - `Configuração` -> `/settings`
  - `Sair` -> logout atual

### 3.2 Minha Conta
- Nova página `/account` com abas:
  - `Perfil` (dados PF, contatos e endereço)
  - `Segurança` (troca de senha com senha atual + nova senha)

### 3.3 Projetos e tasks
- Renomear visão `Planning` para `Projetos`.
- Manter redirect de `/planning` para `/projects`.
- Em criação/edição de task:
  - Seleção de projeto obrigatória.
  - Exibir projeto em lista e cards de task.

### 3.4 Cadastro público
- Nova tela de registro com fluxo completo:
  - Dados de usuário (PF)
  - Dados de workspace/empresa (PJ)
- Mensagens de erro por campo com validação BR.

## 4. Fases de Implementação
1. Fase A — Banco e contratos:
   - migrations de perfil PF/PJ e `tasks.project_id`.
   - schemas e validações BR.
2. Fase B — Backend:
   - `register`, `me update`, `change-password`.
   - aliases `/projects` + obrigatoriedade de projeto em task.
3. Fase C — Frontend:
   - dropdown de usuário.
   - página `Minha conta`.
   - Tasks com projeto obrigatório.
   - `Planning` -> `Projetos`.
4. Fase D — Compatibilidade e documentação:
   - redirects e aliases legados.
   - atualização de docs funcionais e técnicas.

## 5. Testes e Critérios de Aceite
### 5.1 Backend
- Registro PF/PJ válido e inválido.
- Troca de senha com senha atual correta/incorreta.
- Bloqueio de criação de task sem `project_id`.
- Bloqueio de `project_id` de outro workspace.
- Consistência entre `/plans` e `/projects`.

### 5.2 Frontend
- Dropdown com navegação correta para as 4 opções.
- Cadastro público com validação BR por campo.
- Criação/edição de task com projeto obrigatório.
- Navegação de `Planning` para `Projetos` sem regressão.

### 5.3 Aceite final
- Fluxo completo funcional:
  - cadastro -> login -> minha conta -> criação de projeto -> criação de task vinculada ao projeto -> uso normal do produto.
- Sem quebra dos fluxos legados de workspace, RBAC e foco.
