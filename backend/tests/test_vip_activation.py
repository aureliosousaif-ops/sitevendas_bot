from decimal import Decimal

from accounts.models import Notification
from catalog.models import Bot, Plan
from sales import services as sales

from .base import BaseTestCase


class VipActivationWhatsappTests(BaseTestCase):
    """Bots que pedem WhatsApp (o VIP) exigem o número no pedido; os outros ignoram."""

    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.vip = Bot.objects.create(name="VIP", slug="vip", category=cls.category, asks_activation_whatsapp=True)
        cls.vip_plan = Plan.objects.create(bot=cls.vip, name="Mensal", billing_period="monthly", price=Decimal("4.00"))

    def post(self, plan, **body):
        return self.client.post("/api/orders/", {"plan_id": plan.pk, **body}, format="json")

    def test_vip_requires_number(self):
        self.login()
        response = self.post(self.vip_plan)
        self.assertEqual(response.status_code, 400)
        self.assertIn("activation_whatsapp", response.data)

    def test_invalid_number_rejected(self):
        self.login()
        response = self.post(self.vip_plan, activation_whatsapp="1234")
        self.assertEqual(response.status_code, 400)
        self.assertIn("activation_whatsapp", response.data)

    def test_brazilian_number_normalized_and_returned(self):
        self.login()
        response = self.post(self.vip_plan, activation_whatsapp="(63) 99999-1234")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["activation_whatsapp"], "5563999991234")

    def test_reused_pending_order_updates_number(self):
        self.login()
        first = self.post(self.vip_plan, activation_whatsapp="63999991234").data["id"]
        again = self.post(self.vip_plan, activation_whatsapp="63988887777")
        self.assertEqual(again.data["id"], first)
        self.assertEqual(again.data["activation_whatsapp"], "5563988887777")

    def test_other_bots_ignore_number(self):
        self.login()
        order = self.new_order(activation_whatsapp="63999991234")
        self.assertEqual(order.activation_whatsapp, "")

    def test_paid_vip_notifies_panel_admins_with_number(self):
        self.login()
        response = self.post(self.vip_plan, activation_whatsapp="63999991234")
        from sales.models import Order

        sales.fulfill_order(Order.objects.get(uuid=response.data["id"]))
        note = Notification.objects.filter(user=self.admin, title="Ativar VIP").first()
        self.assertIsNotNone(note)
        self.assertIn("+5563999991234", note.message)
        self.assertFalse(Notification.objects.filter(user=self.customer, title="Ativar VIP").exists())
