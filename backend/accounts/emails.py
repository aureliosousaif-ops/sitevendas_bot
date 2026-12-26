"""E-mails de aviso para o dono e o desenvolvedor. Falha de SMTP só é registrada: nunca quebra a venda."""
import logging

from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger("nickzinha.notifications")


def send_admin_email(recipients: list[str], title: str, message: str, link: str = "") -> None:
    url = f"{settings.PUBLIC_SITE_URL}{link}" if link.startswith("/") else ""
    body = f"{message}\n\n{('Abrir no painel: ' + url) if url else ''}".strip()
    try:
        send_mail(f"[Nickzinha Bot] {title}", body, None, recipients)
    except Exception:
        logger.exception("admin email failed title=%s", title)
