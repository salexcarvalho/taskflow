# Exemplo: Auditoria de Mudancas em Workspace

## Objetivo

Registrar e exibir alteracoes administrativas relevantes do workspace para melhorar rastreabilidade operacional.

## Contexto

- backend FastAPI
- frontend React
- dominio de RBAC e audit logs

## Escopo

- registrar evento ao alterar papel de membro
- expor listagem filtravel na UI administrativa
- manter isolamento por `workspace_id`

## Fora de escopo

- notificacao em tempo real
- exportacao em massa

## Contratos e comportamento

- backend valida permissao administrativa
- evento persiste em `audit_logs`
- frontend apenas consome endpoint autorizado

## Riscos

- leak cross-tenant
- excesso de dados sensiveis em payload
- falta de teste de regressao

## Validacao

- pytest cobrindo autorizacao e persistencia
- build frontend
- smoke de endpoint protegido
