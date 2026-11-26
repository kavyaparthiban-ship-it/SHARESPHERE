from __future__ import annotations

import json
import math
from datetime import datetime

from SHARESPHERE.backend.db import query

CATEGORY_WEIGHT = 26
DISTANCE_WEIGHT = 26
URGENCY_WEIGHT = 22
QUANTITY_WEIGHT = 16
CAPACITY_WEIGHT = 10
EARTH_KM = 6371.0


def haversine(lat1, lon1, lat2, lon2):
    if None in (lat1, lon1, lat2, lon2):
        return None
    p1, p2 = math.radians(float(lat1)), math.radians(float(lat2))
    dp = math.radians(float(lat2) - float(lat1))
    dl = math.radians(float(lon2) - float(lon1))
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * EARTH_KM * math.asin(math.sqrt(a))


def score_donation(donation, recipient, now=None) -> dict:
    now = now or datetime.now()
    reasons = []
    score = 0

    distance = haversine(
        recipient.get("latitude"), recipient.get("longitude"),
        donation["latitude"], donation["longitude"],
    )
    if distance is not None:
        score += round(DISTANCE_WEIGHT * max(0, 1 - distance / 25), 1)
        if distance <= 10:
            reasons.append("nearby")
        if distance <= 25:
            reasons.append("within your local area")

    categories = recipient.get("needed_categories") or []
    if donation["category"] in categories:
        score += CATEGORY_WEIGHT
        reasons.append("matches a category your organization needs")

    deadline = donation["pickup_deadline"]
    if isinstance(deadline, str):
        deadline = datetime.fromisoformat(deadline)
    hours_left = (deadline - now).total_seconds() / 3600
    if hours_left <= 24:
        score += URGENCY_WEIGHT
        reasons.append("available for pickup soon")
    elif hours_left <= 72:
        score += round(URGENCY_WEIGHT * 0.5, 1)
        reasons.append("pickup window is approaching")

    capacity = float(recipient.get("capacity_kg") or 0)
    remaining = float(donation["remaining_quantity"])
    if capacity and remaining <= capacity:
        score += CAPACITY_WEIGHT
        reasons.append("fits your stated capacity")
    elif capacity:
        score += round(CAPACITY_WEIGHT * max(0, capacity / remaining), 1)

    wanted = recipient.get("wanted_quantity")
    if wanted:
        score += round(QUANTITY_WEIGHT * max(0, 1 - abs(float(wanted) - remaining) / max(float(wanted), remaining)), 1)
        reasons.append("quantity is close to what you requested")

    if not reasons:
        reasons.append("currently available in your area")

    return {
        "score": min(100, round(score, 1)),
        "distance_km": round(distance, 1) if distance is not None else None,
        "reasons": reasons,
        "explanation": "Recommended because it is " + ", ".join(reasons[:3]) + ".",
    }


def recipient_profile(user_id: int) -> dict:
    row = query(
        "SELECT o.* FROM organizations o WHERE o.user_id = %s",
        (user_id,), one=True,
    ) or {}
    row.setdefault("latitude", None)
    row.setdefault("longitude", None)
    row.setdefault("capacity_kg", None)
    row.setdefault("needed_categories", [])
    if isinstance(row["needed_categories"], str):
        row["needed_categories"] = json.loads(row["needed_categories"] or "[]")
    return row
