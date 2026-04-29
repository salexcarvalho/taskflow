import json
from typing import Any, Optional

from app.config import settings

try:
    import stripe
except ImportError:  # pragma: no cover - handled in runtime fallback
    stripe = None


class StripeNotConfiguredError(RuntimeError):
    pass


def _get_stripe_client():
    if stripe is None:
        raise StripeNotConfiguredError(
            "SDK do Stripe não instalada. Adicione 'stripe' nas dependências."
        )
    if not settings.STRIPE_SECRET_KEY:
        raise StripeNotConfiguredError("STRIPE_SECRET_KEY não configurada.")
    stripe.api_key = settings.STRIPE_SECRET_KEY
    return stripe


def create_checkout_session(
    *,
    workspace_id: int,
    plan_code: str,
    customer_email: str,
    success_url: str,
    cancel_url: str,
    customer_id: Optional[str] = None,
    price_id: Optional[str] = None,
) -> dict[str, Any]:
    client = _get_stripe_client()
    if not price_id:
        raise StripeNotConfiguredError(
            f"Price ID não configurado para o plano '{plan_code}'. Configure o stripe_price_id no catálogo de planos."
        )
    resolved_price_id = price_id

    session = client.checkout.Session.create(
        mode="subscription",
        customer=customer_id,
        customer_email=None if customer_id else customer_email,
        line_items=[{"price": resolved_price_id, "quantity": 1}],
        success_url=success_url,
        cancel_url=cancel_url,
        allow_promotion_codes=True,
        metadata={"workspace_id": str(workspace_id), "plan_code": plan_code},
        subscription_data={
            "metadata": {"workspace_id": str(workspace_id), "plan_code": plan_code}
        },
    )
    return {
        "checkout_url": session.url,
        "session_id": session.id,
        "customer_id": session.customer,
        "subscription_id": session.subscription,
        "price_id": resolved_price_id,
    }


def create_billing_portal_session(*, customer_id: str, return_url: str) -> str:
    client = _get_stripe_client()
    session = client.billing_portal.Session.create(
        customer=customer_id,
        return_url=return_url,
    )
    return session.url


def retrieve_subscription(subscription_id: str) -> dict[str, Any]:
    client = _get_stripe_client()
    return client.Subscription.retrieve(subscription_id)


def list_customer_subscriptions(customer_id: str, *, limit: int = 3) -> list[dict[str, Any]]:
    client = _get_stripe_client()
    response = client.Subscription.list(customer=customer_id, limit=limit)
    return list(response.data)


def construct_webhook_event(payload: bytes, signature: Optional[str]) -> dict[str, Any]:
    if settings.STRIPE_WEBHOOK_SECRET:
        if not signature:
            raise ValueError("Assinatura Stripe ausente para webhook assinado.")
        client = _get_stripe_client()
        event = client.Webhook.construct_event(
            payload=payload,
            sig_header=signature,
            secret=settings.STRIPE_WEBHOOK_SECRET,
        )
        return event

    if not settings.STRIPE_ALLOW_INSECURE_WEBHOOKS:
        raise ValueError(
            "Webhook sem segredo está desabilitado. Configure STRIPE_WEBHOOK_SECRET."
        )

    data = json.loads(payload.decode("utf-8"))
    if not isinstance(data, dict) or "type" not in data:
        raise ValueError("Payload de webhook inválido.")
    return data
