from datetime import timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from accounts.models import notify
from sales.models import Order, Subscription
from sales.services import release_coupon


REMIND_DAYS = 3


class Command(BaseCommand):
    help = "Expira pedidos não pagos há mais de 24 h e assinaturas vencidas."

    def handle(self, *args, **options):
        now = timezone.now()
        orders = 0
        stale = Order.objects.filter(status__in=Order.PAYABLE, created_at__lt=now - timedelta(hours=Order.EXPIRY_HOURS))
        for pk in stale.values_list("pk", flat=True):
            with transaction.atomic():
                order = Order.objects.select_for_update().get(pk=pk)
                if order.status not in Order.PAYABLE:
                    continue
                order.status = Order.Status.EXPIRED
                order.save(update_fields=["status", "updated_at"])
                release_coupon(order)
                notify(order.user, "Pedido expirado", f"O pedido {order.number} expirou sem pagamento. Faça um novo quando quiser.", "order", f"/bots/{order.bot_slug}")
                orders += 1

        # Aviso de vencimento: uma vez por assinatura, quando faltam 3 dias ou menos.
        soon = Subscription.objects.select_related("bot", "user").filter(
            status=Subscription.Status.ACTIVE, expiry_reminded_at__isnull=True,
            expires_at__gte=now, expires_at__lte=now + timedelta(days=REMIND_DAYS),
        )
        reminded = 0
        for sub in soon:
            days_left = max(1, (sub.expires_at - now).days)
            notify(sub.user, "Seu plano vence em breve", f"{sub.bot.name} vence em {days_left} dia(s). Toque para renovar com Pix em um clique.", "subscription", f"/painel/renovar/{sub.pk}")
            sub.expiry_reminded_at = now
            sub.save(update_fields=["expiry_reminded_at"])
            reminded += 1

        expired = Subscription.objects.select_related("bot", "user").filter(status=Subscription.Status.ACTIVE, expires_at__lt=now)
        subscriptions = 0
        for sub in expired:
            sub.status = Subscription.Status.EXPIRED
            sub.save(update_fields=["status"])
            notify(sub.user, "Plano vencido", f"{sub.bot.name} venceu. Toque para renovar com Pix e voltar a usar.", "subscription", f"/painel/renovar/{sub.pk}")
            subscriptions += 1
        self.stdout.write(f"Pedidos expirados: {orders}. Avisos de vencimento: {reminded}. Assinaturas expiradas: {subscriptions}.")
