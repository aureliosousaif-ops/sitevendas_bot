import io
import time
from datetime import timedelta
from decimal import Decimal
from unittest import mock

import requests
from django.core.management import call_command
from django.utils import timezone

from payments.models import Payment, Refund, WebhookEvent
from sales.models import Coupon, Order, Subscription

from .base import WEBHOOK, BaseTestCase


class OrderTests(BaseTestCase):
    def setUp(self):
        super().setUp()
        self.login()
        self.coupon = Coupon.objects.create(code="dez", discount_type="percent", value=10, max_uses=5)

    def test_server_price_and_coupon(self):
        order = self.new_order(coupon_code="Dez", total="0.01", unit_price="0.01")
        self.assertEqual((order.unit_price, order.discount, order.total),
                         (Decimal("50.00"), Decimal("5.00"), Decimal("45.00")))
        self.assertEqual(order.number, f"NB-{order.pk:06d}")
        self.assertEqual(self.new_order(coupon_code="DEZ").pk, order.pk)  # reaproveitado
        self.assertNotEqual(self.new_order().pk, order.pk)
        data = self.client.get(f"/api/orders/{order.uuid}/").data
        self.assertEqual((data["id"], data["total"], data["subscription_id"]), (str(order.uuid), "45.00", None))

    def test_coupon_rules(self):
        def validate(code):
            return self.client.post(
                "/api/orders/validate-coupon/", {"plan_id": self.plan.pk, "coupon_code": code}
            ).data

        self.assertEqual(validate("dez")["total"], "45.00")
        for code in ("nada", "x" * 60):
            response = self.client.post(
                "/api/orders/validate-coupon/", {"plan_id": self.plan.pk, "coupon_code": code}
            )
            self.assertEqual(response.status_code, 200)
            self.assertEqual(
                response.data,
                {"valid": False, "discount": "0.00", "total": "50.00", "message": "Cupom não encontrado."},
            )
        Coupon.objects.create(code="TUDO", discount_type="fixed", value=Decimal("49.50"))
        self.assertEqual(validate("tudo"), {"valid": True, "discount": "49.00", "total": "1.00",
                                            "message": "Cupom aplicado."})
        Coupon.objects.filter(pk=self.coupon.pk).update(valid_until=timezone.now() - timedelta(days=1))
        self.assertFalse(validate("dez")["valid"])
        response = self.client.post("/api/orders/", {"plan_id": self.plan.pk, "coupon_code": "dez"})
        self.assertIn("coupon_code", response.data)

    def test_coupon_use_reserved_on_order_and_released(self):
        Coupon.objects.filter(pk=self.coupon.pk).update(max_uses=1)
        order = self.new_order(coupon_code="dez")
        self.coupon.refresh_from_db()
        self.assertEqual(self.coupon.used_count, 1)
        Order.objects.filter(pk=order.pk).update(status=Order.Status.AWAITING)  # não é reaproveitado
        response = self.client.post("/api/orders/", {"plan_id": self.plan.pk, "coupon_code": "dez"})
        self.assertIn("coupon_code", response.data)  # esgotado pela reserva
        self.assertEqual(self.client.post(f"/api/orders/{order.uuid}/cancel/").status_code, 200)
        self.coupon.refresh_from_db()
        self.assertEqual(self.coupon.used_count, 0)
        self.assertEqual(self.client.post("/api/orders/", {"plan_id": self.plan.pk, "coupon_code": "dez"}).status_code, 201)

    def test_inactive_plan_cancel_and_unconfigured(self):
        order = self.new_order()
        response = self.pay(order)
        self.assertEqual(response.status_code, 503)
        self.assertIn("Pagamentos ainda não configurados", response.data["detail"])
        self.assertEqual(self.mp.calls, [])
        self.assertEqual(self.client.post(f"/api/orders/{order.uuid}/cancel/").data["status"], "cancelled")
        self.assertEqual(self.client.post(f"/api/orders/{order.uuid}/cancel/").status_code, 409)
        self.configure_mp()
        self.assertEqual(self.pay(order).status_code, 409)
        self.plan.is_active = False
        self.plan.save()
        self.assertEqual(self.client.post("/api/orders/", {"plan_id": self.plan.pk}).status_code, 400)

    def test_expire_orders(self):
        order = self.new_order()
        Order.objects.filter(pk=order.pk).update(created_at=timezone.now() - timedelta(hours=25))
        call_command("expire_orders", stdout=io.StringIO())
        order.refresh_from_db()
        self.assertEqual(order.status, "expired")


class PaymentTests(BaseTestCase):
    def setUp(self):
        super().setUp()
        self.configure_mp()
        self.login()

    def approve(self, order, request_id="req-1"):
        provider_id = order.payments.get().provider_payment_id
        self.mp.payments[provider_id]["status"] = "approved"
        response = self.webhook(provider_id, request_id)
        self.assertEqual(response.status_code, 200, response.data)
        return provider_id

    def test_pix_is_idempotent(self):
        order = self.new_order()
        first, second = self.pay(order), self.pay(order)
        self.assertEqual(first.status_code, 200, first.data)
        self.assertEqual(first.data["id"], second.data["id"])
        self.assertEqual(first.data["pix_qr_code"], "000201PIX")
        self.assertEqual(self.mp.count("POST", "/v1/payments"), 1)
        self.assertEqual(Payment.objects.count(), 1)
        body, headers = self.mp.calls[0][2], self.mp.calls[0][3]
        self.assertEqual(body["transaction_amount"], 50.0)
        self.assertEqual(body["external_reference"], str(order.uuid))
        self.assertEqual(body["notification_url"], "https://api.example.test" + WEBHOOK)
        self.assertEqual(headers["X-Idempotency-Key"], f"pix-{order.uuid}-1")
        order.refresh_from_db()
        self.assertEqual(order.status, "awaiting_payment")

    def test_checkout_reuses_preference(self):
        order = self.new_order()
        first, second = self.pay(order, "checkout"), self.pay(order, "checkout")
        self.assertEqual(first.data["checkout_url"], "https://mp.test/checkout")
        self.assertEqual(first.data["id"], second.data["id"])
        self.assertEqual(self.mp.count("POST", "/checkout/preferences"), 1)
        body = self.mp.calls[0][2]
        self.assertEqual(body["back_urls"]["success"], f"https://loja.example.test/checkout/{order.uuid}/status")
        self.assertEqual(body["auto_return"], "approved")
        # O pagamento real feito no checkout é encontrado pela busca e ocupa o registro existente.
        self.mp.add(order, method="visa")
        data = self.client.get(f"/api/orders/{order.uuid}/").data
        self.assertEqual(data["status"], "paid")
        self.assertEqual([(p["method"], p["status"]) for p in data["payments"]], [("checkout", "approved")])

    def test_get_order_sync_is_rate_limited(self):
        order = self.new_order()
        self.pay(order)
        path = f"/v1/payments/{order.payments.get().provider_payment_id}"
        self.client.get(f"/api/orders/{order.uuid}/")
        self.client.get(f"/api/orders/{order.uuid}/")
        self.assertEqual(self.mp.count("GET", path), 1)

    def test_provider_failure_keeps_key(self):
        order = self.new_order()
        with mock.patch("payments.mercadopago.requests.request", side_effect=requests.Timeout):
            self.assertEqual(self.pay(order).status_code, 502)
        self.assertEqual(self.pay(order).status_code, 200)
        self.assertEqual(Payment.objects.count(), 1)
        self.assertEqual(self.mp.calls[0][3]["X-Idempotency-Key"], f"pix-{order.uuid}-1")

    def test_webhook_signature(self):
        order = self.new_order()
        self.pay(order)
        provider_id = order.payments.get().provider_payment_id
        self.mp.payments[provider_id]["status"] = "approved"
        self.client.logout()
        self.assertEqual(self.webhook(provider_id, sign=False).status_code, 401)
        self.assertEqual(self.webhook(provider_id, secret="errado").status_code, 401)
        self.assertEqual(self.webhook(provider_id, ts=int(time.time()) - 3600).status_code, 401)
        self.assertEqual(WebhookEvent.objects.count(), 0)
        order.refresh_from_db()
        self.assertEqual(order.status, "awaiting_payment")
        self.assertEqual(self.webhook(provider_id, ts=int(time.time() * 1000)).status_code, 200)
        order.refresh_from_db()
        self.assertEqual(order.status, "paid")

    def test_webhook_refused_without_secret(self):
        from core.models import StoreSettings

        store = StoreSettings.load()
        store.set_mp_webhook_secret("")
        store.save()
        self.assertEqual(self.webhook("1").status_code, 503)
        self.assertEqual(WebhookEvent.objects.count(), 0)

    def test_approval_once_even_with_repeated_events(self):
        coupon = Coupon.objects.create(code="UM", discount_type="fixed", value=5)
        order = self.new_order(coupon_code="UM")
        self.pay(order)
        provider_id = self.approve(order, "req-1")
        calls = len(self.mp.calls)
        self.assertEqual(self.webhook(provider_id, "req-1").status_code, 200)
        self.assertEqual(len(self.mp.calls), calls)  # evento repetido não é reprocessado
        self.assertEqual(self.webhook(provider_id, "req-2").status_code, 200)
        order.refresh_from_db()
        coupon.refresh_from_db()
        self.assertEqual((order.status, coupon.used_count), ("paid", 1))
        self.assertEqual(Subscription.objects.count(), 1)
        subscription = Subscription.objects.get()
        self.assertEqual(subscription.status, "pending_activation")
        self.assertIsNotNone(subscription.expires_at)
        self.assertEqual(self.customer.notifications.filter(title="Pagamento confirmado").count(), 1)
        overview = self.client.get("/api/account/overview/").data
        self.assertEqual(overview["total_spent"], "45.00")
        self.assertEqual(self.client.get("/api/account/subscriptions/").data[0]["order_number"], order.number)
        self.assertEqual(self.client.get("/api/account/payments/").data["results"][0]["bot_name"], "Bot A")
        self.assertEqual(self.pay(order).status_code, 409)
        self.login(self.admin)
        row = self.client.get(f"/api/admin/customers/{self.customer.pk}/").data
        self.assertEqual((row["total_spent"], row["orders_count"]), ("45.00", 1))
        dashboard = self.client.get("/api/admin/dashboard/").data
        self.assertEqual(dashboard["revenue_period"], "45.00")
        self.assertEqual(dashboard["top_bots"][0]["revenue"], "45.00")
        self.assertEqual(dashboard["revenue_series"][-1]["orders"], 1)

    def test_amount_mismatch_does_not_approve(self):
        order = self.new_order()
        provider_id = self.mp.add(order, amount=Decimal("1.00"))
        self.assertEqual(self.webhook(provider_id).status_code, 200)
        order.refresh_from_db()
        self.assertEqual(order.status, "pending")
        self.assertEqual(WebhookEvent.objects.get().status, "error")
        self.assertEqual(Subscription.objects.count(), 0)

    def test_transient_failure_is_retried_and_other_topics_ignored(self):
        order = self.new_order()
        provider_id = self.mp.add(order)
        with mock.patch("payments.mercadopago.requests.request", side_effect=requests.ConnectionError):
            self.assertEqual(self.webhook(provider_id).status_code, 502)
        self.assertEqual(self.webhook(provider_id).status_code, 200)
        order.refresh_from_db()
        self.assertEqual(order.status, "paid")
        self.assertEqual(self.webhook("9", "req-m", topic="merchant_order").status_code, 200)
        self.assertEqual(WebhookEvent.objects.get(request_id="req-m").status, "ignored")

    def test_rejected_keeps_order_payable(self):
        order = self.new_order()
        self.pay(order)
        provider_id = order.payments.get().provider_payment_id
        self.mp.payments[provider_id]["status"] = "rejected"
        self.webhook(provider_id)
        order.refresh_from_db()
        self.assertEqual(order.status, "awaiting_payment")
        second = self.pay(order)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(Payment.objects.count(), 2)
        self.assertNotEqual(second.data["id"], order.payments.get(provider_payment_id=provider_id).pk)

    def test_duplicate_payment_is_flagged(self):
        order = self.new_order()
        self.pay(order)
        self.approve(order)
        duplicate = self.mp.add(order, method="visa")
        self.webhook(duplicate, "req-dup")
        payment = Payment.objects.get(provider_payment_id=duplicate)
        self.assertEqual((payment.status, payment.is_duplicate), ("approved", True))
        self.assertEqual(Subscription.objects.count(), 1)
        self.assertTrue(self.admin.notifications.filter(title="Pagamento duplicado").exists())
        # Reembolsar o duplicado não afeta o pedido.
        self.login(self.admin)
        self.assertEqual(self.client.post(f"/api/admin/payments/{payment.pk}/refund/", {}).status_code, 201)
        order.refresh_from_db()
        self.assertEqual(order.status, "paid")

    def test_admin_refund_partial_then_total(self):
        order = self.new_order()
        self.pay(order)
        provider_id = self.approve(order)
        payment = order.payments.get()
        url = f"/api/admin/payments/{payment.pk}/refund/"
        self.assertEqual(self.client.post(url, {}).status_code, 403)
        self.login(self.admin)
        self.assertEqual(self.client.post(url, {"amount": "999"}).status_code, 409)
        response = self.client.post(url, {"amount": "20.00"}, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        order.refresh_from_db()
        self.assertEqual(order.status, "partially_refunded")
        self.assertEqual(self.client.get("/api/admin/dashboard/").data["revenue_total"], "30.00")
        self.assertEqual(self.client.post(url, {"amount": ""}, format="json").status_code, 201)
        order.refresh_from_db()
        self.assertEqual(order.status, "refunded")
        self.assertEqual(Subscription.objects.get().status, "suspended")
        self.assertEqual(Refund.objects.count(), 2)
        refunds = [c for c in self.mp.calls if c[1] == f"/v1/payments/{provider_id}/refunds"]
        self.assertEqual([c[2] for c in refunds], [{"amount": 20.0}, {"amount": 30.0}])
        self.assertEqual(self.client.post(url, {}).status_code, 409)

    def test_chargeback_suspends_and_stale_status_does_not_regress(self):
        order = self.new_order()
        self.pay(order)
        provider_id = self.approve(order)
        self.mp.payments[provider_id]["status"] = "pending"
        self.webhook(provider_id, "req-old")
        self.assertEqual(order.payments.get().status, "approved")
        self.mp.payments[provider_id]["status"] = "charged_back"
        self.webhook(provider_id, "req-cb")
        order.refresh_from_db()
        self.assertEqual(order.status, "refunded")
        self.assertEqual(Subscription.objects.get().status, "suspended")

    def test_sync_command(self):
        order = self.new_order()
        self.pay(order)
        self.mp.payments[order.payments.get().provider_payment_id]["status"] = "approved"
        call_command("sync_pending_payments", stdout=io.StringIO())
        order.refresh_from_db()
        self.assertEqual(order.status, "paid")
