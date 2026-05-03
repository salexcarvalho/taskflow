from __future__ import annotations

from typing import Optional, Protocol

from app.services import stripe_service


class PaymentGateway(Protocol):
    name: str

    def create_checkout_session(
        self,
        *,
        workspace_id: int,
        plan_code: str,
        customer_email: str,
        success_url: str,
        cancel_url: str,
        customer_id: Optional[str] = None,
        price_id: Optional[str] = None,
    ) -> dict:
        ...

    def create_billing_portal_session(self, *, customer_id: str, return_url: str) -> str:
        ...

    def construct_webhook_event(self, payload: bytes, signature: Optional[str]) -> dict:
        ...

    def retrieve_subscription(self, subscription_id: str) -> dict:
        ...

    def list_customer_subscriptions(self, customer_id: str, *, limit: int = 1) -> list[dict]:
        ...


class StripePaymentGateway:
    name = "stripe"

    def create_checkout_session(
        self,
        *,
        workspace_id: int,
        plan_code: str,
        customer_email: str,
        success_url: str,
        cancel_url: str,
        customer_id: Optional[str] = None,
        price_id: Optional[str] = None,
    ) -> dict:
        return stripe_service.create_checkout_session(
            workspace_id=workspace_id,
            plan_code=plan_code,
            customer_email=customer_email,
            success_url=success_url,
            cancel_url=cancel_url,
            customer_id=customer_id,
            price_id=price_id,
        )

    def create_billing_portal_session(self, *, customer_id: str, return_url: str) -> str:
        return stripe_service.create_billing_portal_session(
            customer_id=customer_id,
            return_url=return_url,
        )

    def construct_webhook_event(self, payload: bytes, signature: Optional[str]) -> dict:
        return stripe_service.construct_webhook_event(payload, signature)

    def retrieve_subscription(self, subscription_id: str) -> dict:
        return stripe_service.retrieve_subscription(subscription_id)

    def list_customer_subscriptions(self, customer_id: str, *, limit: int = 1) -> list[dict]:
        return stripe_service.list_customer_subscriptions(customer_id, limit=limit)


class PagarmePaymentGateway:
    name = "pagarme"

    def _not_implemented(self):
        raise NotImplementedError("Gateway Pagar.me ainda não implementado neste corte.")

    def create_checkout_session(self, **kwargs) -> dict:
        self._not_implemented()

    def create_billing_portal_session(self, **kwargs) -> str:
        self._not_implemented()

    def construct_webhook_event(self, payload: bytes, signature: Optional[str]) -> dict:
        self._not_implemented()

    def retrieve_subscription(self, subscription_id: str) -> dict:
        self._not_implemented()

    def list_customer_subscriptions(self, customer_id: str, *, limit: int = 1) -> list[dict]:
        self._not_implemented()


def get_payment_gateway(name: str = "stripe") -> PaymentGateway:
    normalized = str(name or "stripe").strip().lower()
    if normalized == "pagarme":
        return PagarmePaymentGateway()
    return StripePaymentGateway()
