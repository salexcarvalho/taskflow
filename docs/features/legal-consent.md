# LEGAL_CONSENT — Consentimento de Cookies e Aceite de Documentos Legais

Data de referência: **2026-07-06**.

## 1) Estado Atual (Real)

Implementado: dois sistemas independentes, com propósitos e níveis de persistência diferentes.

### Consentimento de cookies (anônimo, client-side)
- Banner de consentimento (`ConsentBanner`) montado globalmente via `ConsentContext`.
- Preferências armazenadas em `localStorage`, **não registradas no backend**.
- Gate para scripts de rastreamento (Clarity, Google Analytics): só inicializam se o usuário
  consentir.
- Não bloqueia navegação nem funcionalidades do produto — é apenas um banner não-modal.
- Link de "Preferências de cookies" acessível a qualquer momento na sidebar/rodapé
  (`CookiePreferencesLink`).

### Aceite de documentos legais (por usuário, registrado no backend)
- Documentos legais (`legal_documents`) versionados com `document_key` (`terms_of_use`,
  `privacy_policy`), `version`, `status` (`draft`/`published`/`archived`), conteúdo em texto.
- Aceite por usuário (`user_legal_acceptances`) registra `user_id`, `legal_document_id`,
  `document_key`, `version`, `accepted_at`, `ip_address`, `user_agent` — único por
  `(user_id, legal_document_id)`.
- No login/carregamento da sessão, o frontend (`LegalAcceptanceGate`) consulta
  `GET /legal/acceptance-status`; se houver documento publicado ainda não aceito pelo usuário,
  exibe `LegalAcceptanceModal` (overlay bloqueante) até que o usuário aceite via
  `POST /legal/accept`.
- Administração de documentos (`AdminLegalPage`, rotas `/legal/admin/documents/*`) restrita a
  `super_admin` via `require_admin`.

## 2) Regras Funcionais Aplicadas

- Apenas documentos com `status=published` exigem aceite; rascunhos e arquivados não bloqueiam.
- Aceite é por versão: publicar uma nova versão de um documento já aceito volta a exigir aceite.
- O gate de aceite é verificado uma vez por carregamento de sessão (mudança do objeto `user`);
  **não há polling** — um documento publicado durante uma sessão já ativa só é solicitado no
  próximo carregamento/login.
- O bloqueio do `LegalAcceptanceModal` é um overlay visual (`fixed inset-0 z-50`), não um guard de
  rota — não impede programaticamente chamadas de API por trás dele.
- Consentimento de cookies e aceite de documentos legais são independentes: um usuário pode
  recusar cookies não-essenciais e ainda assim precisar aceitar Termos de Uso/Política de
  Privacidade para usar o produto.

## 3) Modelo de Dados

`legal_documents`:
- `id`, `document_key`, `title`, `content`, `version`, `status`, `published_at`,
  `created_by`, `updated_by`, `created_at`, `updated_at`

`user_legal_acceptances`:
- `id`, `user_id`, `legal_document_id`, `document_key`, `version`, `accepted_at`,
  `ip_address`, `user_agent`, `created_at`
- Único por `(user_id, legal_document_id)`

## 4) Endpoints

Públicos:
- `GET /legal/documents` — lista documentos publicados
- `GET /legal/documents/{document_key}` — documento publicado por chave

Autenticados:
- `GET /legal/acceptance-status` — documentos pendentes de aceite para o usuário atual
- `POST /legal/accept` — registra aceite (`legal_document_id`, `user_agent`)

Admin (`super_admin`):
- `GET /legal/admin/documents`, `GET /legal/admin/documents/{doc_id}`
- CRUD/publish/archive de documentos legais

## 5) Gaps conhecidos

- Sem polling: documento publicado durante sessão ativa não é detectado até o próximo login.
- Overlay de aceite não é um route-guard real — não impede chamadas de API por trás do modal.
- Consentimento de cookies não é auditável (só localStorage) — se exigência legal futura
  precisar de prova de consentimento, será necessário persistir no backend também.
