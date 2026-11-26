from __future__ import annotations

from flask import Blueprint, g, request

from SHARESPHERE.backend.db import execute, fail, ok, query, transaction
from SHARESPHERE.backend.services.auth import auth_required
from SHARESPHERE.backend.services.notifications import notify
from SHARESPHERE.backend.services.validation import ValidationError, choice, date_value, number, required

bp = Blueprint("requests", __name__)

REQUEST_SELECT = """
    SELECT r.*, d.title, d.category, d.quantity, d.remaining_quantity, d.unit,
           d.address AS pickup_address, d.pickup_instructions, d.latitude, d.longitude,
           d.image_path, d.pickup_deadline AS donation_deadline, d.donor_id,
           du.full_name AS donor_name, du.email AS donor_email, du.phone AS donor_phone,
           ru.full_name AS recipient_name, ru.email AS recipient_email, ru.phone AS recipient_phone,
           o.organization_name AS recipient_org, o.address AS recipient_address,
           o.latitude AS recipient_lat, o.longitude AS recipient_lon,
           p.id AS pickup_id, p.pickup_status, p.pickup_schedule, p.completed_at
    FROM donation_requests r
    JOIN donations d ON d.id = r.donation_id
    JOIN users du ON du.id = d.donor_id
    JOIN users ru ON ru.id = r.recipient_id
    LEFT JOIN organizations o ON o.user_id = r.recipient_id
    LEFT JOIN pickups p ON p.request_id = r.id
"""


def present(row):
    item = dict(row)
    pickup = item.get("pickup_status")
    if item["status"] == "accepted":
        item["effective_status"] = {
            "pickup_confirmed": "Pickup Scheduled",
            "ready_for_pickup": "Ready for Pickup",
            "collected": "Collected",
            "completed": "Completed",
        }.get(pickup, "Accepted")
    else:
        item["effective_status"] = item["status"].capitalize()
    return item


def scoped_query(user, extra="", params=()):
    if user["role"] == "donor":
        where = " WHERE d.donor_id = %s"
        params = (user["id"], *params)
    elif user["role"] == "recipient":
        where = " WHERE r.recipient_id = %s"
        params = (user["id"], *params)
    else:
        where = " WHERE 1=1"
    return query(REQUEST_SELECT + where + extra + " ORDER BY r.created_at DESC", params)


@bp.get("/requests")
@auth_required()
def list_requests():
    extra = ""
    params = []
    status = request.args.get("status")
    if status:
        extra += " AND r.status = %s"
        params.append(status)
    return ok([present(row) for row in scoped_query(g.current_user, extra, tuple(params))])


@bp.post("/donations/<int:donation_id>/requests")
@auth_required(["recipient"])
def create_request(donation_id):
    org = query("SELECT * FROM organizations WHERE user_id = %s", (g.current_user["id"],), one=True)
    if not org or org["verification_status"] != "verified":
        return fail("Your organization must be verified before requesting donations.", 403)
    data = request.get_json(silent=True) or {}
    try:
        required(data, "requested_quantity", "pickup_preference")
        quantity = number(data["requested_quantity"], "Requested quantity")
        preference = date_value(data["pickup_preference"], "Pickup preference")
    except ValidationError as exc:
        return fail(str(exc), 422)

    with transaction() as conn:
        cur = conn.cursor(dictionary=True)
        cur.execute("SELECT * FROM donations WHERE id = %s FOR UPDATE", (donation_id,))
        donation = cur.fetchone()
        if not donation:
            cur.close()
            return fail("Donation not found.", 404)
        if donation["status"] != "available":
            cur.close()
            return fail("This donation is no longer available.", 409)
        if quantity > float(donation["remaining_quantity"]):
            cur.close()
            return fail(
                f"Only {float(donation['remaining_quantity']):g} {donation['unit']} remain available.",
                422,
            )
        cur.execute(
            "INSERT INTO donation_requests (donation_id, recipient_id, requested_quantity, pickup_preference, message) "
            "VALUES (%s,%s,%s,%s,%s)",
            (donation_id, g.current_user["id"], quantity, preference, str(data.get("message") or "")[:2000]),
        )
        request_id = cur.lastrowid
        cur.execute(
            "INSERT INTO pickups (request_id, pickup_schedule, pickup_status, pickup_instructions) "
            "VALUES (%s,%s,'pickup_pending',%s)",
            (request_id, preference, str(data.get("pickup_instructions") or "")[:1000]),
        )
        cur.close()
    notify(
        donation["donor_id"],
        f"New request for '{donation['title']}' from {org['organization_name']}.",
        "new_request", request_id,
    )
    return ok({"id": request_id}, 201, message="Request submitted successfully.")


@bp.patch("/requests/<int:request_id>")
@auth_required()
def update_request(request_id):
    data = request.get_json(silent=True) or {}
    action = choice(data.get("action"), ("accept", "reject", "cancel"), "action")
    row = query(
        "SELECT r.*, d.donor_id, d.title, d.unit, d.remaining_quantity, d.status AS donation_status "
        "FROM donation_requests r JOIN donations d ON d.id = r.donation_id WHERE r.id = %s",
        (request_id,), one=True,
    )
    if not row:
        return fail("Request not found.", 404)
    user = g.current_user
    if action in ("accept", "reject") and (user["role"] != "donor" or row["donor_id"] != user["id"]) and user["role"] != "admin":
        return fail("Only the donor can accept or reject requests.", 403)
    if action == "cancel" and user["role"] == "recipient" and row["recipient_id"] != user["id"]:
        return fail("You can only cancel your own requests.", 403)
    if row["status"] != "pending":
        return fail("This request has already been reviewed.", 409)

    if action == "accept":
        with transaction() as conn:
            cur = conn.cursor(dictionary=True)
            cur.execute("SELECT remaining_quantity FROM donations WHERE id = %s FOR UPDATE", (row["donation_id"],))
            donation = cur.fetchone()
            if not donation or float(donation["remaining_quantity"]) < float(row["requested_quantity"]):
                cur.close()
                return fail("Not enough quantity remains to accept this request.", 409)
            remaining = round(float(donation["remaining_quantity"]) - float(row["requested_quantity"]), 2)
            cur.execute("UPDATE donations SET remaining_quantity = %s, status = %s WHERE id = %s", (
                remaining, "unavailable" if remaining <= 0 else "available", row["donation_id"],
            ))
            cur.execute("UPDATE donation_requests SET status = 'accepted' WHERE id = %s", (request_id,))
            cur.execute(
                "UPDATE pickups SET pickup_schedule = %s WHERE request_id = %s",
                (row["pickup_preference"], request_id),
            )
            cur.close()
        notify(row["recipient_id"], f"Your request for '{row['title']}' was accepted.", "request_accepted", request_id)
        return ok(message="Request accepted. Available quantity has been updated.")

    status = "rejected" if action == "reject" else "cancelled"
    execute("UPDATE donation_requests SET status = %s WHERE id = %s", (status, request_id))
    if action == "reject":
        notify(row["recipient_id"], f"Your request for '{row['title']}' was not accepted.", "request_rejected", request_id)
    return ok(message=f"Request {status}.")


@bp.patch("/requests/<int:request_id>/schedule")
@auth_required(["donor", "recipient", "admin"])
def confirm_schedule(request_id):
    row = query(
        "SELECT r.*, d.donor_id, d.title FROM donation_requests r JOIN donations d ON d.id = r.donation_id "
        "WHERE r.id = %s", (request_id,), one=True,
    )
    if not row:
        return fail("Request not found.", 404)
    user = g.current_user
    if user["role"] == "donor" and row["donor_id"] != user["id"]:
        return fail("Not allowed.", 403)
    if user["role"] == "recipient" and row["recipient_id"] != user["id"]:
        return fail("Not allowed.", 403)
    if row["status"] != "accepted":
        return fail("Only accepted requests can be scheduled.", 409)
    data = request.get_json(silent=True) or {}
    try:
        required(data, "pickup_schedule")
        schedule = date_value(data["pickup_schedule"], "Pickup schedule")
    except ValidationError as exc:
        return fail(str(exc), 422)
    execute("UPDATE pickups SET pickup_schedule = %s, pickup_status = 'pickup_confirmed' WHERE request_id = %s", (schedule, request_id))
    other = row["recipient_id"] if user["role"] == "donor" else row["donor_id"]
    notify(other, f"Pickup for '{row['title']}' has been confirmed.", "pickup_confirmed", request_id)
    return ok(message="Pickup schedule confirmed.")
