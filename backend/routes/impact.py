from __future__ import annotations

from flask import Blueprint

from SHARESPHERE.backend.db import ok, query

bp = Blueprint("impact", __name__)

METHODOLOGY = {
    "waste_diverted": "1 kg of redistributed food counts as 1 kg diverted from waste. No speculative environmental multipliers are applied.",
    "meals": "Estimated meals = redistributed food recorded in kg ÷ 0.5 kg per meal. This is a planning assumption, not a measured outcome.",
    "totals": "All figures are calculated from donation, request, pickup and impact-record rows in the database.",
    "locations": "Geographic distribution uses only coordinates supplied by donors; demo records are labelled.",
}


@bp.get("/impact")
def impact():
    totals = query(
        "SELECT "
        "(SELECT COUNT(*) FROM donations) AS total_donations, "
        "(SELECT COUNT(*) FROM donations WHERE status = 'available') AS active_donations, "
        "(SELECT COUNT(*) FROM donation_requests WHERE status = 'accepted') AS requests_accepted, "
        "(SELECT COUNT(*) FROM pickups WHERE pickup_status = 'completed') AS completed_pickups, "
        "(SELECT COUNT(DISTINCT donor_id) FROM donations) AS active_donors, "
        "(SELECT COUNT(*) FROM users u JOIN organizations o ON o.user_id = u.id "
        " WHERE u.role = 'recipient' AND o.verification_status = 'verified') AS partner_ngos, "
        "(SELECT COALESCE(SUM(quantity_redistributed),0) FROM impact_records WHERE unit = 'kg') AS kg_redistributed, "
        "(SELECT COALESCE(SUM(quantity_redistributed),0) FROM impact_records WHERE unit = 'meals') AS meals_redistributed, "
        "(SELECT COALESCE(SUM(quantity_redistributed),0) FROM impact_records WHERE unit = 'packets') AS packets_redistributed, "
        "(SELECT COALESCE(SUM(quantity_redistributed),0) FROM impact_records WHERE unit = 'boxes') AS boxes_redistributed, "
        "(SELECT COUNT(*) FROM donations WHERE is_demo = 1) AS demo_donations",
        one=True,
    )
    kg = float(totals["kg_redistributed"] or 0)
    meals = float(totals["meals_redistributed"] or 0)
    totals["estimated_meals"] = int(round(kg / 0.5 + meals))
    totals["waste_diverted_kg"] = round(kg, 1)

    monthly = query(
        "SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS donations "
        "FROM donations WHERE created_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH) "
        "GROUP BY DATE_FORMAT(created_at, '%Y-%m') ORDER BY month"
    )
    completions = query(
        "SELECT DATE_FORMAT(completed_at, '%Y-%m') AS month, COUNT(*) AS completed "
        "FROM impact_records WHERE completed_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH) "
        "GROUP BY DATE_FORMAT(completed_at, '%Y-%m') ORDER BY month"
    )
    by_month = {row["month"]: {"month": row["month"], "donations": row["donations"], "completed": 0} for row in monthly}
    for row in completions:
        by_month.setdefault(row["month"], {"month": row["month"], "donations": 0, "completed": 0})["completed"] = row["completed"]

    categories = query(
        "SELECT category, COUNT(*) AS count, SUM(remaining_quantity) AS available_quantity "
        "FROM donations GROUP BY category ORDER BY count DESC"
    )
    geography = query(
        "SELECT ROUND(latitude, 1) AS lat, ROUND(longitude, 1) AS lon, COUNT(*) AS count, "
        "SUM(is_demo) AS demo_count FROM donations "
        "WHERE latitude IS NOT NULL AND longitude IS NOT NULL "
        "GROUP BY ROUND(latitude, 1), ROUND(longitude, 1) ORDER BY count DESC"
    )
    return ok(
        {
            "totals": totals,
            "monthly": list(by_month.values()),
            "categories": categories,
            "geography": geography,
            "methodology": METHODOLOGY,
        },
        demo_data=(totals["demo_donations"] or 0) > 0,
    )
