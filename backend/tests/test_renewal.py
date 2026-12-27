from datetime import timedelta
from decimal import Decimal
from io import StringIO

from django.core.management import call_command
from django.utils import timezone

from accounts.models import Notification
from catalog.models import Plan
from sales import services as sales
from sales.models import Order, Subscription

from .base import BaseTestCase


class RenewalTests(BaseTestCase):
    def active_sub(self, expires_in=timedelta(days=2), plan=None, **order_body) -> Subscription:
        self.login()
        if plan is not None:
            order_body["plan_id"] = plan.pk
        order = self.new_order(**order_body)
        sales.fulfill_order(order)
        sub = Subscription.objects.get(order=order)
        sub.status = Subscription.Status.ACTIVE
        sub.expires_at = timezone.now() + expires_in
        sub.save()
        return sub

    def renew(self, sub, user=None):
        if user:
            self.login(user)
        return self.client.post(f"/api/account/subscriptions/{sub.pk}/renew/", format="json")

    def pay_renewal(self, order):
        self.configure_mp()
        self.assertEqual(self.pay(order).status_code, 200)
        payment_id = self.mp.add(order, status="approved")
        self.assertEqual(self.webhook(payment_id).status_code, 200)

    def test_renew_creates_one_open_order_with_current_price(self):
        sub = self.active_sub()
        Plan.objects.filter(pk=self.plan.pk).update(price=Decimal("60.00"))
        first = self.renew(sub)
        self.assertEqual(first.status_code, 201, first.data)
        self.assertTrue(first.data["is_renewal"])
        self.assertEqual(first.data["subscription_id"], sub.pk)
        self.assertEqual(first.data["total"], "60.00")
        again = self.renew(sub)
        self.assertEqual(again.status_code, 200)
        self.assertEqual(again.data["id"], first.data["id"])
        self.assertEqual(Order.objects.filter(renews=sub).count(), 1)

    def test_paid_renewal_extends_same_subscription_from_expiry(self):
        sub = self.active_sub(expires_in=timedelta(days=2))
        old_expiry = sub.expires_at
        order = Order.objects.get(uuid=self.renew(sub).data["id"])
        self.pay_renewal(order)
        sub.refresh_from_db()
        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.PAID)
        self.assertEqual(sub.expires_at, sales.add_months(old_expiry, 1))  # não perde os 2 dias restantes
        self.assertIsNone(sub.expiry_reminded_at)
        self.assertEqual(Subscription.objects.filter(user=self.customer).count(), 1)  # nenhuma contratação nova
        self.assertTrue(Notification.objects.filter(user=self.customer, title="Plano renovado").exists())
        self.assertTrue(Notification.objects.filter(user=self.admin, title="Renovação paga").exists())

    def test_expired_subscription_is_reactivated_from_today(self):
        sub = self.active_sub(expires_in=-timedelta(days=5))
        Subscription.objects.filter(pk=sub.pk).update(status=Subscription.Status.EXPIRED)
        order = Order.objects.get(uuid=self.renew(sub).data["id"])
        before = timezone.now()
        self.pay_renewal(order)
        sub.refresh_from_db()
        self.assertEqual(sub.status, Subscription.Status.ACTIVE)
        self.assertGreaterEqual(sub.expires_at, sales.add_months(before, 1) - timedelta(seconds=5))

    def test_daily_plan_renews_same_days(self):
        daily = Plan.objects.create(bot=self.bot, name="Diário", billing_period="daily", price=Decimal("2.00"), min_days=3)
        sub = self.active_sub(plan=daily, days=7)
        old_expiry = sub.expires_at
        data = self.renew(sub).data
        self.assertEqual((data["days"], data["total"]), (7, "14.00"))
        self.pay_renewal(Order.objects.get(uuid=data["id"]))
        sub.refresh_from_db()
        self.assertEqual(sub.expires_at, old_expiry + timedelta(days=7))

    def test_cannot_renew_others_or_blocked_subscriptions(self):
        sub = self.active_sub()
        self.assertEqual(self.renew(sub, user=self.other).status_code, 404)
        self.login()
        Subscription.objects.filter(pk=sub.pk).update(status=Subscription.Status.SUSPENDED)
        self.assertEqual(self.renew(sub).status_code, 409)
        Subscription.objects.filter(pk=sub.pk).update(status=Subscription.Status.ACTIVE)
        Plan.objects.filter(pk=self.plan.pk).update(is_active=False)
        self.assertEqual(self.renew(sub).status_code, 409)
        self.assertFalse(self.client.get(f"/api/account/subscriptions/{sub.pk}/").data["can_renew"])
        self.assertFalse(Order.objects.filter(renews=sub).exists())

    def test_one_time_plan_is_not_renewable(self):
        once = Plan.objects.create(bot=self.bot, name="Único", billing_period="one_time", price=Decimal("30.00"))
        sub = self.active_sub(plan=once)
        self.assertEqual(self.renew(sub).status_code, 409)

    def test_refunded_renewal_suspends_extended_subscription(self):
        sub = self.active_sub()
        order = Order.objects.get(uuid=self.renew(sub).data["id"])
        sales.fulfill_order(order)
        sales.revoke_order(order)
        sub.refresh_from_db()
        self.assertEqual(sub.status, Subscription.Status.SUSPENDED)

    def test_reminder_links_to_one_click_renewal(self):
        sub = self.active_sub(expires_in=timedelta(days=2))
        call_command("expire_orders", stdout=StringIO())
        note = Notification.objects.get(user=self.customer, title="Seu plano vence em breve")
        self.assertEqual(note.link, f"/painel/renovar/{sub.pk}")
