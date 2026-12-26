import re

from django.core import mail
from django.test import override_settings
from rest_framework.test import APIClient

from .base import PASSWORD, BaseTestCase

NEW_PASSWORD = "Outra-senha-forte-456"


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class PasswordResetTests(BaseTestCase):
    def request_reset(self, email, client=None):
        return (client or self.client).post("/api/auth/password-reset/", {"email": email})

    def link_params(self):
        body = mail.outbox[-1].body
        match = re.search(r"/redefinir-senha\?uid=([\w-]+)&token=([\w-]+)", body)
        self.assertIsNotNone(match, body)
        return match.group(1), match.group(2)

    def confirm(self, uid, token, password=NEW_PASSWORD):
        return self.client.post(
            "/api/auth/password-reset/confirm/", {"uid": uid, "token": token, "new_password": password}
        )

    def test_same_answer_for_unknown_email_and_no_mail(self):
        known = self.request_reset(self.customer.email.upper())
        unknown = self.request_reset("ninguem@exemplo.com")
        self.assertEqual((known.status_code, unknown.status_code), (200, 200))
        self.assertEqual(known.data, unknown.data)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [self.customer.email])

    def test_full_flow_token_single_use_and_old_password_invalid(self):
        self.request_reset(self.customer.email)
        uid, token = self.link_params()
        self.assertEqual(self.confirm(uid, token, "123").status_code, 400)  # senha fraca
        response = self.confirm(uid, token)
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(mail.outbox[-1].subject.split(" — ")[0], "Sua senha foi alterada")
        self.assertEqual(self.confirm(uid, token, "Mais-uma-senha-789").status_code, 400)  # já usado
        self.customer.refresh_from_db()
        self.assertTrue(self.customer.check_password(NEW_PASSWORD))
        self.assertFalse(self.customer.check_password(PASSWORD))

    def test_invalid_token_and_uid(self):
        self.request_reset(self.customer.email)
        uid, _ = self.link_params()
        self.assertEqual(self.confirm(uid, "abc-invalido").status_code, 400)
        self.assertEqual(self.confirm("@@@", "abc").status_code, 400)

    @override_settings(PASSWORD_RESET_TIMEOUT=-1)
    def test_expired_token(self):
        self.request_reset(self.customer.email)
        uid, token = self.link_params()
        self.assertEqual(self.confirm(uid, token).status_code, 400)

    def test_requires_csrf(self):
        client = APIClient(enforce_csrf_checks=True)
        self.assertEqual(self.request_reset(self.customer.email, client).status_code, 403)
        client.get("/api/auth/csrf/")
        token = client.cookies["csrftoken"].value
        response = client.post("/api/auth/password-reset/", {"email": self.customer.email}, HTTP_X_CSRFTOKEN=token)
        self.assertEqual(response.status_code, 200)

    def test_inactive_user_gets_no_mail(self):
        self.customer.is_active = False
        self.customer.save(update_fields=["is_active"])
        self.assertEqual(self.request_reset(self.customer.email).status_code, 200)
        self.assertEqual(len(mail.outbox), 0)
