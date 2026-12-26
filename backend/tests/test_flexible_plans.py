from datetime import timedelta
from decimal import Decimal

from django.utils import timezone

from catalog.models import Plan
from sales import services as sales
from sales.models import Order, Subscription

from .base import BaseTestCase


class FlexiblePlanTests(BaseTestCase):
    """Plano por dia (R$ 1/dia, mínimo 15) e apoio de valor livre (mínimo R$ 7): valor sempre calculado no servidor."""

    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.daily = Plan.objects.create(bot=cls.bot, name="Por dia", billing_period="daily", price=Decimal("1.00"), min_days=15)
        cls.support = Plan.objects.create(bot=cls.bot, name="Apoio", billing_period="support", price=Decimal("7.00"))

    def post(self, plan, **body):
        return self.client.post("/api/orders/", {"plan_id": plan.pk, **body}, format="json")

    def test_daily_total_is_days_times_price(self):
        self.login()
        response = self.post(self.daily, days=20)
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["total"], "20.00")
        self.assertEqual(response.data["days"], 20)

    def test_daily_below_minimum_rejected(self):
        self.login()
        for body in ({}, {"days": 14}):
            response = self.post(self.daily, **body)
            self.assertEqual(response.status_code, 400)
            self.assertIn("days", response.data)

    def test_daily_ignores_amount_sent_by_client(self):
        self.login()
        response = self.post(self.daily, days=15, amount="1.00")
        self.assertEqual(response.data["total"], "15.00")

    def test_daily_subscription_lasts_the_days_bought(self):
        self.login()
        order = Order.objects.get(uuid=self.post(self.daily, days=30).data["id"])
        sales.fulfill_order(order)
        sub = Subscription.objects.get(order=order)
        self.assertAlmostEqual(sub.expires_at, timezone.now() + timedelta(days=30), delta=timedelta(minutes=1))

    def test_daily_coupon_check_uses_days(self):
        self.login()
        response = self.client.post("/api/orders/validate-coupon/", {"plan_id": self.daily.pk, "days": 15}, format="json")
        self.assertEqual(response.data["total"], "15.00")

    def test_support_requires_minimum_amount(self):
        self.login()
        for body in ({}, {"amount": "6.99"}):
            response = self.post(self.support, **body)
            self.assertEqual(response.status_code, 400)
            self.assertIn("amount", response.data)

    def test_support_uses_chosen_amount_and_creates_no_subscription(self):
        self.login()
        response = self.post(self.support, amount="12.50")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["total"], "12.50")
        order = Order.objects.get(uuid=response.data["id"])
        sales.fulfill_order(order)
        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.PAID)
        self.assertFalse(Subscription.objects.filter(order=order).exists())

    def test_support_above_maximum_rejected(self):
        self.login()
        self.assertEqual(self.post(self.support, amount="10000.01").status_code, 400)

    def test_starting_price_counts_minimum_days_and_skips_support(self):
        response = self.client.get("/api/catalog/bots/")
        bot = next(b for b in response.data["results"] if b["slug"] == self.bot.slug)
        self.assertEqual(bot["starting_price"], "15.00")  # mensal R$ 50, por dia 15 × R$ 1, apoio fora
