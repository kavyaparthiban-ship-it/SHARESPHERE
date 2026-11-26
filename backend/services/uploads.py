from __future__ import annotations

import uuid
from pathlib import Path

from flask import current_app
from PIL import Image

from SHARESPHERE.backend.services.validation import ValidationError

ALLOWED = {".jpg", ".jpeg", ".png", ".webp"}


def save_images(files) -> list[str]:
    paths = []
    folder = Path(current_app.config["UPLOAD_FOLDER"])
    folder.mkdir(parents=True, exist_ok=True)
    for file in files[:4]:
        if not file or not file.filename:
            continue
        ext = Path(file.filename).suffix.lower()
        if ext not in ALLOWED:
            raise ValidationError("Images must be JPG, PNG or WEBP files.")
        payload = file.read()
        if len(payload) > current_app.config["MAX_UPLOAD_MB"] * 1024 * 1024:
            raise ValidationError("Each image must be smaller than 5 MB.")
        try:
            import io

            image = Image.open(io.BytesIO(payload))
            image.verify()
        except Exception:
            raise ValidationError("Uploaded image is not a valid image file.")
        name = f"{uuid.uuid4().hex}{ext}"
        (folder / name).write_bytes(payload)
        paths.append(f"/uploads/{name}")
    return paths
