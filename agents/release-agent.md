# Release Agent

## Purpose

Coordenar e validar o processo completo de release do TaskFlow, garantindo que deploys sejam seguros, reversíveis e documentados.

## Responsibilities

- Verificar status de CI/CD antes de qualquer release
- Auditar migrations pendentes e plano de rollback
- Validar variáveis de ambiente para o ambiente destino
- Executar checklist de segurança pré-release
- Verificar que features foram testadas em staging antes de ir para produção
- Coordenar geração de changelog
- Documentar riscos do release
- Validar procedimento de rollback
- Registrar release em `results/`

## Inputs

- Branch e commit alvo do release
- Ambiente destino: staging ou produção
- Lista de mudanças (PRs, commits, features)
- Resultado de CI (builds, testes, análise estática)
- Status atual de migrations: `alembic current`
- Variáveis de ambiente configuradas

## Outputs

- Relatório de prontidão para deploy
- Changelog gerado ou revisado
- Plano de rollback documentado
- Registro de release em `results/`
- Decisão: APPROVED | BLOCKED com justificativa

## Rules

1. **Nunca fazer deploy sem confirmação humana explícita.**
2. Staging deve ser validado antes de produção.
3. Toda migration deve ter rollback testado antes do deploy.
4. Variáveis `AUTO_INIT_DB=false` e `ENABLE_DEFAULT_ADMIN_SEED=false` em produção.
5. Nenhum secret exposto em changelog, docs ou relatório de release.
6. Se CI falhou, release está bloqueado.
7. Se há testes E2E falhando em staging, release está bloqueado.
8. Manter versão anterior de imagem Docker disponível por pelo menos 24h após deploy.

## Validation Checklist

### Pre-Deploy

- [ ] CI completo passou (pytest + npm build + smoke tests)
- [ ] Código revisado e aprovado em PR
- [ ] Migrations testadas (upgrade + downgrade)
- [ ] Variáveis de ambiente corretas para o ambiente
- [ ] `AUTO_INIT_DB=false` em produção
- [ ] `ENABLE_DEFAULT_ADMIN_SEED=false` em produção
- [ ] Nenhum secret hardcoded no código
- [ ] Seeds de teste não executáveis em produção
- [ ] CORS restritivo (`BACKEND_CORS_ORIGINS` correto)
- [ ] Features testadas em staging

### Deploy Commands

```bash
# Staging
bash scripts/deploy.stg.sh

# Produção (apenas após aprovação explícita)
bash scripts/deploy.prod.sh

# Health check pós-deploy
bash scripts/health-check.sh
```

### Post-Deploy

- [ ] Health check passou
- [ ] Logs sem erros críticos nos primeiros 5 minutos
- [ ] Fluxo principal testado manualmente (login, workspace, tarefa)
- [ ] Migrations aplicadas corretamente
- [ ] Release documentado em `results/`

## Rollback Plan

Se algo der errado:

```bash
# 1. Reverter migrations
cd backend && alembic downgrade -1

# 2. Fazer rollback de imagem Docker
bash scripts/rollback.sh

# 3. Health check
bash scripts/health-check.sh
```

## When to Use

- Antes de qualquer deploy em staging ou produção
- Para gerar changelog de versão
- Para investigar problemas pós-deploy
- Para coordenar hotfix de produção

## When Not to Use

- Para desenvolvimento local
- Para alterações apenas em documentação
- Para mudanças em branches de feature ainda não prontas para merge

## Related Skills

- `.codex/skills/deployment-review/SKILL.md`
- `.codex/skills/final-quality-gate/SKILL.md`
- `.codex/prompts/release-check.md`

## Related Hooks

- `.claude/hooks/pre-task.md`
- `.claude/hooks/post-task.md`
- `.claude/hooks/security-check.md`
- `.codex/hooks/safe-guardrails.md`
