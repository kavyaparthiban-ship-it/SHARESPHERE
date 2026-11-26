from __future__ import annotations

from contextlib import contextmanager
from decimal import Decimal
from datetime import date, datetime

import mysql.connector
from flask import current_app, g, jsonify
from mysql.connector import pooling

_pool: pooling.MySQLConnectionPool | None = None


def init_pool(app) -> None:
    global _pool
    cfg = app.config
    _pool = pooling.MySQLConnectionPool(
        pool_name="sharesphere",
        pool_size=8,
        host=cfg["DB_HOST"],
        port=cfg["DB_PORT"],
        database=cfg["DB_NAME"],
        user=cfg["DB_USER"],
        password=cfg["DB_PASSWORD"],
        charset="utf8mb4",
        autocommit=True,
    )


def get_db():
    if "db" not in g:
        g.db = _pool.get_connection()
    return g.db


def close_db(_exc=None) -> None:
    conn = g.pop("db", None)
    if conn is not None:
        conn.close()


@contextmanager
def transaction():
    conn = get_db()
    conn.autocommit = False
    try:
        conn.start_transaction()
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.autocommit = True


def query(sql: str, params=(), *, one: bool = False):
    cur = get_db().cursor(dictionary=True)
    try:
        cur.execute(sql, params)
        return cur.fetchone() if one else cur.fetchall()
    finally:
        cur.close()


def execute(sql: str, params=()) -> int:
    cur = get_db().cursor(dictionary=True)
    try:
        cur.execute(sql, params)
        return cur.lastrowid or cur.rowcount
    finally:
        cur.close()


def clean(value):
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, bytes):
        return value.decode("utf-8", "ignore")
    return value


def serialize(row):
    if isinstance(row, list):
        return [serialize(item) for item in row]
    if isinstance(row, dict):
        return {key: clean(value) for key, value in row.items()}
    return clean(row)


def ok(data=None, status=200, **extra):
    payload = {"success": True}
    if data is not None:
        payload["data"] = serialize(data)
    payload.update(extra)
    return jsonify(payload), status


def fail(message: str, status=400, **extra):
    payload = {"success": False, "error": message}
    payload.update(extra)
    return jsonify(payload), status
