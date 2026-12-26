import getpass
import os

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError

from accounts.models import User


class Command(BaseCommand):
    help = "Cria (ou promove) o proprietário ou o desenvolvedor: os únicos com acesso ao painel admin."

    def add_arguments(self, parser):
        parser.add_argument("--email", required=True)
        parser.add_argument(
            "--password",
            help="Evite: fica no histórico. Sem ele, usa a variável ADMIN_PASSWORD ou pergunta a senha.",
        )
        parser.add_argument("--name", default="Administrador")
        parser.add_argument("--role", choices=["owner", "developer"], default="owner", help="owner = proprietário, developer = desenvolvedor")

    def handle(self, *args, email, password, name, role, **options):
        password = password or os.environ.get("ADMIN_PASSWORD") or getpass.getpass("Senha: ")
        if not password:
            raise CommandError("Informe a senha.")
        user = User.objects.filter(email__iexact=email).first()
        try:
            validate_password(password, user or User(email=email, name=name))
        except ValidationError as exc:
            raise CommandError(" ".join(exc.messages)) from exc
        if user is None:
            User.objects.create_superuser(email, password, name=name, role=role)
        else:
            user.is_staff = user.is_superuser = user.is_active = True
            user.role = role
            user.set_password(password)
            user.save()
        self.stdout.write(self.style.SUCCESS(f"Acesso ao painel liberado ({role}): {email.lower()}"))
