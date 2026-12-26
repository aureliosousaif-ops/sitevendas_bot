"""Peças compartilhadas da API: autenticação, paginação, erros e campos."""
import json

from django.db.models import ProtectedError
from django.http import JsonResponse
from rest_framework import pagination, serializers, views
from rest_framework.exceptions import APIException
from rest_framework.fields import empty
from rest_framework.response import Response
from rest_framework.settings import api_settings
from rest_framework.utils import html

from core.authentication import SessionAuthentication, csrf_failure  # noqa: F401 (reexport)


class Pagination(pagination.PageNumberPagination):
    page_size = 12
    page_size_query_param = "page_size"
    max_page_size = 100

    def get_paginated_response(self, data):
        return Response(
            {
                "count": self.page.paginator.count,
                "next": self._relative(self.get_next_link()),
                "previous": self._relative(self.get_previous_link()),
                "results": data,
            }
        )

    def _relative(self, link):
        # O navegador fala com o Next (mesma origem); não expor o host interno.
        if not link:
            return None
        return self.request.get_full_path().split("?")[0] + ("?" + link.split("?", 1)[1] if "?" in link else "")


class Conflict(APIException):
    status_code = 409
    default_detail = "Operação não permitida no estado atual."
    default_code = "conflict"


def exception_handler(exc, context):
    if isinstance(exc, ProtectedError):
        return Response(
            {"detail": "Este registro possui pedidos ou assinaturas vinculados. Desative-o em vez de excluir."},
            status=409,
        )
    return views.exception_handler(exc, context)


def client_ip(request) -> str | None:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    proxies = api_settings.NUM_PROXIES or 0
    if forwarded and proxies:
        parts = [p.strip() for p in forwarded.split(",")]
        candidate = parts[-min(proxies, len(parts))]
    else:
        candidate = request.META.get("REMOTE_ADDR", "")
    from django.core.validators import validate_ipv46_address
    from django.core.exceptions import ValidationError

    try:
        validate_ipv46_address(candidate)
    except ValidationError:
        return None
    return candidate


def money(value) -> str:
    return f"{value or 0:.2f}"


class MediaURLField(serializers.ReadOnlyField):
    """URL relativa (/media/...) ou null."""

    def get_attribute(self, instance):
        value = super().get_attribute(instance)
        return value or None

    def to_representation(self, value):
        return value.url if value else None


class StringListField(serializers.ListField):
    """Lista de strings; em multipart aceita JSON ou chaves repetidas."""

    child = serializers.CharField(max_length=300)

    def get_value(self, dictionary):
        if not html.is_html_input(dictionary):
            return dictionary.get(self.field_name, empty)
        if self.field_name not in dictionary:
            return empty
        values = dictionary.getlist(self.field_name)
        if len(values) == 1:
            if not values[0].strip():
                return []
            try:
                parsed = json.loads(values[0])
            except ValueError:
                return values
            return parsed if isinstance(parsed, list) else values
        return values


class FormSafeBooleanField(serializers.BooleanField):
    """Em multipart, booleano ausente mantém o padrão do model (em vez de False)."""

    default_empty_html = empty
