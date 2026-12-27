from unittest import mock

from django.core import mail
from django.core.mail import EmailMultiAlternatives, send_mail
from django.test import SimpleTestCase, override_settings

from core.brevo_email import BrevoError

from .base import FakeResponse

BREVO = dict(
    EMAIL_BACKEND="core.brevo_email.BrevoEmailBackend",
    BREVO_API_KEY="xkeysib-teste",
    DEFAULT_FROM_EMAIL="Nickzinha Bot <loja@gmail.com>",
)


@override_settings(**BREVO)
class BrevoBackendTests(SimpleTestCase):
    def test_sends_plain_text_with_sender_name(self):
        with mock.patch("core.brevo_email.requests.post", return_value=FakeResponse({"messageId": "<x>"}, 201)) as post:
            self.assertEqual(send_mail("Assunto", "Corpo", None, ["cliente@example.com"]), 1)
        url, kwargs = post.call_args.args[0], post.call_args.kwargs
        self.assertEqual(url, "https://api.brevo.com/v3/smtp/email")
        self.assertEqual(kwargs["headers"]["api-key"], "xkeysib-teste")
        self.assertEqual(kwargs["json"], {
            "sender": {"email": "loja@gmail.com", "name": "Nickzinha Bot"},
            "to": [{"email": "cliente@example.com"}],
            "subject": "Assunto",
            "textContent": "Corpo",
        })
        self.assertIn("timeout", kwargs)

    def test_html_alternative_and_reply_to(self):
        msg = EmailMultiAlternatives("A", "texto", None, ["c@example.com"], reply_to=["Suporte <s@example.com>"])
        msg.attach_alternative("<p>html</p>", "text/html")
        with mock.patch("core.brevo_email.requests.post", return_value=FakeResponse({}, 201)) as post:
            msg.send()
        body = post.call_args.kwargs["json"]
        self.assertEqual(body["htmlContent"], "<p>html</p>")
        self.assertEqual(body["replyTo"], {"email": "s@example.com", "name": "Suporte"})

    def test_api_error_raises_or_is_silenced(self):
        bad = FakeResponse({"code": "unauthorized"}, 401)
        bad.text = '{"code":"unauthorized"}'
        with mock.patch("core.brevo_email.requests.post", return_value=bad):
            with self.assertRaises(BrevoError):
                send_mail("A", "b", None, ["c@example.com"])
            self.assertEqual(send_mail("A", "b", None, ["c@example.com"], fail_silently=True), 0)

    def test_password_reset_uses_backend(self):
        # O fluxo real só chama send_mail; garantir que nada vai para a caixa de teste do Django.
        with mock.patch("core.brevo_email.requests.post", return_value=FakeResponse({}, 201)) as post:
            send_mail("Redefinição", "link", None, ["x@example.com"])
        self.assertTrue(post.called)
        self.assertEqual(len(mail.outbox), 0)
