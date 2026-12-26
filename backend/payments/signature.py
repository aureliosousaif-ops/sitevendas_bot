"""Validação do header x-signature dos webhooks do Mercado Pago."""
import hashlib
import hmac
import time

MAX_AGE_SECONDS = 15 * 60


def expected_signature(secret: str, data_id: str, request_id: str, ts: str) -> str:
    manifest = ""
    if data_id:
        manifest += f"id:{data_id.lower()};"
    manifest += f"request-id:{request_id};ts:{ts};"
    return hmac.new(secret.encode(), manifest.encode(), hashlib.sha256).hexdigest()


def is_valid(secret: str, header: str, data_id: str, request_id: str) -> bool:
    parts = dict(part.strip().split("=", 1) for part in header.split(",") if "=" in part)
    ts, received = parts.get("ts", ""), parts.get("v1", "")
    if not (secret and ts.isascii() and ts.isdigit() and received and request_id):
        return False
    expected = expected_signature(secret, data_id, request_id, ts)
    if not hmac.compare_digest(expected.encode(), received.encode()):
        return False
    seconds = int(ts) / 1000 if len(ts) >= 13 else int(ts)  # o MP envia s ou ms
    return abs(time.time() - seconds) <= MAX_AGE_SECONDS
