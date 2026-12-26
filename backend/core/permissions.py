from rest_framework.permissions import BasePermission


class IsPanelAdmin(BasePermission):
    """Painel administrativo: apenas proprietário e desenvolvedor (conta ativa, is_staff e papel permitido)."""

    message = "Acesso restrito ao proprietário e ao desenvolvedor."

    def has_permission(self, request, view):
        return bool(getattr(request.user, "can_access_admin", False))
