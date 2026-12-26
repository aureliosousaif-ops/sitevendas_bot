from django.conf import settings
from django.db import models


class Ticket(models.Model):
    class Status(models.TextChoices):
        OPEN = "open", "Aberto"
        ANSWERED = "answered", "Respondido"
        CLOSED = "closed", "Encerrado"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="tickets")
    order = models.ForeignKey("sales.Order", null=True, blank=True, on_delete=models.SET_NULL, related_name="tickets")
    subject = models.CharField(max_length=200)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at", "-id"]

    def __str__(self):
        return f"#{self.pk} {self.subject}"

    def add_message(self, author, message: str, is_staff: bool) -> "TicketMessage":
        created = TicketMessage.objects.create(ticket=self, author=author, message=message, is_staff=is_staff)
        self.status = self.Status.ANSWERED if is_staff else self.Status.OPEN
        self.save(update_fields=["status", "updated_at"])
        return created


class TicketMessage(models.Model):
    ticket = models.ForeignKey(Ticket, on_delete=models.CASCADE, related_name="messages")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    message = models.TextField(max_length=5000)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]

    def __str__(self):
        return f"Mensagem {self.pk} do ticket {self.ticket_id}"
