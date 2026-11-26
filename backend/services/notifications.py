from __future__ import annotations

from SHARESPHERE.backend.db import execute


def notify(user_id: int, message: str, kind: str, entity_id: int | None = None) -> None:
    execute(
        "INSERT INTO notifications (user_id, message, type, related_entity_id) VALUES (%s, %s, %s, %s)",
        (user_id, message[:500], kind, entity_id),
    )
