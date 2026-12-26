"""Criptografia (Fernet) para segredos guardados no banco."""
import base64
import hashlib
import logging

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings

logger = logging.getLogger("nickzinha.security")
_warned = False


def _fernet() -> Fernet:
    global _warned
    key = settings.FIELD_ENCRYPTION_KEY
    if not key:  # só é possível com DEBUG=True (settings exige a chave em produção)
        if not _warned:
            logger.warning("FIELD_ENCRYPTION_KEY ausente: usando chave derivada de SECRET_KEY (apenas dev).")
            _warned = True
        key = base64.urlsafe_b64encode(hashlib.sha256(settings.SECRET_KEY.encode()).digest())
    return Fernet(key)


def encrypt(value: str) -> str:
    return _fernet().encrypt(value.encode()).decode() if value else ""


def decrypt(token: str) -> str:
    if not token:
        return ""
    try:
        return _fernet().decrypt(token.encode()).decode()
    except InvalidToken:
        logger.error("Não foi possível descriptografar um segredo; a FIELD_ENCRYPTION_KEY mudou?")
        return ""
