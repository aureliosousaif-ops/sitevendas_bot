"""Configurações do backend Nickzinha Bot (variáveis em backend/.env)."""
import os
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlsplit

from django.core.exceptions import ImproperlyConfigured
from django.core.management.utils import get_random_secret_key
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def env(name: str, default: str = "") -> str:
    return os.environ.get(name, "").strip() or default


def env_bool(name: str, default: bool) -> bool:
    return env(name, str(default)).lower() in {"1", "true", "yes", "on"}


def env_list(name: str, default: str) -> list[str]:
    return [item.strip() for item in env(name, default).split(",") if item.strip()]


def use_pymysql_if_needed() -> None:
    """Sem mysqlclient (que exige compilar com libmysqlclient), usa o PyMySQL, que é Python puro.
    Hospedagens em contêiner, como a Cube Hosting, costumam não ter as bibliotecas de compilação."""
    try:
        import MySQLdb  # noqa: F401
    except ImportError:
        import pymysql

        pymysql.version_info = (2, 2, 1, "final", 0)  # versão mínima que o Django 5.2 verifica
        pymysql.install_as_MySQLdb()


def database_from_url(url: str) -> dict:
    """Vazio = SQLite local. Aceita mysql://user:senha@host:3306/banco ou postgres://user:senha@host:5432/banco."""
    if not url:
        return {"ENGINE": "django.db.backends.sqlite3", "NAME": BASE_DIR / "db.sqlite3"}
    parts = urlsplit(url)
    engines = {"mysql": ("mysql", 3306), "postgres": ("postgresql", 5432), "postgresql": ("postgresql", 5432)}
    if parts.scheme not in engines or not parts.path.strip("/"):
        raise ImproperlyConfigured("DATABASE_URL deve ser mysql://user:senha@host:porta/banco (ou postgres://...)")
    engine, default_port = engines[parts.scheme]
    config = {
        # MySQL usa o backend do projeto (core.mysql_backend), compatível também com TiDB.
        "ENGINE": "core.mysql_backend" if engine == "mysql" else f"django.db.backends.{engine}",
        "NAME": unquote(parts.path.lstrip("/")),
        "USER": unquote(parts.username or ""),
        "PASSWORD": unquote(parts.password or ""),
        "HOST": parts.hostname or "localhost",
        "PORT": str(parts.port or default_port),
        "CONN_MAX_AGE": 60,
        "CONN_HEALTH_CHECKS": True,
    }
    if engine == "mysql":
        use_pymysql_if_needed()
        config["OPTIONS"] = {
            "charset": "utf8mb4",  # acentos e emojis
            "init_command": "SET sql_mode='STRICT_TRANS_TABLES'",
            # READ COMMITTED: recomendado pelo Django; evita leituras antigas nos locks de pagamento/pedido.
            "isolation_level": "read committed",
        }
        # Banco externo: ?ssl=true (ou ?ssl-mode=REQUIRED / ?sslmode=require) liga a conexão cifrada.
        query = {k.lower(): v.lower() for k, v in parse_qsl(parts.query)}
        if query.get("ssl") in ("true", "1") or query.get("ssl-mode", query.get("sslmode")) in ("required", "require", "verify_ca", "verify_identity"):
            import ssl

            ca = ssl.get_default_verify_paths().cafile
            config["OPTIONS"]["ssl"] = {"ca": ca} if ca else {"check_hostname": False}
        config["TEST"] = {"CHARSET": "utf8mb4", "COLLATION": "utf8mb4_unicode_ci"}
    return config


DEBUG = env_bool("DEBUG", False)
SECRET_KEY = env("SECRET_KEY")

# Login com Google: ID do cliente OAuth (tipo "Aplicativo da Web"). Vazio = botão do Google desligado.
GOOGLE_CLIENT_ID = env("GOOGLE_CLIENT_ID")
FIELD_ENCRYPTION_KEY = env("FIELD_ENCRYPTION_KEY")
if not DEBUG and not (SECRET_KEY and FIELD_ENCRYPTION_KEY):
    raise ImproperlyConfigured("SECRET_KEY e FIELD_ENCRYPTION_KEY são obrigatórios com DEBUG=False.")
SECRET_KEY = SECRET_KEY or get_random_secret_key()

ALLOWED_HOSTS = env_list("ALLOWED_HOSTS", "localhost,127.0.0.1")
CSRF_TRUSTED_ORIGINS = env_list("CSRF_TRUSTED_ORIGINS", "http://localhost:3000")

PUBLIC_SITE_URL = env("PUBLIC_SITE_URL", "http://localhost:3000").rstrip("/")
PUBLIC_API_URL = env("PUBLIC_API_URL").rstrip("/")
MERCADOPAGO_ACCESS_TOKEN = env("MERCADOPAGO_ACCESS_TOKEN")
MERCADOPAGO_WEBHOOK_SECRET = env("MERCADOPAGO_WEBHOOK_SECRET")
MERCADOPAGO_PUBLIC_KEY = env("MERCADOPAGO_PUBLIC_KEY")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "django_filters",
    "accounts",
    "core",
    "catalog",
    "sales",
    "payments",
    "support",
    "adminapi",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]

DATABASES = {"default": database_from_url(env("DATABASE_URL"))}
# Desenvolvimento (DEBUG=True) usa SQLite; produção (DEBUG=False) só sobe com MySQL.
if not DEBUG and DATABASES["default"]["ENGINE"] != "core.mysql_backend":
    raise ImproperlyConfigured("Em produção (DEBUG=False) defina DATABASE_URL=mysql://usuario:senha@host:3306/banco.")
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

AUTH_USER_MODEL = "accounts.User"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": f"django.contrib.auth.password_validation.{name}"}
    for name in (
        "UserAttributeSimilarityValidator",
        "MinimumLengthValidator",
        "CommonPasswordValidator",
        "NumericPasswordValidator",
    )
]

LANGUAGE_CODE = "pt-br"
TIME_ZONE = "America/Sao_Paulo"
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedStaticFilesStorage"},
}
MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024
FILE_UPLOAD_PERMISSIONS = 0o644

CSRF_COOKIE_HTTPONLY = False
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_FAILURE_VIEW = "core.authentication.csrf_failure"
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
X_FRAME_OPTIONS = "DENY"
SECURE_CONTENT_TYPE_NOSNIFF = True
if not DEBUG:
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = env_bool("SECURE_SSL_REDIRECT", True)
    SECURE_HSTS_SECONDS = int(env("SECURE_HSTS_SECONDS", "31536000"))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["core.authentication.SessionAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PAGINATION_CLASS": "core.api.Pagination",
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": "60/min",
        "user": "240/min",
        "auth": "10/min",
        "login_email": "20/hour",
        "reset_email": "5/hour",
        "pay": "10/min",
        "webhook": "300/min",
    },
    # Quantidade de proxies confiáveis à frente do Django (o rewrite do Next conta como um).
    "NUM_PROXIES": int(env("NUM_PROXIES", "1")),
    "EXCEPTION_HANDLER": "core.api.exception_handler",
}

LOG_LEVEL = env("LOG_LEVEL", "INFO").upper()
LOG_FILE = env("LOG_FILE")
_handlers = {"console": {"class": "logging.StreamHandler", "formatter": "structured"}}
if LOG_FILE:
    _handlers["file"] = {
        "class": "logging.handlers.RotatingFileHandler",
        "filename": LOG_FILE,
        "maxBytes": 5 * 1024 * 1024,
        "backupCount": 5,
        "encoding": "utf-8",
        "formatter": "structured",
    }
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "structured": {"format": "time=%(asctime)s level=%(levelname)s logger=%(name)s msg=%(message)s"}
    },
    "handlers": _handlers,
    "root": {"handlers": list(_handlers), "level": LOG_LEVEL},
}

# Link de redefinição de senha vale 1 hora.
PASSWORD_RESET_TIMEOUT = int(env("PASSWORD_RESET_TIMEOUT", "3600"))

# E-mail — somente por variáveis de ambiente. Ordem: BREVO_API_KEY (API HTTPS, para hospedagens que bloqueiam
# SMTP, como a Cube) > EMAIL_HOST (SMTP) > console (só imprime, para desenvolvimento).
BREVO_API_KEY = env("BREVO_API_KEY")
EMAIL_HOST = env("EMAIL_HOST")
if BREVO_API_KEY:
    EMAIL_BACKEND = "core.brevo_email.BrevoEmailBackend"
elif EMAIL_HOST:
    EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"
else:
    EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
EMAIL_PORT = int(env("EMAIL_PORT", "587"))
EMAIL_HOST_USER = env("EMAIL_HOST_USER")
EMAIL_HOST_PASSWORD = env("EMAIL_HOST_PASSWORD")
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", True)
EMAIL_TIMEOUT = int(env("EMAIL_TIMEOUT", "10"))  # SMTP lento não pode travar webhook nem cadastro
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", "Nickzinha Bot <nao-responda@localhost>")
