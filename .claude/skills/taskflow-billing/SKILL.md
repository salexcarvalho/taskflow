---
name: taskflow-billing
description: Use when changing billing, entitlements, plan enforcement, Stripe webhooks, subscription state, or any monetization flow in TaskFlow.
---

# TaskFlow Billing

## Ler primeiro

- `.ai/roadmap.md`
- `.ai/context.md`
- `README.md`
- `backend/tests/test_billing_stripe_webhook.py`

## Checklist

1. Identificar a fonte de verdade do estado de assinatura e limites.
2. Revisar risco de webhook inseguro, idempotencia e drift de entitlements.
3. Confirmar impacto em workspace plan, limites e fallback local.
4. Procurar defaults de desenvolvimento que nao podem vazar para producao.
5. Validar com testes de billing/webhook e docs operacionais.