from django.core.management import call_command

from accounts.models import User

from .base import PASSWORD, BaseTestCase


class PanelRoleTests(BaseTestCase):
    def test_only_owner_and_developer_access_panel(self):
        staff = User.objects.create_user("equipe@example.com", PASSWORD, name="Equipe", is_staff=True)
        developer = User.objects.create_user(
            "dev@example.com", PASSWORD, name="Dev", is_staff=True, role=User.Role.DEVELOPER
        )
        for user, expected in ((self.customer, 403), (staff, 403), (developer, 200), (self.admin, 200)):
            self.client.force_login(user)
            self.assertEqual(self.client.get("/api/admin/settings/").status_code, expected, user.email)
            self.assertEqual(self.client.get("/api/admin/dashboard/").status_code, expected, user.email)
        # papel sem is_staff também não entra
        User.objects.filter(pk=developer.pk).update(is_staff=False)
        self.client.force_login(User.objects.get(pk=developer.pk))
        self.assertEqual(self.client.get("/api/admin/settings/").status_code, 403)

    def test_django_admin_follows_same_rule(self):
        staff = User.objects.create_user("equipe@example.com", PASSWORD, name="Equipe", is_staff=True, is_superuser=True)
        self.client.force_login(staff)
        self.assertEqual(self.client.get("/django-admin/").status_code, 302)  # manda para o login
        self.client.force_login(self.admin)
        self.assertEqual(self.client.get("/django-admin/").status_code, 200)

    def test_me_exposes_role_and_team_list(self):
        self.client.force_login(self.admin)
        me = self.client.get("/api/auth/me/").data
        self.assertEqual((me["role"], me["can_access_admin"]), ("owner", True))
        team = self.client.get("/api/admin/team/").data
        self.assertEqual([m["email"] for m in team], [self.admin.email])
        response = self.client.patch("/api/auth/me/", {"role": "owner"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.client.force_login(self.customer)
        self.client.patch("/api/auth/me/", {"role": "owner"}, format="json")
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.role, "customer")  # não dá para se promover

    def test_credential_hints_never_expose_secret(self):
        self.client.force_login(self.admin)
        token = "APP_USR-1234567890-abcdefghij-zz99"
        self.client.patch("/api/admin/settings/", {"mp_access_token": token}, format="json")
        data = self.client.get("/api/admin/settings/").data
        self.assertEqual(data["mp_access_token_hint"], "APP_USR-••••zz99")
        self.assertEqual(data["mp_token_source"], "painel")
        self.assertNotIn(token, str(data))

    def test_create_admin_command_sets_role(self):
        call_command("create_admin", email="dev2@example.com", password="Senha-muito-forte-1", role="developer")
        user = User.objects.get(email="dev2@example.com")
        self.assertTrue(user.can_access_admin)
        self.assertEqual(user.role, "developer")
