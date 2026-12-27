import base64
import json
import time
from unittest import mock

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient

from accounts.models import Notification, User

from .base import BaseTestCase

CLIENT_ID = "123-teste.apps.googleusercontent.com"
KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OTHER_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


def b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def jwks():
    numbers = KEY.public_key().public_numbers()
    to_b = lambda v: v.to_bytes((v.bit_length() + 7) // 8, "big")  # noqa: E731
    return {"keys": [{"kty": "RSA", "kid": "k1", "alg": "RS256", "n": b64(to_b(numbers.n)), "e": b64(to_b(numbers.e))}]}


def make_token(key=KEY, **claims):
    payload = {
        "iss": "https://accounts.google.com", "aud": CLIENT_ID, "sub": "g-111", "email": "Fulana@Gmail.com",
        "email_verified": True, "name": "Fulana Google", "exp": int(time.time()) + 600,
    } | claims
    head = b64(json.dumps({"alg": "RS256", "kid": "k1", "typ": "JWT"}).encode())
    body = b64(json.dumps(payload).encode())
    sig = key.sign(f"{head}.{body}".encode(), padding.PKCS1v15(), hashes.SHA256())
    return f"{head}.{body}.{b64(sig)}"


class FakeCerts:
    status_code = 200
    headers = {"Cache-Control": "public, max-age=3600"}

    def raise_for_status(self):
        pass

    def json(self):
        return jwks()


@override_settings(GOOGLE_CLIENT_ID=CLIENT_ID)
class GoogleLoginTests(BaseTestCase):
    def setUp(self):
        super().setUp()
        cache.clear()
        patcher = mock.patch("accounts.google.requests.get", return_value=FakeCerts())
        self.get = patcher.start()
        self.addCleanup(patcher.stop)
        self.client = APIClient(enforce_csrf_checks=True)
        self.client.get("/api/auth/csrf/")
        self.csrf = self.client.cookies["csrftoken"].value

    def post(self, token):
        response = self.client.post("/api/auth/google/", {"credential": token}, format="json", HTTP_X_CSRFTOKEN=self.csrf)
        self.csrf = self.client.cookies["csrftoken"].value  # o Django troca o token no login
        return response

    def test_config_exposes_only_client_id(self):
        self.assertEqual(APIClient().get("/api/auth/google/config/").json(), {"client_id": CLIENT_ID})
        with override_settings(GOOGLE_CLIENT_ID=""):
            self.assertEqual(APIClient().get("/api/auth/google/config/").json(), {"client_id": None})

    def test_requires_csrf(self):
        self.assertEqual(APIClient(enforce_csrf_checks=True).post("/api/auth/google/", {"credential": make_token()}).status_code, 403)

    def test_new_account_is_created_and_logged_in(self):
        response = self.post(make_token())
        self.assertEqual(response.status_code, 201, response.data)
        user = User.objects.get(email="fulana@gmail.com")
        self.assertEqual((user.name, user.google_sub, user.role), ("Fulana Google", "g-111", User.Role.CUSTOMER))
        self.assertFalse(user.has_usable_password())
        self.assertTrue(Notification.objects.filter(user=user, title="Bem-vindo(a)!").exists())
        self.assertEqual(self.client.get("/api/auth/me/").json()["email"], "fulana@gmail.com")
        # Segunda vez: mesma conta, sem duplicar, e as chaves vêm do cache.
        self.assertEqual(self.post(make_token()).status_code, 200)
        self.assertEqual(User.objects.filter(email="fulana@gmail.com").count(), 1)
        self.assertEqual(self.get.call_count, 1)

    def test_existing_email_is_linked(self):
        response = self.post(make_token(email=self.customer.email.upper(), sub="g-222"))
        self.assertEqual(response.status_code, 200, response.data)
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.google_sub, "g-222")
        self.assertTrue(self.customer.has_usable_password())  # senha antiga continua valendo

    def test_email_linked_to_other_google_account_is_refused(self):
        self.customer.google_sub = "g-original"
        self.customer.save(update_fields=["google_sub"])
        self.assertEqual(self.post(make_token(email=self.customer.email, sub="g-outra")).status_code, 400)

    def test_invalid_tokens_are_refused(self):
        bad = [
            make_token(key=OTHER_KEY),
            make_token(aud="outro-app.apps.googleusercontent.com"),
            make_token(iss="https://evil.example.com"),
            make_token(exp=int(time.time()) - 3600),
            make_token(email_verified=False),
            make_token()[:-4] + "AAAA",
            "nada.disso.aqui-mas-longo-o-bastante",
        ]
        for token in bad:
            self.assertEqual(self.post(token).status_code, 400, token[:40])
        self.assertFalse(User.objects.filter(email="fulana@gmail.com").exists())
        self.assertIn(self.client.get("/api/auth/me/").status_code, (401, 403))

    def test_inactive_account_is_refused(self):
        self.customer.is_active = False
        self.customer.save(update_fields=["is_active"])
        self.assertEqual(self.post(make_token(email=self.customer.email)).status_code, 400)

    def test_disabled_without_client_id(self):
        with override_settings(GOOGLE_CLIENT_ID=""):
            self.assertEqual(self.post(make_token()).status_code, 400)

    def test_google_only_account_can_request_password(self):
        self.post(make_token())
        with mock.patch("accounts.password_reset.send_mail") as send:
            APIClient().post("/api/auth/password-reset/", {"email": "fulana@gmail.com"})
        self.assertTrue(send.called)
