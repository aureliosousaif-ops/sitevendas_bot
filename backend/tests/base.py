"""Fixtures compartilhadas. Nenhum teste acessa a internet: `requests` é sempre simulado."""
import time
from decimal import Decimal
from unittest import mock

from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from accounts.models import User
from catalog.models import Bot, Category, Plan
from core.models import StoreSettings
from payments import signature
from sales.models import Order

PASSWORD = "Senha-forte-123"
TOKEN = "TEST-token-muito-secreto"
SECRET = "webhook-secret-muito-secreto"
WEBHOOK = "/api/payments/webhooks/mercadopago/"


class FakeResponse:
    def __init__(self, data, status=200):
        self.data, self.status_code = data, status

    def json(self):
        return self.data


class FakeMercadoPago:
    """Substitui `requests.request` mantendo os pagamentos em memória."""

    def __init__(self):
        self.payments: dict[str, dict] = {}
        self.calls: list[tuple] = []
        self.by_key: dict[str, str] = {}
        self.next_id = 1000

    def add(self, order, status="approved", amount=None, method="pix", **extra) -> str:
        self.next_id += 1
        provider_id = str(self.next_id)
        self.payments[provider_id] = {
            "id": self.next_id,
            "status": status,
            "external_reference": str(order.uuid),
            "transaction_amount": float(amount if amount is not None else order.total),
            "currency_id": "BRL",
            "payment_method_id": method,
            **extra,
        }
        return provider_id

    def __call__(self, method, url, headers=None, json=None, params=None, timeout=None):
        path = url.removeprefix("https://api.mercadopago.com")
        self.calls.append((method, path, json, headers))
        assert timeout, "toda chamada externa precisa de timeout"
        key = (headers or {}).get("X-Idempotency-Key")
        if method == "POST":
            assert key, "POST sem X-Idempotency-Key"
        if path == "/v1/payments" and method == "POST":
            if key not in self.by_key:
                order = Order.objects.get(uuid=json["external_reference"])
                self.by_key[key] = self.add(order, status="pending")
                self.payments[self.by_key[key]]["point_of_interaction"] = {
                    "transaction_data": {"qr_code": "000201PIX", "qr_code_base64": "aGVsbG8=",
                                         "ticket_url": "https://mp.test/ticket"}
                }
            return FakeResponse(self.payments[self.by_key[key]], 201)
        if path == "/checkout/preferences":
            return FakeResponse({"id": "pref-1", "init_point": "https://mp.test/checkout"}, 201)
        if path == "/v1/payments/search":
            found = [p for p in self.payments.values() if p["external_reference"] == params["external_reference"]]
            return FakeResponse({"results": found})
        if path.endswith("/refunds"):
            return FakeResponse({"id": len(self.calls) + 5000, "status": "approved"}, 201)
        if path.startswith("/v1/payments/"):
            data = self.payments.get(path.rsplit("/", 1)[1])
            return FakeResponse(data, 200) if data else FakeResponse({}, 404)
        if path == "/users/me":
            return FakeResponse({"id": 1, "nickname": "LOJA"})
        raise AssertionError(f"chamada inesperada: {method} {path}")

    def count(self, method, path):
        return sum(1 for m, p, *_ in self.calls if m == method and p == path)


@override_settings(
    MERCADOPAGO_ACCESS_TOKEN="",
    MERCADOPAGO_WEBHOOK_SECRET="",
    PUBLIC_API_URL="https://api.example.test",
    PUBLIC_SITE_URL="https://loja.example.test",
    SECURE_SSL_REDIRECT=False,
)
class BaseTestCase(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.customer = User.objects.create_user("cliente@example.com", PASSWORD, name="Cliente")
        cls.other = User.objects.create_user("outro@example.com", PASSWORD, name="Outro")
        cls.admin = User.objects.create_superuser("admin@example.com", PASSWORD, name="Admin", role=User.Role.OWNER)
        cls.category = Category.objects.create(name="Atendimento", slug="atendimento")
        cls.bot = Bot.objects.create(name="Bot A", slug="bot-a", category=cls.category, is_featured=True)
        cls.plan = Plan.objects.create(bot=cls.bot, name="Mensal", billing_period="monthly", price=Decimal("50.00"))

    def setUp(self):
        cache.clear()  # zera o throttling entre testes
        self.mp = FakeMercadoPago()
        patcher = mock.patch("payments.mercadopago.requests.request", side_effect=self.mp)
        patcher.start()
        self.addCleanup(patcher.stop)

    def configure_mp(self):
        store = StoreSettings.load()
        store.set_mp_access_token(TOKEN)
        store.set_mp_webhook_secret(SECRET)
        store.save()

    def login(self, user=None):
        self.client.force_login(user or self.customer)

    def new_order(self, **body) -> Order:
        response = self.client.post("/api/orders/", {"plan_id": self.plan.pk, **body}, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        return Order.objects.get(uuid=response.data["id"])

    def pay(self, order, method="pix"):
        return self.client.post(f"/api/orders/{order.uuid}/pay/", {"method": method}, format="json")

    def webhook(self, data_id, request_id="req-1", topic="payment", secret=SECRET, ts=None, sign=True):
        ts = str(ts or int(time.time()))
        headers = {"HTTP_X_REQUEST_ID": request_id}
        if sign:
            digest = signature.expected_signature(secret, str(data_id), request_id, ts)
            headers["HTTP_X_SIGNATURE"] = f"ts={ts},v1={digest}"
        return self.client.post(
            f"{WEBHOOK}?data.id={data_id}&type={topic}",
            {"type": topic, "action": "payment.updated", "data": {"id": str(data_id)}},
            format="json",
            **headers,
        )
