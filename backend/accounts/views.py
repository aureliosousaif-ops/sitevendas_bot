from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle, SimpleRateThrottle
from rest_framework.views import APIView

from . import password_reset
from .models import notify, notify_admins
from .serializers import (
    ChangePasswordSerializer,
    LoginSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    UserSerializer,
    check_password_strength,
)


class AuthThrottled(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CSRFView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"detail": "ok"})


# csrf_protect força a checagem mesmo para anônimos (o DRF só checa autenticados).
@method_decorator(csrf_protect, name="dispatch")
class RegisterView(AuthThrottled):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        login(request, user, backend="django.contrib.auth.backends.ModelBackend")
        notify(user, "Bem-vindo(a)!", "Sua conta foi criada. Escolha um plano e coloque a Nickzinha no seu grupo.", "info", "/#planos")
        notify_admins("Novo cliente", f"{user.name or user.email} criou uma conta.", "/admin/clientes")
        return Response(UserSerializer(user).data, status=201)


class LoginEmailThrottle(SimpleRateThrottle):
    """Limita tentativas por conta (e-mail), independente do IP — o IP pode ser forjado via X-Forwarded-For."""

    scope = "login_email"

    def get_cache_key(self, request, view):
        email = str(request.data.get("email", "")).strip().lower()
        if not email:
            return None
        return self.cache_format % {"scope": self.scope, "ident": email[:254]}


@method_decorator(csrf_protect, name="dispatch")
class LoginView(AuthThrottled):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle, LoginEmailThrottle]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(
            request,
            username=serializer.validated_data["email"],
            password=serializer.validated_data["password"],
        )
        if user is None:
            return Response({"detail": "E-mail ou senha inválidos."}, status=400)
        login(request, user)
        return Response(UserSerializer(user).data)


class LogoutView(APIView):
    def post(self, request):
        logout(request)
        return Response(status=204)


class MeView(APIView):
    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class ChangePasswordView(AuthThrottled):
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        update_session_auth_hash(request, request.user)
        return Response(status=204)


class ResetEmailThrottle(LoginEmailThrottle):
    scope = "reset_email"


RESET_SENT = "Se o e-mail estiver cadastrado, você receberá um link para criar uma nova senha em instantes."


@method_decorator(csrf_protect, name="dispatch")
class PasswordResetRequestView(AuthThrottled):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle, ResetEmailThrottle]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        password_reset.send_reset_email(serializer.validated_data["email"])
        # Mesma resposta exista ou não a conta (evita enumeração de e-mails).
        return Response({"detail": RESET_SENT})


@method_decorator(csrf_protect, name="dispatch")
class PasswordResetConfirmView(AuthThrottled):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = password_reset.user_from_token(data["uid"], data["token"])
        if user is None:
            return Response({"detail": "Link inválido ou expirado. Solicite uma nova redefinição."}, status=400)
        check_password_strength(data["new_password"], user, field="new_password")
        user.set_password(data["new_password"])
        user.save(update_fields=["password"])  # invalida o token e as sessões abertas
        password_reset.send_password_changed_email(user)
        return Response({"detail": "Senha redefinida. Entre com a nova senha."})
