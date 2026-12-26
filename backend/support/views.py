from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import notify_admins
from sales.models import Order

from .models import Ticket
from .serializers import ReplySerializer, TicketCreateSerializer, TicketSerializer


def tickets_queryset():
    return Ticket.objects.select_related("order", "user").prefetch_related("messages__author")


class OwnTicketsMixin:
    serializer_class = TicketSerializer

    def get_queryset(self):
        return tickets_queryset().filter(user=self.request.user)


class TicketListCreateView(OwnTicketsMixin, ListAPIView):
    pagination_class = None

    def post(self, request):
        serializer = TicketCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        order = None
        if data.get("order_id"):
            order = Order.objects.filter(uuid=data["order_id"], user=request.user).first()
            if order is None:
                return Response({"order_id": ["Pedido não encontrado."]}, status=400)
        with transaction.atomic():
            ticket = Ticket.objects.create(user=request.user, order=order, subject=data["subject"])
            ticket.add_message(request.user, data["message"], is_staff=False)
            notify_admins(
                "Novo chamado de suporte", f"{request.user.name or request.user.email}: {ticket.subject}",
                f"/admin/suporte/{ticket.pk}", email=True,
            )
        return Response(TicketSerializer(self.get_queryset().get(pk=ticket.pk)).data, status=201)


class TicketDetailView(OwnTicketsMixin, RetrieveAPIView):
    pass


class TicketReplyView(APIView):
    def post(self, request, pk):
        ticket = get_object_or_404(Ticket, pk=pk, user=request.user)
        serializer = ReplySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            ticket.add_message(request.user, serializer.validated_data["message"], is_staff=False)
            notify_admins(
                "Nova mensagem no chamado",
                f"{request.user.name or request.user.email} respondeu: “{ticket.subject}”.",
                f"/admin/suporte/{ticket.pk}",
            )
        return Response(TicketSerializer(tickets_queryset().get(pk=ticket.pk)).data)
