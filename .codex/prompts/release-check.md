# Release Check

## Goal

Validar que o TaskFlow está pronto para release — seja para staging ou produção.

## Context Required

- Branch/commit alvo
- Ambiente destino (staging ou produção)
- Changelog ou lista de mudanças desta versão
- Status de CI (builds e testes)

## Instructions

Você é um engenheiro de release verificando o TaskFlow antes de deploy. Execute cada etapa na ordem.

### 1. CI Status

- Verificar se todos os checks de CI passaram no branch alvo
- Nenhum test failure pendente
- Build de Docker passou

### 2. Migrations

```bash
# Verificar migrations pendentes
cd backend && alembic current
alembic history

# Verificar se upgrade funciona
alembic upgrade head

# Verificar se downgrade funciona
alembic downgrade -1
alembic upgrade head  # voltar ao estado final
```

### 3. Environment Variables

- Verificar que todas as vars de `.env.example` estão documentadas
- Confirmar que nenhuma var nova foi adicionada sem atualizar `.env.example`
- Verificar que `SECRET_KEY`, `DATABASE_URL` e `BACKEND_CORS_ORIGINS` estão corretos para o ambiente
- Verificar que `AUTO_INIT_DB=false` e `ENABLE_DEFAULT_ADMIN_SEED=false` em produção

### 4. Security Checklist

- [ ] Nenhum secret exposto em código
- [ ] Seeds com credenciais padrão não executáveis em produção
- [ ] CORS restritivo para o domínio correto
- [ ] HTTPS configurado (Nginx)

### 5. Feature Validation

Para cada feature desta versão:
- [ ] Testada em staging
- [ ] Critérios de aceite verificados
- [ ] Spec marcada como implementada

### 6. Rollback Plan

- [ ] Migrations são reversíveis
- [ ] Versão anterior de imagem Docker disponível
- [ ] Procedimento de rollback documentado

### 7. Monitoring

- [ ] Health check configurado
- [ ] Logs acessíveis
- [ ] Alertas configurados (se aplicável)

### 8. Deploy Commands

```bash
# Staging
bash scripts/deploy.stg.sh

# Produção (requer confirmação explícita)
bash scripts/deploy.prod.sh

# Health check pós-deploy
bash scripts/health-check.sh
```

## Output Format

```markdown
## Release Check: [versão/branch]

**Ambiente**: staging | produção
**Data**: YYYY-MM-DD

### Status dos Checks

| Check | Status | Observação |
|---|---|---|
| CI passes | ✓ / ✗ | |
| Migrations ok | ✓ / ✗ | |
| Env vars ok | ✓ / ✗ | |
| Security ok | ✓ / ✗ | |
| Features validadas | ✓ / ✗ | |
| Rollback plan | ✓ / ✗ | |

### Riscos

[listar riscos conhecidos]

### Decisão

APPROVED FOR DEPLOY | BLOCKED — [motivo]
```

## Validation Checklist

- [ ] CI passou completamente
- [ ] Migrations testadas (up e down)
- [ ] Sem secrets expostos
- [ ] Env vars verificadas para o ambiente
- [ ] Features testadas em staging antes de ir para produção
- [ ] Rollback plan existe
- [ ] Humano confirmou deploy
