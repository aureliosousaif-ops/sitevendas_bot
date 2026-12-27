"""Backend de e-mail do Django que envia pela API HTTP do Brevo.

A hospedagem (Cube) bloqueia SMTP (portas 25, 465 e 587); a API do Brevo usa HTTPS.
Docs: https://developers.brevo.com/reference/send-transac-email
"""
import logging
from email.utils import parseaddr

import requests
from django.conf import settings
from django.core.mail.backends.base import BaseEmailBackend

logger = logging.getLogger("nickzinha.email")

API_URL = "https://api.brevo.com/v3/smtp/email"


class BrevoError(Exception):
    pass


def _contact(address: str) -> dict:
    name, email = parseaddr(address)
    return {"email": email, "name": name} if name else {"email": email}


class BrevoEmailBackend(BaseEmailBackend):
    def send_messages(self, email_messages):
        sent = 0
        for message in email_messages or []:
            try:
                self._send(message)
                sent += 1
            except Exception:
                if not self.fail_silently:
                    raise
                logger.exception("brevo send failed subject=%s", message.subject)
        return sent

    def _send(self, message):
        if not message.recipients():
            return
        payload = {
            "sender": _contact(message.from_email or settings.DEFAULT_FROM_EMAIL),
            "to": [_contact(a) for a in message.to] or [_contact(a) for a in message.recipients()],
            "subject": message.subject,
            "textContent": message.body or " ",
        }
        if message.to:
            if message.cc:
                payload["cc"] = [_contact(a) for a in message.cc]
            if message.bcc:
                payload["bcc"] = [_contact(a) for a in message.bcc]
        if message.reply_to:
            payload["replyTo"] = _contact(message.reply_to[0])
        for content, mimetype in getattr(message, "alternatives", None) or []:
            if mimetype == "text/html":
                payload["htmlContent"] = content
                break
        response = requests.post(
            API_URL,
            json=payload,
            headers={"api-key": settings.BREVO_API_KEY, "accept": "application/json"},
            timeout=getattr(settings, "EMAIL_TIMEOUT", 10),
        )
        if response.status_code >= 300:
            # Corpo da resposta traz o motivo (ex.: remetente não confirmado); nunca contém a chave.
            raise BrevoError(f"Brevo {response.status_code}: {response.text[:300]}")
