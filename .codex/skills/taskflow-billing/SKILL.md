# TaskFlow Billing

## Use quando

- alterar billing, limites de plano, Stripe, webhooks, entitlements ou sincronizacao de assinatura

## Checklist

1. Ler os testes de webhook e a documentacao de billing do projeto.
2. Revisar idempotencia, seguranca do webhook e defaults de dev.
3. Confirmar efeitos em limites por workspace.
4. Validar com testes de billing e atualizacao de docs.