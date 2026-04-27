import json
from typing import Any, Optional

from app.config import settings

try:
    import stripe
except ImportError:  # pragma: no cover - handled in runtime fallback
    stripe = None


class StripeNotConfiguredError(RuntimeError):
    pass


PRICE_BY_PLAN = {
    "free": settings.STRIPE_PRICE_FREE_BRL,
    "pro": settings.STRIPE_PRICE_PRO_BRL,
    "business": settings.STRIPE_PRICE_BUSINESS_BRL,
}


def _get_stripe_client():
    if stripe is None:
        raise StripeNotConfiguredError(
            "SDK do Stripe não instalada. Adicione 'stripe' nas dependências."
        )
    if not settings.STRIPE_SECRET_KEY:
        raise StripeNotConfiguredError("STRIPE_SECRET_KEY não configurada.")
    stripe.api_key = settings.STRIPE_SECRET_KEY
    return stripe


def resolve_price_id(plan_code: str) -> str:
    price_id = PRICE_BY_PLAN.get(plan_code)
    if not price_id:
        raise StripeNotConfiguredError(
            f"Price ID não configurado para o plano '{plan_code}'."
        )
    return price_id


def resolve_plan_code_by_price_id(price_id: Optional[str]) -> Optional[str]:
    if not price_id:
        return None
    for plan_code, mapped_price_id in PRICE_BY_PLAN.items():
        if mapped_price_id and mapped_price_id == price_id:
            return plan_code
    return None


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
    resolved_price_id = price_id or resolve_price_id(plan_code)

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
