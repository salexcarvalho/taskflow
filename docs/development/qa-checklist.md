# QA Checklist

Checklist operacional para validar o TaskFlow antes de merge, release ou handoff.

## Escopo

- Frontend SPA em React/Vite
- Backend FastAPI com RBAC e multi-tenant por workspace
- Fluxos principais de operação, administração e configurações

## Pré-requisitos

- Backend disponível e respondendo em `/api`
- Frontend disponível em `http://localhost:3200` ou `http://localhost:3000`
- Base com seed aplicada para perfis de teste
- Pelo menos 4 perfis validados: `owner`, `admin`, `manager`, `member` (e `guest` quando o fluxo exigir)

## Smoke crítico

- Login com credenciais válidas
- Login com credenciais inválidas
- Bootstrap onboarding
- Dashboard
- Tarefas
- Quadros
- Projetos
- Clientes
- Foco
- Relatórios
- Usuários
- Permissões
- Billing
- Configurações
- Logs e Auditoria

## Auth e Sessão

- Login redireciona corretamente para onboarding quando bootstrap estiver pendente
- Logout invalida a sessão e retorna para login
- Refresh de página em rota protegida mantém sessão válida
- Usuário sem sessão é redirecionado para login
- Erro de credencial inválida é exibido

## Workspace e Tenantização

- Workspace ativo é exibido corretamente
- Troca de workspace atualiza dados visíveis
- Dados de um workspace não vazam para outro
- Favoritos são persistidos por workspace
- Branding e preferências são carregados por workspace

## RBAC

- `owner` acessa configurações administrativas
- `admin` acessa o que a política permite
- `manager` acessa operações intermediárias permitidas pela matriz
- `member` não acessa telas administrativas restritas
- `guest` não consegue mutar dados protegidos fora do escopo permitido
- Erros de permissão retornam feedback adequado na UI

## Operação principal

### Tarefas

- Criar tarefa
- Editar tarefa
- Alterar status
- Concluir tarefa
- Validar estados vazios

### Quadros

- Criar quadro
- Visualizar colunas
- Mover tarefa entre colunas
- Persistir mudança após reload

### Projetos

- Criar projeto
- Listar projeto
- Editar projeto

### Clientes

- Criar cliente
- Editar cliente
- Listar cliente

### Foco

- Iniciar sessão
- Pausar sessão
- Encerrar sessão
- Confirmar persistência/feedback visual

### Relatórios

- Carregamento sem erro
- Estado vazio correto
- Métricas não quebram com workspace sem dados

## Configurações

### Branding

- Nome do workspace carrega corretamente
- Upload de logo light abre modal de recorte
- Upload de logo dark abre modal de recorte
- Upload de ícone abre modal de recorte quadrado
- Aplicar recorte fecha modal e atualiza preview
- Salvar branding persiste dados sem erro silencioso

### Preferências

- Alternar tema
- Alternar notificações in-app
- Alternar notificações por e-mail
- Editar horário de silêncio
- Alternar alertas de foco
- Alternar auto-start do timer

### IA

- Super admin vê configuração global
- Usuário sem permissão recebe bloqueio adequado
- Recarregar configuração funciona
- Testar conexão mostra status

### Segurança

- Política de 2FA do workspace atualiza
- Setup de 2FA abre fluxo
- Timeout de sessão salva valor novo
- Link para alteração de senha funciona

## Administração

- Usuários lista sem erro
- Permissões carrega matriz/RBAC
- Billing carrega visão financeira
- Admin Plans abre sem redirect incorreto
- Logs e Auditoria carregam sem crash

## Testes negativos

- Campos obrigatórios vazios
- API fora do ar
- Falha 403 em mutation protegida
- Workspace sem dados
- Upload de arquivo inválido
- Reload em rota profunda como `/settings/logs-auditoria`

## Evidências mínimas

- Captura de tela ou vídeo de smoke crítico
- Console sem erros inesperados nas rotas principais
- Resultado de `pytest` backend
- Resultado de `vitest` frontend
- Lista de bugs classificados por severidade

## Critério de saída

- Smoke crítico aprovado
- Nenhum bug bloqueante aberto
- Fluxos críticos aprovados nos perfis necessários
- Sem loop de navegação/reload inesperado em telas principais
- Testes automatizados relevantes aprovados
