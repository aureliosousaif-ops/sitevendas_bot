"""Recuperação de senha por e-mail com o gerador de tokens do Django.

O token é assinado com SECRET_KEY, expira em PASSWORD_RESET_TIMEOUT e deixa de valer assim que a senha muda
(ele depende do hash da senha e do último login). Nada é guardado no banco.
"""
import logging

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

from core.models import StoreSettings

from .models import User

logger = logging.getLogger("nickzinha.accounts")


def reset_link(user: User) -> str:
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    return f"{settings.PUBLIC_SITE_URL}/redefinir-senha?uid={uid}&token={token}"


def _store_name() -> str:
    return StoreSettings.load().business_name or "Nickzinha Bot"


def send_reset_email(email: str) -> None:
    """Envia o link se houver conta ativa com o e-mail. Nunca revela ao chamador se a conta existe."""
    user = User.objects.filter(email__iexact=email.strip(), is_active=True).first()
    # Conta criada pelo Google não tem senha: o link serve para criar a primeira.
    if user is None or (not user.has_usable_password() and not user.google_sub):
        logger.info("password_reset requested for unknown or unusable account")
        return
    store = _store_name()
    minutes = settings.PASSWORD_RESET_TIMEOUT // 60
    link = reset_link(user)
    body = (
        f"Olá, {user.name or 'tudo bem'}!\n\n"
        f"Recebemos um pedido para redefinir a senha da sua conta na {store}.\n"
        f"Para criar uma nova senha, acesse o link abaixo (válido por {minutes} minutos e uma única vez):\n\n"
        f"{link}\n\n"
        "Se não foi você, ignore este e-mail: sua senha atual continua valendo.\n\n"
        f"— Nickzinha, da equipe {store}"
    )
    try:
        send_mail(f"Redefinição de senha — {store}", body, None, [user.email])
        logger.info("password_reset email sent user=%s", user.pk)
    except Exception:  # falha de SMTP não deve virar 500 nem revelar a existência da conta
        logger.exception("password_reset email failed user=%s", user.pk)


def user_from_token(uid: str, token: str) -> User | None:
    try:
        pk = force_str(urlsafe_base64_decode(uid))
        user = User.objects.get(pk=pk, is_active=True)
    except (TypeError, ValueError, OverflowError, User.DoesNotExist):
        return None
    return user if default_token_generator.check_token(user, token) else None


def send_password_changed_email(user: User) -> None:
    store = _store_name()
    body = (
        f"Olá, {user.name or 'tudo bem'}!\n\n"
        f"A senha da sua conta na {store} acabou de ser redefinida.\n"
        "Se não foi você, fale com o suporte imediatamente.\n\n"
        f"— Equipe {store}"
    )
    try:
        send_mail(f"Sua senha foi alterada — {store}", body, None, [user.email])
    except Exception:
        logger.exception("password_changed email failed user=%s", user.pk)
