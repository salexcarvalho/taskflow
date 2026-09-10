# Cenários de Teste — <nome do módulo>

> App: gestao
> Seção: Autenticação
> Rota(s): /login
> Spec relacionada: —
> E2e Playwright existente: gestao/e2e/01-login.spec.ts
> Perfis relevantes: todos
> Prioridade: P0

## Resumo
| ID | Título | Categoria | Prioridade | Status |
|---|---|---|---|---|
| G-01-01 | Login com credenciais válidas | Caminho feliz | P0 | Não iniciado |
| G-01-02 | Login com senha incorreta | Validação | P0 | Não iniciado |

## G-01-01 — Login com credenciais válidas
```gherkin
Dado que estou na tela de login
Quando informo e-mail e senha válidos de um usuário admin
E clico em "Entrar"
Então sou redirecionado pro dashboard do meu perfil
```

**Dados de teste**
admin@acme.com / Taskflow123!

## G-01-02 — Login com senha incorreta
```gherkin
Dado que estou na tela de login
Quando informo um e-mail válido e uma senha errada
E clico em "Entrar"
Então vejo a mensagem "Credenciais inválidas"
E permaneço na tela de login
```
