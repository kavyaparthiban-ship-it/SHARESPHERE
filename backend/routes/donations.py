from __future__ import annotations

import json
from datetime import datetime, timedelta

from flask import Blueprint, g, request

from SHARESPHERE.backend.db import execute, fail, ok, query, transaction
from SHARESPHERE.backend.services.auth import auth_required
from SHARESPHERE.backend.services.matching import haversine, recipient_profile, score_donation
from SHARESPHERE.backend.services.notifications import notify
from SHARESPHERE.backend.services.uploads import save_images
from SHARESPHERE.backend.services.validation import (
    ValidationError,
    choice,
    coordinate,
    date_value,
    number,
    required,
)

bp = Blueprint("donations", __name__)

CATEGORIES = [
    "Cooked Meals", "Fruits", "Vegetables", "Bakery",
    "Packaged Food", "Dairy", "Other",
]
UNITS = ["kg", "meals", "packets", "boxes"]
FOOD_TYPES = ["vegetarian", "non-vegetarian", "vegan"]
DEFAULT_IMAGES = {
    "Cooked Meals": "/images/meals.jpg",
    "Fruits": "/images/fruits.jpg",
    "Vegetables": "/images/vegetables.jpg",
    "Bakery": "/images/bakery.jpg",
    "Packaged Food": "/images/groceries.jpg",
    "Dairy": "/images/dairy.jpg",
    "Other": "/images/community.jpg",
}


def present(row):
    data = dict(row)
    raw = data.get("image_path")
    try:
        data["images"] = json.loads(raw) if raw else []
    except (TypeError, ValueError):
        data["images"] = [raw] if raw else []
    data.pop("image_path", None)
    return data


def get_input():
    return request.form if request.files or request.form else (request.get_json(silent=True) or {})


@bp.get("/donations")
def list_donations():
    args = request.args
    sql = (
        "SELECT d.*, u.full_name AS donor_name, o.organization_name AS donor_organization, "
        "o.verification_status AS donor_verification, "
        "(SELECT COUNT(*) FROM donation_requests r WHERE r.donation_id = d.id) AS request_count "
        "FROM donations d JOIN users u ON u.id = d.donor_id "
        "LEFT JOIN organizations o ON o.user_id = d.donor_id WHERE 1=1"
    )
    params: list = []
    mine = args.get("mine") == "1"
    if mine:
        user = g.current_user if hasattr(g, "current_user") else None
        if not user:
            from SHARESPHERE.backend.services.auth import decode_token

            header = request.headers.get("Authorization", "")
            uid = decode_token(header[7:]) if header.startswith("Bearer ") else None
            if not uid:
                return fail("Please sign in to continue.", 401)
            user = query("SELECT * FROM users WHERE id = %s", (uid,), one=True)
            if not user:
                return fail("Please sign in to continue.", 401)
        sql += " AND d.donor_id = %s"
        params.append(user["id"])
    else:
        sql += " AND d.status = 'available'"

    status = args.get("status")
    if status:
        sql += " AND d.status = %s"
        params.append(status)
    if args.get("q"):
        sql += " AND (d.title LIKE %s OR d.description LIKE %s OR d.address LIKE %s)"
        term = f"%{args['q'][:100]}%"
        params.extend([term, term, term])
    if args.get("category"):
        sql += " AND d.category = %s"
        params.append(args["category"])
    if args.get("food_type"):
        sql += " AND d.food_type = %s"
        params.append(args["food_type"])
    if args.get("location"):
        sql += " AND d.address LIKE %s"
        params.append(f"%{args['location'][:100]}%")
    if args.get("min_quantity"):
        try:
            sql += " AND d.remaining_quantity >= %s"
            params.append(float(args["min_quantity"]))
        except ValueError:
            pass

    deadline = args.get("deadline")
    if deadline == "today":
        sql += " AND d.pickup_deadline < DATE_ADD(NOW(), INTERVAL 24 HOUR)"
    elif deadline == "week":
        sql += " AND d.pickup_deadline < DATE_ADD(NOW(), INTERVAL 7 DAY)"

    rows = query(sql + " ORDER BY d.created_at DESC", params)
    results = [present(row) for row in rows]

    lat, lon = args.get("lat"), args.get("lon")
    radius = args.get("distance")
    if lat and lon:
        try:
            lat_f, lon_f = float(lat), float(lon)
            radius_f = float(radius) if radius else None
            enriched = []
            for row in results:
                dist = haversine(lat_f, lon_f, row["latitude"], row["longitude"])
                row["distance_km"] = round(dist, 1) if dist is not None else None
                if radius_f is None or (dist is not None and dist <= radius_f):
                    enriched.append(row)
            results = enriched
        except ValueError:
            pass
    else:
        for row in results:
            row["distance_km"] = None

    sort = args.get("sort", "newest")
    if sort == "nearest":
        results.sort(key=lambda r: (r.get("distance_km") is None, r.get("distance_km") or 0))
    elif sort == "urgency":
        results.sort(key=lambda r: r["pickup_deadline"])

    page = max(1, int(args.get("page", 1) or 1))
    per_page = min(24, max(1, int(args.get("per_page", 9) or 9)))
    total = len(results)
    return ok(
        results[(page - 1) * per_page: page * per_page],
        pagination={"page": page, "per_page": per_page, "total": total, "pages": max(1, (total + per_page - 1) // per_page)},
        demo_data=any(row.get("is_demo") for row in results),
    )


@bp.get("/donations/matches")
@auth_required(["recipient"])
def matches():
    profile = recipient_profile(g.current_user["id"])
    rows = query(
        "SELECT d.*, u.full_name AS donor_name, o.organization_name AS donor_organization "
        "FROM donations d JOIN users u ON u.id = d.donor_id "
        "LEFT JOIN organizations o ON o.user_id = d.donor_id "
        "WHERE d.status = 'available' ORDER BY d.created_at DESC"
    )
    scored = []
    for row in rows:
        item = present(row)
        item.update(score_donation(item, profile))
        scored.append(item)
    scored.sort(key=lambda r: (-r["score"], r["distance_km"] if r["distance_km"] is not None else 9999))
    return ok(scored[:12], methodology={
        "distance": 26,
        "category_match": 26,
        "pickup_urgency": 22,
        "quantity_fit": 16,
        "organization_capacity": 10,
        "note": "Rule-based scoring, not AI. Distances use stored coordinates only.",
    })


@bp.post("/donations")
@auth_required(["donor", "admin"])
def create_donation():
    data = get_input()
    try:
        required(data, "title", "description", "category", "quantity", "unit", "pickup_deadline", "address")
        category = choice(data["category"], CATEGORIES, "food category")
        unit = choice(data["unit"], UNITS, "unit")
        food_type = choice(data.get("food_type") or "vegetarian", FOOD_TYPES, "food type")
        quantity = number(data["quantity"], "Quantity")
        lat = coordinate(data.get("latitude"), "latitude")
        lon = coordinate(data.get("longitude"), "longitude")
        deadline = date_value(data["pickup_deadline"], "Pickup deadline")
        best_before = date_value(data["best_before"], "Best-before date") if data.get("best_before") else None
    except ValidationError as exc:
        return fail(str(exc), 422)

    try:
        images = save_images(request.files.getlist("images")) if request.files else []
    except ValidationError as exc:
        return fail(str(exc), 422)

    donor_id = g.current_user["id"] if g.current_user["role"] == "donor" else int(data.get("donor_id") or g.current_user["id"])
    images = images or [DEFAULT_IMAGES[category]]
    with transaction() as conn:
        cur = conn.cursor(dictionary=True)
        cur.execute(
            "INSERT INTO donations (donor_id, title, description, category, quantity, remaining_quantity, unit, "
            "food_type, allergen_details, storage_details, preparation_time, best_before, pickup_deadline, "
            "address, pickup_instructions, contact_name, contact_phone, contact_email, "
            "latitude, longitude, image_path, status) "
            "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,'available')",
            (
                donor_id, str(data["title"]).strip()[:180], str(data["description"]).strip()[:3000],
                category, quantity, quantity, unit, food_type,
                str(data.get("allergen_details") or "Not specified")[:255],
                str(data.get("storage_details") or "")[:1000],
                str(data.get("preparation_time") or "")[:120], best_before, deadline,
                str(data["address"]).strip()[:255], str(data.get("pickup_instructions") or "")[:1000],
                str(data.get("contact_name") or "")[:120], str(data.get("contact_phone") or "")[:40],
                str(data.get("contact_email") or "")[:190], lat, lon, json.dumps(images),
            ),
        )
        donation_id = cur.lastrowid
        cur.close()
    notify(donor_id, f"Your donation '{data['title']}' is now live.", "donation_created", donation_id)
    return ok({"id": donation_id}, 201, message="Donation published successfully.")


@bp.get("/donations/<int:donation_id>")
def donation_detail(donation_id):
    row = query(
        "SELECT d.*, u.full_name AS donor_name, u.email AS donor_email, u.phone AS donor_phone, "
        "o.organization_name AS donor_organization, o.verification_status AS donor_verification "
        "FROM donations d JOIN users u ON u.id = d.donor_id "
        "LEFT JOIN organizations o ON o.user_id = d.donor_id WHERE d.id = %s",
        (donation_id,), one=True,
    )
    if not row:
        return fail("Donation not found.", 404)
    item = present(row)
    item["distance_km"] = None
    if hasattr(g, "current_user") and g.current_user and g.current_user["role"] == "recipient":
        profile = recipient_profile(g.current_user["id"])
        item["match"] = score_donation(item, profile)
    return ok(item)


@bp.put("/donations/<int:donation_id>")
@auth_required(["donor", "admin"])
def update_donation(donation_id):
    donation = query("SELECT * FROM donations WHERE id = %s", (donation_id,), one=True)
    if not donation:
        return fail("Donation not found.", 404)
    if g.current_user["role"] == "donor" and donation["donor_id"] != g.current_user["id"]:
        return fail("You can only edit your own donations.", 403)
    data = get_input()
    try:
        quantity = number(data["quantity"], "Quantity") if data.get("quantity") else float(donation["quantity"])
        deadline = date_value(data["pickup_deadline"], "Pickup deadline") if data.get("pickup_deadline") else donation["pickup_deadline"]
        lat = coordinate(data.get("latitude"), "latitude") if "latitude" in data else donation["latitude"]
        lon = coordinate(data.get("longitude"), "longitude") if "longitude" in data else donation["longitude"]
    except (ValidationError, ValueError) as exc:
        return fail(str(exc), 422)
    if quantity < float(donation["remaining_quantity"]):
        return fail("Quantity cannot be lower than the amount already committed.", 422)
    execute(
            "UPDATE donations SET title = %s, description = %s, quantity = %s, pickup_deadline = %s, "
            "address = %s, latitude = %s, longitude = %s, storage_details = %s, allergen_details = %s, "
            "pickup_instructions = %s WHERE id = %s",
        (
            str(data.get("title") or donation["title"])[:180],
            str(data.get("description") or donation["description"])[:3000],
            quantity, deadline, str(data.get("address") or donation["address"])[:255],
            lat, lon, str(data.get("storage_details") or donation["storage_details"] or "")[:1000],
            str(data.get("allergen_details") or donation["allergen_details"] or "")[:255],
            str(data.get("pickup_instructions") or "")[:1000], donation_id,
        ),
    )
    return ok(message="Donation updated.")


@bp.patch("/donations/<int:donation_id>/status")
@auth_required(["donor", "admin"])
def donation_status(donation_id):
    donation = query("SELECT * FROM donations WHERE id = %s", (donation_id,), one=True)
    if not donation:
        return fail("Donation not found.", 404)
    if g.current_user["role"] == "donor" and donation["donor_id"] != g.current_user["id"]:
        return fail("Not allowed.", 403)
    data = request.get_json(silent=True) or {}
    status = choice(data.get("status"), ("available", "unavailable", "completed"), "status")
    execute("UPDATE donations SET status = %s WHERE id = %s", (status, donation_id))
    return ok(message=f"Donation marked {status}.")
