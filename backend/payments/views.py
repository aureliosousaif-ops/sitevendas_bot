import logging

from django.db import IntegrityError
from django.utils import timezone
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from core.models import StoreSettings

from . import services, signature
from .mercadopago import MercadoPagoError, NotConfigured
from .models import WebhookEvent

logger = logging.getLogger("nickzinha.payments")
Status = WebhookEvent.Status


class MercadoPagoWebhookView(APIView):
    # APIView já é csrf_exempt; a autenticidade vem da assinatura HMAC.
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "webhook"

    def post(self, request):
        store = StoreSettings.load()
        secret = store.mp_webhook_secret
        if not secret or not store.mp_access_token:
            logger.error("webhook_refused reason=not_configured")
            raise NotConfigured()
        body = request.data if isinstance(request.data, dict) else {}
        body_data = body.get("data") if isinstance(body.get("data"), dict) else {}
        data_id = str(request.query_params.get("data.id") or body_data.get("id") or "")[:64]
        request_id = request.headers.get("x-request-id", "")
        if len(request_id) > 120 or not signature.is_valid(
            secret, request.headers.get("x-signature", ""), data_id, request_id
        ):
            logger.warning("webhook_refused reason=invalid_signature")
            return Response({"detail": "Assinatura inválida."}, status=401)

        topic = str(request.query_params.get("type") or body.get("type") or body.get("topic") or "")[:60]
        event, created = WebhookEvent.objects.get_or_create(
            request_id=request_id,
            defaults={"topic": topic, "data_id": data_id, "action": str(body.get("action") or "")[:60]},
        )
        if not created and event.status not in (Status.RETRY, Status.RECEIVED):
            return Response({"detail": "ok"})

        if event.topic != "payment" or not event.data_id:
            return self._finish(event, Status.IGNORED)
        if event.data_id != data_id:
            return self._finish(event, Status.ERROR, "data.id diverge do evento original.")
        try:
            services.sync_payment_from_provider(data_id)
        except services.SyncError as exc:
            return self._finish(event, Status.ERROR, str(exc))
        except MercadoPagoError as exc:
            if exc.provider_status == 404:
                return self._finish(event, Status.IGNORED, "Pagamento não encontrado no provedor.")
            return self._finish(event, Status.RETRY, "Falha ao consultar o provedor.", code=502)
        except IntegrityError:
            return self._finish(event, Status.RETRY, "Conflito de concorrência.", code=502)
        return self._finish(event, Status.PROCESSED)

    def _finish(self, event, status, error="", code=200):
        event.status, event.error, event.processed_at = status, error[:300], timezone.now()
        event.save(update_fields=["status", "error", "processed_at"])
        logger.info("webhook event=%s topic=%s data_id=%s status=%s", event.pk, event.topic, event.data_id, status)
        return Response({"detail": "ok" if code == 200 else error}, status=code)
