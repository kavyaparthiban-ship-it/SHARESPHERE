from __future__ import annotations

import re
from datetime import datetime

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")
PHONE_RE = re.compile(r"^[0-9+()\-\s]{7,20}$")


class ValidationError(Exception):
    pass


def required(data: dict, *fields: str) -> None:
    missing = [field for field in fields if not str(data.get(field, "")).strip()]
    if missing:
        raise ValidationError("Please provide: " + ", ".join(missing.replace("_", " ") for missing in missing))


def email(value: str) -> str:
    value = value.strip().lower()
    if not EMAIL_RE.match(value):
        raise ValidationError("Enter a valid email address.")
    return value


def phone(value: str) -> str:
    value = value.strip()
    if value and not PHONE_RE.match(value):
        raise ValidationError("Enter a valid phone number.")
    return value


def number(value, label: str, minimum: float = 0.01) -> float:
    try:
        result = float(value)
    except (TypeError, ValueError):
        raise ValidationError(f"{label} must be a number.")
    if result < minimum:
        raise ValidationError(f"{label} must be at least {minimum:g}.")
    return round(result, 2)


def coordinate(value, label: str):
    if value in (None, ""):
        return None
    result = number(value, label, -180.0)
    if result > 180:
        raise ValidationError(f"{label} is out of range.")
    return round(result, 7)


def date_value(value, label: str) -> datetime:
    if not value:
        raise ValidationError(f"{label} is required.")
    text = str(value).strip().replace("Z", "")
    try:
        return datetime.fromisoformat(text)
    except ValueError:
        raise ValidationError(f"{label} must be a valid date and time.")


def choice(value, options, label: str) -> str:
    if value not in options:
        raise ValidationError(f"Choose a valid {label}.")
    return value
