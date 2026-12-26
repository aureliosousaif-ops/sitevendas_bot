import io
import json
import shutil
import tempfile
from decimal import Decimal

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import override_settings
from PIL import Image

from catalog.models import Bot, Plan
from core.models import AuditLog, StoreSettings
from sales.models import Order

from .base import SECRET, TOKEN, BaseTestCase


class CatalogTests(BaseTestCase):
    def setUp(self):
        super().setUp()
        self.cheap = Bot.objects.create(name="Vendas", slug="bot-b", order=1)
        Plan.objects.create(bot=self.cheap, name="Único", billing_period="one_time", price=Decimal("10.00"))
        Plan.objects.create(bot=self.bot, name="Oculto", price=Decimal("1.00"), is_active=False)
        Bot.objects.create(name="Inativo", slug="inativo", is_active=False, is_featured=True)

    def slugs(self, query=""):
        response = self.client.get(f"/api/catalog/bots/{query}")
        self.assertEqual(response.status_code, 200)
        return [b["slug"] for b in response.data["results"]]

    def test_filters_ordering_and_hidden(self):
        self.assertEqual(self.slugs(), ["bot-a", "bot-b"])
        self.assertEqual(self.slugs("?ordering=price"), ["bot-b", "bot-a"])
        self.assertEqual(self.slugs("?ordering=-price"), ["bot-a", "bot-b"])
        self.assertEqual(self.slugs("?category=atendimento"), ["bot-a"])
        self.assertEqual(self.slugs("?featured=true"), ["bot-a"])
        self.assertEqual(self.slugs("?max_price=20"), ["bot-b"])
        self.assertEqual(self.slugs("?min_price=20"), ["bot-a"])
        self.assertEqual(self.slugs("?search=vendas"), ["bot-b"])
        self.assertEqual(self.client.get("/api/catalog/bots/inativo/").status_code, 404)

    def test_shapes(self):
        item = self.client.get("/api/catalog/bots/").data["results"][0]
        self.assertEqual(item["starting_price"], "50.00")
        self.assertEqual(item["plans_count"], 1)
        self.assertEqual(item["category"]["bot_count"], 1)
        self.assertIsNone(item["image"])
        detail = self.client.get("/api/catalog/bots/bot-a/").data
        self.assertEqual([p["name"] for p in detail["plans"]], ["Mensal"])
        self.assertEqual(detail["plans"][0]["billing_period_label"], "Mensal")
        overview = self.client.get("/api/site/plans-overview/").data
        self.assertEqual([o["bot"]["slug"] for o in overview], ["bot-a"])
        self.assertFalse(self.client.get("/api/site/settings/").data["payments_enabled"])
        self.assertEqual(self.client.get("/api/catalog/categories/").data[0]["bot_count"], 1)

    def test_public_plan_detail(self):
        response = self.client.get(f"/api/catalog/plans/{self.plan.pk}/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["price"], "50.00")
        self.assertEqual(response.data["billing_period_label"], "Mensal")
        self.assertEqual(
            response.data["bot"],
            {"id": self.bot.pk, "name": "Bot A", "slug": "bot-a", "image": None, "tagline": "", "asks_activation_whatsapp": False},
        )
        hidden = self.bot.plans.get(is_active=False)
        self.assertEqual(self.client.get(f"/api/catalog/plans/{hidden.pk}/").status_code, 404)
        Bot.objects.filter(pk=self.bot.pk).update(is_active=False)
        self.assertEqual(self.client.get(f"/api/catalog/plans/{self.plan.pk}/").status_code, 404)

    def test_pagination(self):
        data = self.client.get("/api/catalog/bots/?page_size=1").data
        self.assertEqual(data["count"], 2)
        self.assertEqual(data["next"], "/api/catalog/bots/?page=2&page_size=1")


class AdminTests(BaseTestCase):
    def setUp(self):
        super().setUp()
        self.login(self.admin)

    def test_settings_never_expose_secrets(self):
        response = self.client.patch(
            "/api/admin/settings/", {"mp_access_token": TOKEN, "mp_webhook_secret": SECRET}, format="json"
        )
        self.assertEqual(response.status_code, 200, response.data)
        store = StoreSettings.load()
        self.assertNotIn(TOKEN, store.mp_access_token_encrypted)
        self.assertEqual(store.mp_access_token, TOKEN)
        for url in ("/api/admin/settings/", "/api/site/settings/", "/api/admin/audit-logs/"):
            body = json.dumps(self.client.get(url).data, default=str)
            self.assertNotIn(TOKEN, body)
            self.assertNotIn(SECRET, body)
            self.assertNotIn(store.mp_access_token_encrypted, body)
        data = self.client.get("/api/admin/settings/").data
        self.assertTrue(data["mp_access_token_set"] and data["mp_webhook_secret_set"])
        # String vazia não apaga; clear_* apaga.
        self.client.patch("/api/admin/settings/", {"mp_access_token": ""}, format="json")
        self.assertEqual(StoreSettings.load().mp_access_token, TOKEN)
        data = self.client.patch("/api/admin/settings/", {"clear_mp_access_token": True}, format="json").data
        self.assertFalse(data["mp_access_token_set"])
        self.assertFalse(self.client.post("/api/admin/settings/test-mercadopago/").data["ok"])
        self.configure_mp()
        self.assertTrue(self.client.post("/api/admin/settings/test-mercadopago/").data["ok"])

    def test_crud_multipart_upload_and_audit(self):
        media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, media, ignore_errors=True)
        buffer = io.BytesIO()
        Image.new("RGB", (4, 4), "red").save(buffer, "PNG")
        with override_settings(MEDIA_ROOT=media):
            response = self.client.post(
                "/api/admin/bots/",
                {
                    "name": "Novo Bot", "category": self.category.pk, "features": json.dumps(["a", "b"]),
                    "image": SimpleUploadedFile("../../evil.png", buffer.getvalue(), "image/png"),
                },
                format="multipart",
            )
            self.assertEqual(response.status_code, 201, response.data)
            self.assertEqual(response.data["slug"], "novo-bot")
            self.assertEqual(response.data["features"], ["a", "b"])
            self.assertTrue(response.data["is_active"])  # booleano omitido mantém o padrão
            self.assertRegex(response.data["image"], r"^/media/bots/[0-9a-f]{32}\.png$")
            bad = self.client.post(
                "/api/admin/bots/",
                {"name": "Ruim", "image": SimpleUploadedFile("a.png", b"<svg/>", "image/png")},
                format="multipart",
            )
            self.assertEqual(bad.status_code, 400)
            huge = SimpleUploadedFile("b.png", buffer.getvalue() + b"0" * (5 * 1024 * 1024), "image/png")
            too_big = self.client.post("/api/admin/bots/", {"name": "Grande", "image": huge}, format="multipart")
            self.assertEqual(too_big.status_code, 400)
        log = AuditLog.objects.get(action="create", target_type="Bot")
        self.assertEqual(log.actor, self.admin)
        self.assertEqual(self.client.delete(f"/api/admin/bots/{response.data['id']}/").status_code, 204)
        self.assertTrue(AuditLog.objects.filter(action="delete", target_type="Bot").exists())

    def test_delete_with_orders_is_conflict_and_coupon_validation(self):
        self.new_order()
        self.assertEqual(self.client.delete(f"/api/admin/plans/{self.plan.pk}/").status_code, 409)
        self.assertEqual(self.client.delete(f"/api/admin/bots/{self.bot.pk}/").status_code, 409)
        response = self.client.post(
            "/api/admin/coupons/", {"code": "x", "discount_type": "percent", "value": "101"}, format="json"
        )
        self.assertIn("value", response.data)

    def test_csv_escapes_injection(self):
        self.customer.name = "=HYPERLINK(\"http://x\")"
        self.customer.save()
        self.bot.name = "@SUM(1)"
        self.bot.save()
        self.login()
        order = self.new_order()
        Order.objects.filter(pk=order.pk).update(status="paid", paid_at=order.created_at)
        self.login(self.admin)
        response = self.client.get("/api/admin/reports/sales.csv?start=2000-01-01&end=2999-01-01")
        self.assertEqual(response.status_code, 200)
        text = b"".join(response.streaming_content).decode("utf-8-sig")
        self.assertIn("'=HYPERLINK", text)
        self.assertIn("'@SUM(1)", text)
        self.assertEqual(self.client.get("/api/admin/reports/payments.csv").status_code, 200)
        self.assertEqual(self.client.get("/api/admin/reports/sales.csv?start=2026-13-01").status_code, 400)

    def test_dashboard_has_no_fake_data(self):
        data = self.client.get("/api/admin/dashboard/?days=7").data
        self.assertEqual(data["revenue_total"], "0.00")
        self.assertEqual(data["revenue_period"], "0.00")
        self.assertEqual((data["sales_count"], data["orders_pending"], data["subscriptions_active"]), (0, 0, 0))
        self.assertEqual(data["customers_count"], 2)
        self.assertEqual(len(data["revenue_series"]), 7)
        self.assertTrue(all(d["revenue"] == "0.00" and d["orders"] == 0 for d in data["revenue_series"]))
        self.assertEqual((data["top_bots"], data["recent_orders"]), ([], []))

    def test_list_endpoints_respond(self):
        for name in ("categories", "bots", "plans", "bot-faqs", "bot-images", "customers", "orders",
                     "payments", "refunds", "webhook-events", "subscriptions", "coupons",
                     "testimonials", "faqs", "tickets", "audit-logs"):
            self.assertEqual(self.client.get(f"/api/admin/{name}/").status_code, 200, name)
        self.assertEqual(self.client.get(f"/api/admin/customers/{self.customer.pk}/").data["orders"], [])

    def test_seed_is_idempotent_without_fake_sales(self):
        call_command("seed_demo_catalog", stdout=io.StringIO())
        call_command("seed_demo_catalog", stdout=io.StringIO())
        self.assertEqual(Bot.objects.count(), 5)
        self.assertEqual(Order.objects.count(), 0)
