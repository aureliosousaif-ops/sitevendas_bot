from datetime import timedelta

from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from core.models import StoreSettings
from payments.models import Payment
from payments.services import sync_order
from sales.models import Order


class Command(BaseCommand):
    help = "Sincroniza com o Mercado Pago os pagamentos pendentes."

    def add_arguments(self, parser):
        parser.add_argument("--days", type=int, default=7)

    def handle(self, *args, days, **options):
        if not StoreSettings.load().mp_access_token:
            raise CommandError("Mercado Pago não configurado.")
        orders = Order.objects.filter(
            payments__status__in=Payment.OPEN, created_at__gte=timezone.now() - timedelta(days=days)
        ).distinct()
        count = 0
        for order in orders.iterator():
            sync_order(order)
            count += 1
        self.stdout.write(f"Pedidos sincronizados: {count}.")
