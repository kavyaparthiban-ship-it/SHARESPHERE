from __future__ import annotations

from flask import Blueprint, g, request

from SHARESPHERE.backend.db import execute, fail, ok, query
from SHARESPHERE.backend.routes.requests import REQUEST_SELECT, present
from SHARESPHERE.backend.services.auth import auth_required
from SHARESPHERE.backend.services.notifications import notify
from SHARESPHERE.backend.services.validation import ValidationError, choice, date_value

bp = Blueprint("pickups", __name__)

STATUS_FLOW = {
    "donor": ("pickup_pending", "pickup_confirmed", "ready_for_pickup", "collected", "completed"),
    "recipient": ("pickup_pending", "pickup_confirmed", "collected"),
    "admin": ("pickup_pending", "pickup_confirmed", "ready_for_pickup", "collected", "completed"),
}


def scoped(user, extra="", params=()):
    if user["role"] == "donor":
        where, params = " WHERE d.donor_id = %s", (user["id"], *params)
    elif user["role"] == "recipient":
        where, params = " WHERE r.recipient_id = %s", (user["id"], *params)
    else:
        where = " WHERE 1=1"
    return query(REQUEST_SELECT + where + extra + " ORDER BY p.pickup_schedule ASC", params)


@bp.get("/pickups")
@auth_required()
def list_pickups():
    status = request.args.get("status")
    extra, params = (" AND p.pickup_status = %s", (status,)) if status else ("", ())
    return ok([present(row) for row in scoped(g.current_user, extra, params)])


@bp.patch("/pickups/<int:pickup_id>/status")
@auth_required()
def update_pickup(pickup_id):
    pickup = query(
        "SELECT p.*, r.donation_id, r.recipient_id, r.status AS request_status, r.requested_quantity, "
        "d.donor_id, d.title, d.unit FROM pickups p "
        "JOIN donation_requests r ON r.id = p.request_id JOIN donations d ON d.id = r.donation_id "
        "WHERE p.id = %s", (pickup_id,), one=True,
    )
    if not pickup:
        return fail("Pickup not found.", 404)
    user = g.current_user
    if user["role"] == "donor" and pickup["donor_id"] != user["id"]:
        return fail("Not allowed.", 403)
    if user["role"] == "recipient" and pickup["recipient_id"] != user["id"]:
        return fail("Not allowed.", 403)
    if pickup["request_status"] != "accepted":
        return fail("This pickup is not linked to an accepted request.", 409)

    data = request.get_json(silent=True) or {}
    try:
        status = choice(data.get("status"), STATUS_FLOW[user["role"]], "pickup status")
        schedule = date_value(data["pickup_schedule"], "Pickup schedule") if data.get("pickup_schedule") else None
    except ValidationError as exc:
        return fail(str(exc), 422)

    if status == "completed":
        execute("UPDATE pickups SET pickup_status = 'completed', completed_at = NOW() WHERE id = %s", (pickup_id,))
        execute("UPDATE donations SET status = 'completed' WHERE id = %s", (pickup["donation_id"],))
        execute(
            "INSERT INTO impact_records (donation_id, quantity_redistributed, unit, completed_at) "
            "SELECT %s, %s, %s, NOW() FROM DUAL WHERE NOT EXISTS "
            "(SELECT 1 FROM impact_records WHERE donation_id = %s)",
            (pickup["donation_id"], pickup["requested_quantity"], pickup["unit"], pickup["donation_id"]),
        )
        notify(pickup["donor_id"], f"Pickup for '{pickup['title']}' is complete.", "donation_completed", pickup_id)
        notify(pickup["recipient_id"], f"Pickup for '{pickup['title']}' is complete.", "donation_completed", pickup_id)
    else:
        if schedule:
            execute("UPDATE pickups SET pickup_status = %s, pickup_schedule = %s WHERE id = %s", (status, schedule, pickup_id))
        else:
            execute("UPDATE pickups SET pickup_status = %s WHERE id = %s", (status, pickup_id))
        if status == "ready_for_pickup":
            notify(pickup["recipient_id"], f"'{pickup['title']}' is ready for pickup.", "pickup_ready", pickup_id)
        elif status == "collected":
            notify(pickup["donor_id"], f"'{pickup['title']}' has been collected.", "pickup_collected", pickup_id)
    return ok(message="Pickup status updated.")


@bp.post("/pickups/<int:pickup_id>/remind")
@auth_required(["donor", "admin"])
def remind(pickup_id):
    pickup = query(
        "SELECT p.id, r.recipient_id, d.title, d.donor_id FROM pickups p "
        "JOIN donation_requests r ON r.id = p.request_id JOIN donations d ON d.id = r.donation_id "
        "WHERE p.id = %s", (pickup_id,), one=True,
    )
    if not pickup:
        return fail("Pickup not found.", 404)
    if g.current_user["role"] == "donor" and pickup["donor_id"] != g.current_user["id"]:
        return fail("Not allowed.", 403)
    notify(pickup["recipient_id"], f"Reminder: pickup for '{pickup['title']}' is coming up.", "pickup_reminder", pickup_id)
    return ok(message="Pickup reminder sent.")
