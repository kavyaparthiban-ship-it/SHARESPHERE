from __future__ import annotations

from datetime import datetime, timedelta, timezone
from functools import wraps

from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from werkzeug.security import check_password_hash, generate_password_hash

from SHARESPHERE.backend.db import fail, query


def hash_password(password: str) -> str:
    return generate_password_hash(password, method="pbkdf2:sha256:260000")


def verify_password(password_hash: str, password: str) -> bool:
    return check_password_hash(password_hash, password)


def _serializer():
    from flask import current_app

    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="sharesphere-auth")


def make_token(user_id: int) -> str:
    return _serializer().dumps({"uid": user_id})


def decode_token(token: str) -> int | None:
    try:
        data = _serializer().loads(token, max_age=7 * 24 * 3600)
    except (BadSignature, SignatureExpired):
        return None
    return data.get("uid") if isinstance(data, dict) else None


def auth_required(roles=None):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            from flask import g, request

            header = request.headers.get("Authorization", "")
            token = header[7:].strip() if header.startswith("Bearer ") else ""
            user_id = decode_token(token) if token else None
            user = None
            if user_id:
                user = query(
                    "SELECT id, full_name, email, phone, role, status, created_at FROM users WHERE id = %s",
                    (user_id,),
                    one=True,
                )
            if not user:
                return fail("Please sign in to continue.", 401)
            if user["status"] != "active":
                return fail("This account is not active.", 403)
            if roles and user["role"] not in roles:
                return fail("You do not have access to this resource.", 403)
            g.current_user = user
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def token_expiry() -> datetime:
    return datetime.now(timezone.utc) + timedelta(hours=2)
