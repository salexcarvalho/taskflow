# Troubleshooting

Guia de resolução de problemas comuns no TaskFlow.

## Common Problems

### Backend não sobe

**Sintoma:** `uvicorn app.main:app --reload` falha na inicialização.

**Possíveis causas:**
1. Variável de ambiente ausente
2. Migration não aplicada
3. Dependência não instalada
4. Porta em uso

**Diagnóstico:**
```bash
# Verificar env vars
cat backend/.env.example

# Verificar se venv está ativo
which python  # deve apontar para .venv ou venv

# Verificar dependências
pip install -r requirements.txt

# Verificar migrations
alembic current
alembic upgrade head

# Verificar porta
lsof -i :8090
```

### Frontend não sobe

**Sintoma:** `npm run dev` falha.

```bash
# Reinstalar dependências
cd frontend && rm -rf node_modules package-lock.json
npm install

# Verificar .env
cat frontend/.env.example

# Verificar versão do Node
node --version  # requer Node 18+
```

### Testes falhando

**Backend:**
```bash
# Rodar com output detalhado
pytest -v --tb=short

# Verificar banco de teste
PYTHONPATH=. DATABASE_URL=sqlite:///./test.db pytest tests/ -v

# Rodar apenas testes de um módulo
pytest tests/test_workspace_rbac.py -v
```

**Frontend:**
```bash
# Rodar com output detalhado
npx vitest run --reporter=verbose

# Limpar cache do Vite
rm -rf node_modules/.vite
npm run build
```

### Docker não sobe

```bash
# Verificar logs
docker compose logs backend
docker compose logs frontend

# Rebuildar sem cache
docker compose build --no-cache
docker compose up

# Verificar se portas estão livres
lsof -i :8090
lsof -i :3000
lsof -i :3200
lsof -i :5432
```

### Migrations com conflito

```bash
# Ver estado atual
alembic current
alembic history --verbose

# Resolver conflito de heads
alembic merge heads -m "merge heads"

# Reverter e reaplicar
alembic downgrade base
alembic upgrade head
```

### Erro 401 Unauthorized

- Verificar se token JWT está sendo enviado no header: `Authorization: Bearer <token>`
- Verificar se token não expirou (padrão: 480 minutos)
- Verificar se `SECRET_KEY` está configurada corretamente

### Erro 403 Forbidden

- Verificar role do usuário no workspace
- Verificar se `workspace_id` está correto no header ou URL
- Verificar logs do backend para mensagem de `authorization_service`

### Erro 404 Not Found

- Verificar se o `workspace_id` correto está sendo usado
- Verificar se o recurso pertence ao workspace atual
- Verificar se a rota existe: `GET /api/v1/` retorna lista de rotas

### Dados não aparecem no frontend

- Verificar `VITE_API_URL` no frontend
- Verificar CORS: `BACKEND_CORS_ORIGINS` inclui a origem do frontend
- Verificar Network tab no browser para ver resposta real da API
- Verificar header `X-Workspace-ID` sendo enviado nas requisições

## Logs

```bash
# Backend logs em desenvolvimento
uvicorn app.main:app --reload --log-level debug

# Docker logs
docker compose logs -f backend
docker compose logs -f frontend

# Logs com filtro
docker compose logs backend 2>&1 | grep ERROR
```

## Debug Commands

```bash
# Verificar saúde do backend
curl http://localhost:8090/health

# Testar autenticação
curl -X POST http://localhost:8090/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@acme.com","password":"Taskflow123!"}'

# Ver rotas disponíveis
curl http://localhost:8090/openapi.json | python -m json.tool | grep '"path"'
```

## Known Issues

- **SQLite WAL mode**: em desenvolvimento com múltiplos workers, pode haver lock errors. Use `DATABASE_URL=sqlite:///./taskflow.db?check_same_thread=False`.
- **Playwright em CI**: testes E2E requerem `scripts/prepare-e2e.sh` para setup do banco.
- **MinIO não configurado**: features de upload falharão silenciosamente se `MINIO_*` vars não estiverem configuradas.

## Recovery Steps

### Banco corrompido (desenvolvimento)

```bash
# Apagar banco e recriar
cd backend
rm -f taskflow.db
alembic upgrade head
PYTHONPATH=. python scripts/seed_test_data.py
```

### Estado inconsistente de containers

```bash
docker compose down -v  # remove volumes tambem
docker compose up --build
```

### Rollback de produção

```bash
bash scripts/rollback.sh
bash scripts/health-check.sh
```
