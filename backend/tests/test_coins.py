from decimal import Decimal

from accounts.models import Notification
from catalog.models import Plan
from sales import services as sales
from sales.models import Order, Subscription

from .base import BaseTestCase


class CoinsTests(BaseTestCase):
    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.coins = Plan.objects.create(bot=cls.bot, name="Moedas", billing_period="coins", price=Decimal("1.00"), min_days=1)

    def order(self, **body):
        self.login()
        return self.client.post("/api/orders/", {"plan_id": self.coins.pk, "activation_whatsapp": "63999990000", **body}, format="json")

    def test_price_is_packs_times_pack_price(self):
        response = self.order(packs=5)
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual((response.data["total"], response.data["coins"]), ("5.00", 50_000))
        self.assertEqual(response.data["activation_whatsapp"], "5563999990000")

    def test_requires_whatsapp_and_valid_packs(self):
        self.login()
        no_phone = self.client.post("/api/orders/", {"plan_id": self.coins.pk, "packs": 1}, format="json")
        self.assertIn("activation_whatsapp", no_phone.data)
        self.assertIn("packs", self.order().data)
        self.assertIn("packs", self.order(packs=1001).data)
        Plan.objects.filter(pk=self.coins.pk).update(min_days=3)
        self.assertIn("packs", self.order(packs=2).data)
        self.assertFalse(Order.objects.exists())

    def test_client_cannot_set_price_or_coins(self):
        response = self.order(packs=2, total="0.01", coins=999_999_999, amount="0.01")
        self.assertEqual((response.data["total"], response.data["coins"]), ("2.00", 20_000))

    def test_paid_coins_order_notifies_owner_without_subscription(self):
        order = Order.objects.get(uuid=self.order(packs=3).data["id"])
        sales.fulfill_order(order)
        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.PAID)
        self.assertFalse(Subscription.objects.exists())
        note = Notification.objects.get(user=self.admin, title="Entregar moedas")
        self.assertIn("30.000 moedas", note.message)
        self.assertIn("+5563999990000", note.message)

    def test_coupon_preview_uses_packs(self):
        self.login()
        response = self.client.post("/api/orders/validate-coupon/", {"plan_id": self.coins.pk, "packs": 4}, format="json")
        self.assertEqual(response.data["total"], "4.00")

    def test_coins_plan_is_not_starting_price(self):
        data = self.client.get(f"/api/catalog/bots/{self.bot.slug}/").data
        self.assertEqual(Decimal(str(data["starting_price"])), Decimal("50.00"))
