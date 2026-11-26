from __future__ import annotations

from flask import Blueprint, g, request

from SHARESPHERE.backend.db import execute, fail, ok, query, transaction
from SHARESPHERE.backend.routes.requests import REQUEST_SELECT, present, scoped_query
from SHARESPHERE.backend.services.auth import auth_required
from SHARESPHERE.backend.services.notifications import notify
from SHARESPHERE.backend.services.validation import ValidationError, choice

bp = Blueprint("admin", __name__)


@bp.get("/admin/summary")
@auth_required(["admin"])
def summary():
    counts = query(
        "SELECT (SELECT COUNT(*) FROM users) AS total_users, "
        "(SELECT COUNT(*) FROM users WHERE role = 'donor') AS donors, "
        "(SELECT COUNT(*) FROM users WHERE role = 'recipient') AS recipients, "
        "(SELECT COUNT(*) FROM donations) AS donations, "
        "(SELECT COUNT(*) FROM organizations WHERE verification_status = 'pending' AND "
        " user_id IN (SELECT id FROM users WHERE role = 'recipient')) AS pending_verification, "
        "(SELECT COUNT(*) FROM donation_requests WHERE status = 'pending') AS active_requests, "
        "(SELECT COUNT(*) FROM pickups WHERE pickup_status = 'completed') AS completed_pickups, "
        "(SELECT COUNT(*) FROM donations WHERE status = 'available') AS live_listings",
        one=True,
    )
    return ok(counts)


@bp.get("/admin/users")
@auth_required(["admin"])
def users():
    q = request.args.get("q", "")
    role = request.args.get("role")
    sql = (
        "SELECT u.id, u.full_name, u.email, u.phone, u.role, u.status, u.created_at, "
        "o.id AS organization_id, o.organization_name, o.organization_type, o.verification_status, "
        "(SELECT COUNT(*) FROM donations d WHERE d.donor_id = u.id) AS donation_count, "
        "(SELECT COUNT(*) FROM donation_requests r WHERE r.recipient_id = u.id) AS request_count "
        "FROM users u LEFT JOIN organizations o ON o.user_id = u.id WHERE 1=1"
    )
    params = []
    if q:
        sql += " AND (u.full_name LIKE %s OR u.email LIKE %s OR o.organization_name LIKE %s)"
        params.extend([f"%{q}%"] * 3)
    if role:
        sql += " AND u.role = %s"
        params.append(role)
    return ok(query(sql + " ORDER BY u.created_at DESC", params))


@bp.patch("/admin/users/<int:user_id>/status")
@auth_required(["admin"])
def user_status(user_id):
    data = request.get_json(silent=True) or {}
    try:
        status = choice(data.get("status"), ("active", "suspended"), "status")
    except ValidationError as exc:
        return fail(str(exc), 422)
    if user_id == g.current_user["id"] and status != "active":
        return fail("You cannot suspend your own account.", 422)
    execute("UPDATE users SET status = %s WHERE id = %s", (status, user_id))
    notify(user_id, f"Your account status is now {status}.", "account_status")
    return ok(message=f"User {status}.")


@bp.get("/admin/verifications")
@auth_required(["admin"])
def verifications():
    status = request.args.get("status", "pending")
    return ok(query(
        "SELECT o.id, o.organization_name, o.organization_type, o.registration_details, "
        "o.verification_status, o.verification_note, o.address, o.latitude, o.longitude, "
        "o.capacity_kg, o.needed_categories, u.id AS user_id, u.full_name, u.email, u.phone, u.created_at "
        "FROM organizations o JOIN users u ON u.id = o.user_id "
        "WHERE u.role = 'recipient' AND o.verification_status = %s ORDER BY o.created_at ASC",
        (status,),
    ))


@bp.post("/admin/verifications/<int:org_id>")
@auth_required(["admin"])
def review_verification(org_id):
    data = request.get_json(silent=True) or {}
    try:
        action = choice(data.get("action"), ("approve", "reject"), "action")
    except ValidationError as exc:
        return fail(str(exc), 422)
    org = query(
        "SELECT o.*, u.full_name FROM organizations o JOIN users u ON u.id = o.user_id WHERE o.id = %s",
        (org_id,), one=True,
    )
    if not org:
        return fail("Organization not found.", 404)
    status = "verified" if action == "approve" else "rejected"
    with transaction() as conn:
        cur = conn.cursor(dictionary=True)
        cur.execute(
            "UPDATE organizations SET verification_status = %s, verification_note = %s WHERE id = %s",
            (status, str(data.get("note") or "")[:255], org_id),
        )
        cur.close()
    notify(
        org["user_id"],
        f"Your organization verification was {status}.",
        "verification", org_id,
    )
    return ok(message=f"Organization {status}.")


@bp.get("/admin/donations")
@auth_required(["admin"])
def all_donations():
    rows = query(
        "SELECT d.*, u.full_name AS donor_name FROM donations d JOIN users u ON u.id = d.donor_id "
        "ORDER BY d.created_at DESC"
    )
    from SHARESPHERE.backend.routes.donations import present

    return ok([present(row) for row in rows])


@bp.delete("/admin/donations/<int:donation_id>")
@auth_required(["admin"])
def remove_donation(donation_id):
    donation = query("SELECT donor_id, title FROM donations WHERE id = %s", (donation_id,), one=True)
    if not donation:
        return fail("Donation not found.", 404)
    execute("DELETE FROM donations WHERE id = %s", (donation_id,))
    notify(donation["donor_id"], f"Your listing '{donation['title']}' was removed by an administrator.", "listing_removed", donation_id)
    return ok(message="Listing removed.")


@bp.get("/admin/requests")
@auth_required(["admin"])
def all_requests():
    return ok([present(row) for row in scoped_query(g.current_user)])


@bp.get("/admin/pickups")
@auth_required(["admin"])
def all_pickups():
    from SHARESPHERE.backend.routes.pickups import scoped

    return ok([present(row) for row in scoped(g.current_user)])


@bp.get("/admin/reports")
@auth_required(["admin"])
def reports():
    report = query(
        "SELECT "
        "(SELECT COUNT(*) FROM donations) AS total_donations, "
        "(SELECT COUNT(*) FROM donations WHERE status = 'completed') AS completed_donations, "
        "(SELECT COUNT(*) FROM donation_requests) AS total_requests, "
        "(SELECT COUNT(*) FROM donation_requests WHERE status = 'rejected') AS rejected_requests, "
        "(SELECT COALESCE(SUM(quantity_redistributed),0) FROM impact_records) AS total_redistributed, "
        "(SELECT COUNT(*) FROM notifications WHERE read_status = 0) AS unread_notifications",
        one=True,
    )
    activity = query(
        "SELECT 'donation' AS type, d.title AS label, d.created_at AS created_at FROM donations d "
        "UNION ALL SELECT 'request' AS type, r.status AS label, r.created_at FROM donation_requests r "
        "ORDER BY created_at DESC LIMIT 10"
    )
    return ok({"report": report, "recent_activity": activity})


@bp.post("/admin/stats/refresh")
@auth_required(["admin"])
def refresh_stats():
    added = execute(
        "INSERT INTO impact_records (donation_id, quantity_redistributed, unit, completed_at) "
        "SELECT d.id, r.requested_quantity, d.unit, COALESCE(p.completed_at, NOW()) "
        "FROM pickups p JOIN donation_requests r ON r.id = p.request_id "
        "JOIN donations d ON d.id = r.donation_id "
        "WHERE p.pickup_status = 'completed' AND r.status = 'accepted' "
        "AND NOT EXISTS (SELECT 1 FROM impact_records i WHERE i.donation_id = d.id)"
    )
    return ok({"records_added": added}, message="Impact statistics recalculated.")
