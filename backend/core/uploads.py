"""Validação de imagens enviadas e nomes de arquivo aleatórios."""
import uuid
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError
from django.utils.deconstruct import deconstructible
from PIL import Image, UnidentifiedImageError

ALLOWED_FORMATS = {"JPEG": ".jpg", "PNG": ".png", "WEBP": ".webp", "GIF": ".gif"}


@deconstructible
class RandomUpload:
    def __init__(self, folder: str):
        self.folder = folder

    def __call__(self, instance, filename: str) -> str:
        suffix = Path(filename).suffix.lower()
        if suffix not in {".jpg", ".jpeg", ".png", ".webp", ".gif"}:
            suffix = ".img"
        return f"{self.folder}/{uuid.uuid4().hex}{suffix}"


def validate_image(file) -> None:
    if getattr(file, "_committed", False):
        return  # arquivo já armazenado
    if file.size > settings.MAX_IMAGE_UPLOAD_BYTES:
        raise ValidationError("A imagem deve ter no máximo 5 MB.")
    try:
        file.seek(0)
        with Image.open(file) as image:
            fmt = image.format
            image.verify()
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError, Image.DecompressionBombError) as exc:
        raise ValidationError("Arquivo de imagem inválido.") from exc
    finally:
        file.seek(0)
    if fmt not in ALLOWED_FORMATS:
        raise ValidationError("Formato não suportado. Use JPG, PNG, WEBP ou GIF.")
    # A extensão passa a refletir o conteúdo real.
    file.name = f"upload{ALLOWED_FORMATS[fmt]}"
