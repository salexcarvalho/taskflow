# Dependency Check Hook

## Objective

Verificar dependências do projeto antes de finalizar qualquer tarefa que adicione, remova ou atualize pacotes Python ou npm.

## Checklist

### Python (backend/)

- [ ] `requirements.txt` atualizado após adicionar/remover dependência
- [ ] Nenhuma dependência com vulnerabilidade conhecida (CVE crítica)
- [ ] Versões pinadas ou com range compatível (evitar `>=` sem upper bound)
- [ ] Dependência realmente necessária (não instalar o que não é usado)
- [ ] Compatível com Python 3.x usado no projeto
- [ ] Verificar conflitos entre versões: `pip check`

```bash
cd backend && source venv/bin/activate
pip check
pip list --outdated
```

### Node.js (frontend/)

- [ ] `package-lock.json` atualizado e commitado
- [ ] Nenhum pacote com vulnerabilidade crítica: `npm audit`
- [ ] Dependências de desenvolvimento não chegando ao bundle de produção
- [ ] Sem dependências não utilizadas

```bash
cd frontend
npm audit
npm ls --depth=0
```

### Lockfiles

- [ ] `requirements.txt` reflete o ambiente atual
- [ ] `package-lock.json` não tem conflitos
- [ ] Nenhum lockfile commitado com diferenças não intencionais

### Versioning

- [ ] Versões de pacotes compatíveis com ambientes staging e produção
- [ ] Nenhuma dependência experimental ou alpha em produção sem justificativa
- [ ] Nenhum `git+` ou `file:` dependency não documentada

### Build Impact

- [ ] Build do frontend ainda passa após mudança de dependência
- [ ] Testes do backend ainda passam após mudança de dependência

## Blocking Conditions

Tarefa deve ser bloqueada se:

- Dependência com CVE crítica ativa adicionada
- Lockfile ausente ou com conflito não resolvido
- `pip check` retorna conflitos
- `npm audit` retorna vulnerabilidades críticas

## Required Output

```
Dependency Check:
- Python deps: OK | CONFLICTS | VULNERABILITIES FOUND
- Node deps: OK | VULNERABILITIES FOUND | N/A
- Lockfiles: OK | MISSING | CONFLICT
- Build impact: OK | FAILED | NOT VERIFIED

Blocking: YES | NO
Issues: (list or "none")
```
