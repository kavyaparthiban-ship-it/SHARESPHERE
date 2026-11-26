from __future__ import annotations

import json
from datetime import datetime, timedelta
from secrets import token_hex

from flask import Blueprint, g, request
from werkzeug.security import generate_password_hash

from SHARESPHERE.backend.db import execute, fail, ok, query, transaction
from SHARESPHERE.backend.services.auth import (
    auth_required,
    decode_token,
    hash_password,
    make_token,
    verify_password,
)
from SHARESPHERE.backend.services.notifications import notify
from SHARESPHERE.backend.services.validation import (
    ValidationError,
    choice,
    coordinate,
    email as valid_email,
    phone as valid_phone,
    required,
)

bp = Blueprint("auth", __name__)

CATEGORIES = [
    "Cooked Meals", "Fruits", "Vegetables", "Bakery",
    "Packaged Food", "Dairy", "Other",
]


def public_user(user):
    return {
        "id": user["id"],
        "full_name": user["full_name"],
        "email": user["email"],
        "phone": user.get("phone"),
        "role": user["role"],
        "status": user["status"],
        "created_at": user.get("created_at"),
    }


def organization_for(user_id):
    org = query("SELECT * FROM organizations WHERE user_id = %s", (user_id,), one=True)
    if org and isinstance(org.get("needed_categories"), str):
        org["needed_categories"] = json.loads(org["needed_categories"] or "[]")
    return org


def auth_payload(user):
    return {
        "token": make_token(user["id"]),
        "user": public_user(user),
        "organization": organization_for(user["id"]),
    }


@bp.post("/auth/register")
def register():
    data = request.get_json(silent=True) or {}
    try:
        required(data, "full_name", "email", "password", "role", "terms")
        if data["terms"] not in (True, "true", "on", 1, "1"):
            raise ValidationError("Please agree to the terms to continue.")
        role = choice(data["role"], ("donor", "recipient"), "account type")
        mail = valid_email(data["email"])
        if len(str(data["password"])) < 8:
            raise ValidationError("Password must be at least 8 characters long.")
        if query("SELECT id FROM users WHERE email = %s", (mail,), one=True):
            raise ValidationError("An account with this email already exists.")
        lat = coordinate(data.get("latitude"), "latitude")
        lon = coordinate(data.get("longitude"), "longitude")
        org_name = str(data.get("organization_name") or data["full_name"]).strip()
        if role == "recipient":
            required(data, "organization_name", "organization_type", "registration_details", "address")
        categories = data.get("needed_categories") or []
        if isinstance(categories, str):
            categories = [c.strip() for c in categories.split(",") if c.strip()]
        categories = [c for c in categories if c in CATEGORIES]
    except ValidationError as exc:
        return fail(str(exc), 422)

    with transaction() as conn:
        cur = conn.cursor(dictionary=True)
        cur.execute(
            "INSERT INTO users (full_name, email, password_hash, phone, role, status) "
            "VALUES (%s, %s, %s, %s, %s, %s)",
            (
                str(data["full_name"]).strip(), mail, hash_password(str(data["password"])),
                valid_phone(                str(data.get("phone") or "")), role, "active",
            ),
        )
        user_id = cur.lastrowid
        cur.execute(
            "INSERT INTO organizations (user_id, organization_name, organization_type, "
            "registration_details, verification_status, address, latitude, longitude, "
            "capacity_kg, needed_categories) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
            (
                user_id, org_name, str(data.get("organization_type") or "Business"),
                str(data.get("registration_details") or "")[:2000],
                "verified" if role == "donor" else "pending",
                str(data.get("address") or ""), lat, lon,
                float(data.get("capacity_kg") or 100), json.dumps(categories),
            ),
        )
        cur.close()
        if role == "recipient":
            notify(user_id, "Your organization verification is under review.", "verification")
        notify(user_id, "Welcome to ShareSphere. Your account is ready.", "welcome")

    user = query("SELECT * FROM users WHERE id = %s", (user_id,), one=True)
    return ok(auth_payload(user), 201, message="Account created successfully.")


@bp.post("/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    try:
        required(data, "email", "password")
        mail = valid_email(data["email"])
    except ValidationError as exc:
        return fail(str(exc), 422)
    user = query("SELECT * FROM users WHERE email = %s", (mail,), one=True)
    if not user or not verify_password(user["password_hash"], str(data["password"])):
        return fail("Invalid email or password.", 401)
    if user["status"] != "active":
        return fail("This account is not active. Please contact an administrator.", 403)
    return ok(auth_payload(user), message="Welcome back.")


@bp.get("/auth/me")
@auth_required()
def me():
    return ok({
        "user": public_user(g.current_user),
        "organization": organization_for(g.current_user["id"]),
    })


@bp.post("/auth/forgot-password")
def forgot_password():
    data = request.get_json(silent=True) or {}
    try:
        required(data, "email")
        mail = valid_email(data["email"])
    except ValidationError as exc:
        return fail(str(exc), 422)
    user = query("SELECT id FROM users WHERE email = %s", (mail,), one=True)
    if not user:
        return ok(message="If this email exists, a reset code has been generated.")
    code = token_hex(3).upper()
    execute(
        "INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (%s,%s,%s)",
        (user["id"], generate_password_hash(code), datetime.now() + timedelta(hours=2)),
    )
    return ok(
        message="Password reset code generated.",
        dev_code=code,
        demo_mode=True,
        note="Email delivery is not configured in this environment. Use the code shown here to reset your password.",
    )


@bp.post("/auth/reset-password")
def reset_password():
    data = request.get_json(silent=True) or {}
    try:
        required(data, "email", "code", "password")
        mail = valid_email(data["email"])
        if len(str(data["password"])) < 8:
            raise ValidationError("Password must be at least 8 characters long.")
    except ValidationError as exc:
        return fail(str(exc), 422)
    user = query("SELECT id FROM users WHERE email = %s", (mail,), one=True)
    if not user:
        return fail("Invalid or expired reset code.", 400)
    reset = query(
        "SELECT * FROM password_resets WHERE user_id = %s AND used = 0 AND expires_at > NOW() "
        "ORDER BY id DESC LIMIT 1",
        (user["id"],), one=True,
    )
    if not reset or not verify_password(reset["token_hash"], str(data["code"]).strip()):
        return fail("Invalid or expired reset code.", 400)
    with transaction() as conn:
        cur = conn.cursor(dictionary=True)
        cur.execute("UPDATE users SET password_hash = %s WHERE id = %s", (hash_password(str(data["password"])), user["id"]))
        cur.execute("UPDATE password_resets SET used = 1 WHERE id = %s", (reset["id"],))
        cur.close()
    return ok(message="Password updated. You can sign in now.")


@bp.get("/profile")
@auth_required()
def profile():
    counts = query(
        "SELECT (SELECT COUNT(*) FROM donations WHERE donor_id = %s) AS donations, "
        "(SELECT COUNT(*) FROM donation_requests WHERE recipient_id = %s) AS requests",
        (g.current_user["id"], g.current_user["id"]), one=True,
    )
    return ok({
        "user": public_user(g.current_user),
        "organization": organization_for(g.current_user["id"]),
        "counts": counts,
    })


@bp.put("/profile")
@auth_required()
def update_profile():
    data = request.get_json(silent=True) or {}
    user = g.current_user
    try:
        required(data, "full_name")
        lat = coordinate(data.get("latitude"), "latitude")
        lon = coordinate(data.get("longitude"), "longitude")
    except ValidationError as exc:
        return fail(str(exc), 422)
    categories = data.get("needed_categories") or []
    if isinstance(categories, str):
        categories = [c.strip() for c in categories.split(",") if c.strip()]
    with transaction() as conn:
        cur = conn.cursor(dictionary=True)
        cur.execute("UPDATE users SET full_name = %s, phone = %s WHERE id = %s", (
            str(data["full_name"]).strip(), valid_phone(str(data.get("phone") or "")), user["id"],
        ))
        org = organization_for(user["id"])
        if org:
            cur.execute(
                "UPDATE organizations SET organization_name = %s, organization_type = %s, address = %s, "
                "latitude = %s, longitude = %s, capacity_kg = %s, needed_categories = %s WHERE id = %s",
                (
                    str(data.get("organization_name") or org["organization_name"]),
                    str(data.get("organization_type") or org["organization_type"]),
                    str(data.get("address") or ""), lat, lon,
                    float(data.get("capacity_kg") or org["capacity_kg"] or 100),
                    json.dumps([c for c in categories if c in CATEGORIES]), org["id"],
                ),
            )
        cur.close()
    return ok(message="Profile updated.")
