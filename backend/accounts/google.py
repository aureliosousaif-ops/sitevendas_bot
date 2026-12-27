"""Login com Google: confere o ID token (JWT RS256) que o botão do Google entrega ao navegador.

Segue https://developers.google.com/identity/gsi/web/guides/verify-google-id-token sem biblioteca extra:
assinatura com as chaves públicas do Google (em cache), `aud` = nosso client ID, `iss` do Google, `exp`.
"""

import base64
import json
import re
import time

import requests
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from django.conf import settings
from django.core.cache import cache

CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs"
ISSUERS = {"accounts.google.com", "https://accounts.google.com"}
CACHE_KEY = "google-jwks"
LEEWAY = 60  # segundos de tolerância para relógio


class GoogleTokenError(Exception):
    pass


def _b64(data: str) -> bytes:
    return base64.urlsafe_b64decode(data + "=" * (-len(data) % 4))


def _fetch_keys() -> dict:
    response = requests.get(CERTS_URL, timeout=5)
    response.raise_for_status()
    keys = {k["kid"]: k for k in response.json().get("keys", []) if k.get("kty") == "RSA" and k.get("kid")}
    match = re.search(r"max-age=(\d+)", response.headers.get("Cache-Control", ""))
    cache.set(CACHE_KEY, keys, min(int(match.group(1)) if match else 3600, 86400))
    return keys


def _key(kid: str) -> rsa.RSAPublicKey:
    keys = cache.get(CACHE_KEY)
    if not keys or kid not in keys:
        try:
            keys = _fetch_keys()  # chave nova (o Google gira as chaves)
        except (requests.RequestException, ValueError) as exc:
            raise GoogleTokenError("Não foi possível falar com o Google. Tente de novo.") from exc
    jwk = keys.get(kid)
    if not jwk:
        raise GoogleTokenError("Login do Google inválido.")
    n = int.from_bytes(_b64(jwk["n"]), "big")
    e = int.from_bytes(_b64(jwk["e"]), "big")
    return rsa.RSAPublicNumbers(e, n).public_key()


def verify_id_token(token: str) -> dict:
    """Devolve os dados do token já validados ou levanta GoogleTokenError."""
    client_id = settings.GOOGLE_CLIENT_ID
    if not client_id:
        raise GoogleTokenError("Login com Google não está disponível.")
    try:
        header_b64, payload_b64, signature_b64 = token.split(".")
        header = json.loads(_b64(header_b64))
        payload = json.loads(_b64(payload_b64))
        signature = _b64(signature_b64)
    except (ValueError, TypeError) as exc:
        raise GoogleTokenError("Login do Google inválido.") from exc
    if header.get("alg") != "RS256" or not isinstance(header.get("kid"), str):
        raise GoogleTokenError("Login do Google inválido.")
    try:
        _key(header["kid"]).verify(
            signature, f"{header_b64}.{payload_b64}".encode(), padding.PKCS1v15(), hashes.SHA256()
        )
    except InvalidSignature as exc:
        raise GoogleTokenError("Login do Google inválido.") from exc

    now = time.time()
    if payload.get("aud") != client_id or payload.get("iss") not in ISSUERS:
        raise GoogleTokenError("Login do Google inválido.")
    if not isinstance(payload.get("exp"), (int, float)) or payload["exp"] + LEEWAY < now:
        raise GoogleTokenError("O login do Google expirou. Tente de novo.")
    if not payload.get("sub") or not payload.get("email"):
        raise GoogleTokenError("Login do Google inválido.")
    if payload.get("email_verified") is not True:
        raise GoogleTokenError("Confirme seu e-mail no Google antes de entrar.")
    return payload
