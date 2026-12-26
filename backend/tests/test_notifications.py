from datetime import timedelta
from io import StringIO

from django.core import mail
from django.core.management import call_command
from django.test import override_settings
from django.utils import timezone

from accounts.models import Notification
from sales import services as sales
from sales.models import Order, Subscription
from support.models import Ticket

from .base import BaseTestCase


def titles(user):
    return list(Notification.objects.filter(user=user).values_list("title", flat=True))


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class NotificationTests(BaseTestCase):
    def test_new_order_notifies_customer_and_admins(self):
        self.login()
        self.new_order()
        self.assertIn("Pedido criado", titles(self.customer))
        self.assertIn("Novo pedido", titles(self.admin))

    def test_paid_order_notifies_admins_and_sends_email(self):
        self.login()
        order = self.new_order()
        with self.captureOnCommitCallbacks(execute=True):
            sales.fulfill_order(order)
        self.assertIn("Pagamento aprovado", titles(self.admin))
        self.assertIn("Pagamento confirmado", titles(self.customer))
        self.assertTrue(any("Pagamento aprovado" in m.subject for m in mail.outbox))
        self.assertEqual(mail.outbox[-1].to, [self.admin.email])

    def test_tickets_notify_both_sides(self):
        self.login()
        response = self.client.post("/api/account/tickets/", {"subject": "Ajuda", "message": "Oi"}, format="json")
        ticket_id = response.data["id"]
        self.assertIn("Novo chamado de suporte", titles(self.admin))
        self.client.post(f"/api/account/tickets/{ticket_id}/reply/", {"message": "Mais detalhes"}, format="json")
        self.assertIn("Nova mensagem no chamado", titles(self.admin))
        self.login(self.admin)
        self.client.patch(f"/api/admin/tickets/{ticket_id}/", {"status": Ticket.Status.CLOSED}, format="json")
        self.assertIn("Chamado atualizado", titles(self.customer))

    def test_registration_notifies_admins(self):
        self.client.post("/api/auth/register/", {"name": "Novo", "email": "novo@example.com", "password": "Senha-forte-123"}, format="json")
        self.assertIn("Novo cliente", titles(self.admin))

    def test_expiry_reminder_once_and_expired_notice(self):
        self.login()
        order = self.new_order()
        sales.fulfill_order(order)
        sub = Subscription.objects.get(order=order)
        sub.status = Subscription.Status.ACTIVE
        sub.expires_at = timezone.now() + timedelta(days=2)
        sub.save()
        call_command("expire_orders", stdout=StringIO())
        call_command("expire_orders", stdout=StringIO())
        self.assertEqual(titles(self.customer).count("Seu plano vence em breve"), 1)
        Subscription.objects.filter(pk=sub.pk).update(expires_at=timezone.now() - timedelta(minutes=1))
        call_command("expire_orders", stdout=StringIO())
        self.assertIn("Plano vencido", titles(self.customer))

    def test_summary_only_shows_own_notifications(self):
        Notification.objects.create(user=self.other, title="Do outro", message="x")
        Notification.objects.create(user=self.customer, title="Minha", message="y")
        self.login()
        data = self.client.get("/api/account/notifications/summary/").data
        self.assertEqual(data["unread"], 1)
        self.assertEqual([n["title"] for n in data["latest"]], ["Minha"])
