from __future__ import annotations

from flask import Blueprint, g, request

from SHARESPHERE.backend.db import execute, fail, ok, query
from SHARESPHERE.backend.services.auth import auth_required

bp = Blueprint("notifications", __name__)


@bp.get("/notifications")
@auth_required()
def list_notifications():
    rows = query(
        "SELECT * FROM notifications WHERE user_id = %s ORDER BY created_at DESC LIMIT 50",
        (g.current_user["id"],),
    )
    unread = query(
        "SELECT COUNT(*) AS count FROM notifications WHERE user_id = %s AND read_status = 0",
        (g.current_user["id"],), one=True,
    )["count"]
    return ok(rows, unread=unread)


@bp.patch("/notifications/<int:notification_id>")
@auth_required()
def mark_read(notification_id):
    row = query(
        "SELECT id FROM notifications WHERE id = %s AND user_id = %s",
        (notification_id, g.current_user["id"]), one=True,
    )
    if not row:
        return fail("Notification not found.", 404)
    execute("UPDATE notifications SET read_status = 1 WHERE id = %s", (notification_id,))
    return ok(message="Notification marked as read.")


@bp.post("/notifications/read-all")
@auth_required()
def mark_all_read():
    execute("UPDATE notifications SET read_status = 1 WHERE user_id = %s", (g.current_user["id"],))
    return ok(message="All notifications marked as read.")
