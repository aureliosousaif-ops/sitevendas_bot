from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.contrib.auth.models import PermissionsMixin
from django.db import models
from django.db.models.functions import Lower
from django.utils import timezone


class UserManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email, password=None, **extra):
        if not email:
            raise ValueError("E-mail é obrigatório.")
        user = self.model(email=email.strip().lower(), **extra)
        user.set_password(password)  # None gera senha inutilizável
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra):
        extra.update(is_staff=True, is_superuser=True)
        return self.create_user(email, password, **extra)

    def get_by_natural_key(self, email):
        return self.get(email__iexact=email)


class User(AbstractBaseUser, PermissionsMixin):
    class Role(models.TextChoices):
        CUSTOMER = "customer", "Cliente"
        OWNER = "owner", "Proprietário"
        DEVELOPER = "developer", "Desenvolvedor"

    PANEL_ROLES = (Role.OWNER, Role.DEVELOPER)

    email = models.EmailField("e-mail", unique=True)
    name = models.CharField("nome", max_length=150)
    phone = models.CharField("telefone", max_length=30, blank=True)
    # Identificador fixo da conta Google ("sub"); o e-mail do Google pode mudar, ele não.
    google_sub = models.CharField("conta Google", max_length=255, unique=True, null=True, blank=True, editable=False)
    is_staff = models.BooleanField(default=False)
    # Só proprietário e desenvolvedor entram no painel administrativo (além de is_staff).
    role = models.CharField("papel", max_length=20, choices=Role.choices, default=Role.CUSTOMER)
    is_active = models.BooleanField(default=True)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UserManager()

    USERNAME_FIELD = "email"
    EMAIL_FIELD = "email"
    REQUIRED_FIELDS = ["name"]

    class Meta:
        ordering = ["-date_joined"]
        constraints = [models.UniqueConstraint(Lower("email"), name="user_email_ci_unique")]

    def save(self, *args, **kwargs):
        self.email = self.email.strip().lower()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.email

    @property
    def can_access_admin(self) -> bool:
        return bool(self.is_active and self.is_staff and self.role in self.PANEL_ROLES)


class Notification(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="notifications")
    title = models.CharField(max_length=150)
    message = models.TextField()
    kind = models.CharField(max_length=30, default="info")
    link = models.CharField(max_length=300, blank=True)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["user", "is_read"])]

    def __str__(self):
        return self.title


def notify(user, title: str, message: str, kind: str = "info", link: str = "") -> None:
    Notification.objects.create(user=user, title=title, message=message, kind=kind, link=link)


def panel_admins():
    return User.objects.filter(is_staff=True, is_active=True, role__in=User.PANEL_ROLES)


def notify_admins(title: str, message: str, link: str = "", email: bool = False) -> None:
    """Avisa dono e desenvolvedor no painel. Com email=True também manda e-mail (depois do commit, sem travar a requisição)."""
    admins = list(panel_admins())
    Notification.objects.bulk_create([Notification(user=a, title=title, message=message, kind="admin", link=link) for a in admins])
    if email and admins:
        from django.db import transaction

        from .emails import send_admin_email

        recipients = [a.email for a in admins]
        transaction.on_commit(lambda: send_admin_email(recipients, title, message, link))
