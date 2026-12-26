"""Autenticação e view de falha CSRF em módulo leve (sem importar rest_framework.views),
evitando import circular quando o DRF carrega DEFAULT_AUTHENTICATION_CLASSES."""
from django.http import JsonResponse
from rest_framework import authentication


class SessionAuthentication(authentication.SessionAuthentication):
    def authenticate_header(self, request):
        return "Session"  # faz anônimo receber 401 em vez de 403


def csrf_failure(request, reason=""):
    return JsonResponse({"detail": "Falha na verificação CSRF."}, status=403)
