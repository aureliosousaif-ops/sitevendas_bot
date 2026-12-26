from rest_framework.test import APIClient

from accounts.models import User

from .base import PASSWORD, BaseTestCase


class AuthTests(BaseTestCase):
    def csrf_client(self):
        client = APIClient(enforce_csrf_checks=True)
        client.get("/api/auth/csrf/")
        return client, client.cookies["csrftoken"].value

    def test_register_and_login_require_csrf(self):
        client, token = self.csrf_client()
        body = {"name": "Novo", "email": "Novo@Example.com", "password": PASSWORD}
        self.assertEqual(client.post("/api/auth/register/", body, format="json").status_code, 403)
        self.assertEqual(
            client.post("/api/auth/login/", {"email": self.customer.email, "password": PASSWORD}).status_code, 403
        )
        response = client.post("/api/auth/register/", body, format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(
            sorted(response.data), ["can_access_admin", "date_joined", "email", "id", "is_staff", "name", "phone", "role"]
        )
        self.assertEqual(response.data["email"], "novo@example.com")
        self.assertEqual(client.get("/api/auth/me/").status_code, 200)

    def test_login_logout_and_change_password(self):
        client, token = self.csrf_client()
        bad = client.post(
            "/api/auth/login/", {"email": self.customer.email, "password": "x"}, HTTP_X_CSRFTOKEN=token
        )
        self.assertEqual(bad.status_code, 400)
        ok = client.post(
            "/api/auth/login/", {"email": "CLIENTE@example.com", "password": PASSWORD}, HTTP_X_CSRFTOKEN=token
        )
        self.assertEqual(ok.status_code, 200, ok.data)
        token = client.cookies["csrftoken"].value  # o token é rotacionado no login
        self.assertEqual(client.patch("/api/auth/me/", {"name": "X"}).status_code, 403)
        response = client.post(
            "/api/auth/change-password/",
            {"current_password": PASSWORD, "new_password": "Outra-senha-456"},
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(response.status_code, 204, response.content)
        self.assertEqual(client.get("/api/auth/me/").status_code, 200)
        token = client.cookies["csrftoken"].value
        self.assertEqual(client.post("/api/auth/logout/", HTTP_X_CSRFTOKEN=token).status_code, 204)
        self.assertEqual(client.get("/api/auth/me/").status_code, 401)

    def test_weak_and_duplicate_registration(self):
        weak = self.client.post(
            "/api/auth/register/", {"name": "N", "email": "n@example.com", "password": "123"}
        )
        self.assertEqual(weak.status_code, 400)
        self.assertIn("password", weak.data)
        duplicate = self.client.post(
            "/api/auth/register/", {"name": "N", "email": "CLIENTE@example.com", "password": PASSWORD}
        )
        self.assertIn("email", duplicate.data)

    def test_auth_throttle(self):
        codes = [
            self.client.post("/api/auth/login/", {"email": "a@b.com", "password": "x"}).status_code
            for _ in range(11)
        ]
        self.assertEqual(codes[-1], 429)


class PermissionTests(BaseTestCase):
    def test_anonymous_customer_admin(self):
        for url in ("/api/orders/", "/api/account/overview/", "/api/admin/dashboard/"):
            self.assertEqual(self.client.get(url).status_code, 401, url)
        self.login()
        for url in ("/api/admin/dashboard/", "/api/admin/settings/", "/api/admin/customers/",
                    "/api/admin/reports/sales.csv"):
            self.assertEqual(self.client.get(url).status_code, 403, url)
        self.login(self.admin)
        self.assertEqual(self.client.get("/api/admin/dashboard/").status_code, 200)

    def test_customer_cannot_see_others_resources(self):
        self.login()
        order = self.new_order()
        ticket = self.client.post(
            "/api/account/tickets/", {"subject": "Ajuda", "message": "Oi", "order_id": str(order.uuid)}
        )
        self.assertEqual(ticket.status_code, 201, ticket.data)
        self.assertEqual(ticket.data["order_number"], order.number)
        self.login(self.other)
        base = f"/api/orders/{order.uuid}/"
        self.assertEqual(self.client.get(base).status_code, 404)
        self.assertEqual(self.client.post(base + "pay/", {"method": "pix"}).status_code, 404)
        self.assertEqual(self.client.post(base + "cancel/").status_code, 404)
        self.assertEqual(self.client.get(f"/api/account/tickets/{ticket.data['id']}/").status_code, 404)
        self.assertEqual(self.client.get("/api/orders/").data["count"], 0)

    def test_support_flow(self):
        self.login()
        ticket = self.client.post("/api/account/tickets/", {"subject": "Ajuda", "message": "Oi"}).data
        self.login(self.admin)
        reply = self.client.post(f"/api/admin/tickets/{ticket['id']}/reply/", {"message": "Olá"})
        self.assertEqual(reply.data["status"], "answered")
        closed = self.client.patch(f"/api/admin/tickets/{ticket['id']}/", {"status": "closed"})
        self.assertEqual(closed.data["status"], "closed")
        self.login()
        notifications = self.client.get("/api/account/notifications/").data
        self.assertEqual([n["title"] for n in notifications["results"]], ["Chamado atualizado", "Resposta do suporte"])
        pk = notifications["results"][0]["id"]
        self.assertEqual(self.client.post(f"/api/account/notifications/{pk}/read/").status_code, 204)
        self.assertEqual(self.client.get("/api/account/overview/").data["unread_notifications"], 1)
        self.assertEqual(self.client.post("/api/account/notifications/read-all/").status_code, 204)
        self.assertEqual(self.client.get("/api/account/overview/").data["unread_notifications"], 0)

    def test_admin_blocks_customer(self):
        self.login(self.admin)
        response = self.client.patch(f"/api/admin/customers/{self.customer.pk}/", {"is_active": False})
        self.assertEqual(response.status_code, 200, response.data)
        self.assertFalse(User.objects.get(pk=self.customer.pk).is_active)
        self.assertEqual(self.client.patch(f"/api/admin/customers/{self.admin.pk}/", {}).status_code, 404)
