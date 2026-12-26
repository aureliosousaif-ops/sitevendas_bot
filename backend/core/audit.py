from .api import client_ip
from .models import AuditLog


def audit(request, action: str, target, metadata: dict | None = None) -> None:
    """Registra uma ação. `metadata` nunca deve conter segredos."""
    actor = getattr(request, "user", None) if request else None
    AuditLog.objects.create(
        actor=actor if actor and actor.is_authenticated else None,
        action=action,
        target_type=type(target).__name__,
        target_id=str(getattr(target, "pk", "") or ""),
        metadata=metadata or {},
        ip=client_ip(request) if request else None,
    )
