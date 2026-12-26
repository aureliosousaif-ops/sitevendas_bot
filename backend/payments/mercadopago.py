"""Cliente HTTP mínimo da API do Mercado Pago."""
import logging

import requests
from rest_framework.exceptions import APIException

from core.models import StoreSettings

logger = logging.getLogger("nickzinha.payments")

BASE_URL = "https://api.mercadopago.com"
TIMEOUT = (5, 20)


class NotConfigured(APIException):
    status_code = 503
    default_detail = "Pagamentos ainda não configurados. Configure o Mercado Pago no painel administrativo."
    default_code = "payments_not_configured"


class MercadoPagoError(APIException):
    status_code = 502
    default_detail = "Não foi possível comunicar com o Mercado Pago. Tente novamente."
    default_code = "payment_provider_error"

    def __init__(self, provider_status: int | None = None):
        super().__init__()
        self.provider_status = provider_status

    @property
    def is_definitive(self) -> bool:
        """O MP recusou a requisição (repetir com o mesmo corpo não adianta)."""
        return self.provider_status is not None and 400 <= self.provider_status < 500 and self.provider_status != 429


class Client:
    def __init__(self, token: str):
        self._token = token

    @classmethod
    def from_settings(cls) -> "Client":
        token = StoreSettings.load().mp_access_token
        if not token:
            raise NotConfigured()
        return cls(token)

    def _request(self, method: str, path: str, *, json=None, params=None, idempotency_key=None) -> dict:
        headers = {"Authorization": f"Bearer {self._token}"}
        if idempotency_key:
            headers["X-Idempotency-Key"] = idempotency_key
        try:
            response = requests.request(
                method, BASE_URL + path, headers=headers, json=json, params=params, timeout=TIMEOUT
            )
        except requests.RequestException as exc:
            logger.error("mp_request_failed method=%s path=%s error=%s", method, path, type(exc).__name__)
            raise MercadoPagoError() from exc
        if not 200 <= response.status_code < 300:
            # O corpo não é logado: pode conter dados do pagador.
            logger.warning("mp_request_rejected method=%s path=%s status=%s", method, path, response.status_code)
            raise MercadoPagoError(response.status_code)
        try:
            return response.json()
        except ValueError as exc:
            raise MercadoPagoError() from exc

    def create_payment(self, body: dict, idempotency_key: str) -> dict:
        return self._request("POST", "/v1/payments", json=body, idempotency_key=idempotency_key)

    def get_payment(self, payment_id: str) -> dict:
        if not str(payment_id).isdigit():
            raise MercadoPagoError(404)  # nunca interpolar valores arbitrários no caminho
        return self._request("GET", f"/v1/payments/{payment_id}")

    def search_payments(self, external_reference: str) -> list[dict]:
        data = self._request("GET", "/v1/payments/search", params={"external_reference": external_reference})
        return data.get("results", [])

    def create_preference(self, body: dict, idempotency_key: str) -> dict:
        return self._request("POST", "/checkout/preferences", json=body, idempotency_key=idempotency_key)

    def refund(self, payment_id: str, amount, idempotency_key: str) -> dict:
        body = {"amount": float(amount)} if amount is not None else {}
        return self._request(
            "POST", f"/v1/payments/{payment_id}/refunds", json=body, idempotency_key=idempotency_key
        )

    def me(self) -> dict:
        return self._request("GET", "/users/me")
