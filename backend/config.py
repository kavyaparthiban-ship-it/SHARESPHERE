from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")


def _int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except (TypeError, ValueError):
        return default


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "change-this-secret")
    DB_HOST = os.getenv("DB_HOST", "127.0.0.1")
    DB_PORT = _int("DB_PORT", 3306)
    DB_NAME = os.getenv("DB_NAME", "sharesphere")
    DB_USER = os.getenv("DB_USER", "sharesphere")
    DB_PASSWORD = os.getenv("DB_PASSWORD", "")
    UPLOAD_FOLDER = ROOT / os.getenv("UPLOAD_FOLDER", "backend/uploads")
    MAX_UPLOAD_MB = _int("MAX_UPLOAD_MB", 5)
    CORS_ORIGIN = os.getenv("CORS_ORIGIN", "http://localhost:5173")
    MYSQL_ROOT_USER = os.getenv("MYSQL_ROOT_USER", "root")
    MYSQL_ROOT_PASSWORD = os.getenv("MYSQL_ROOT_PASSWORD", "")
