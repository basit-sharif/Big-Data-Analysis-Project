"""TiDB Cloud connection (MySQL protocol over TLS), shared with the website."""
from __future__ import annotations

import uuid
from urllib.parse import unquote, urlparse

import certifi
import pymysql
from pymysql.cursors import DictCursor

import config

BUILT_IN = {"", "test", "sys", "mysql", "information_schema", "performance_schema", "metrics_schema", "bigdata_project"}


def _parts():
    if not config.DATABASE_URL:
        raise SystemExit("DATABASE_URL is not set. Put it in MileStone-4/website/.env (or worker/.env).")
    u = urlparse(config.DATABASE_URL)
    db = u.path.lstrip("/").lower()
    return u, (config.DATABASE_NAME if db in BUILT_IN else db)


def connect(database: bool = True):
    u, db = _parts()
    local = u.hostname in ("localhost", "127.0.0.1")
    return pymysql.connect(
        host=u.hostname,
        port=u.port or 4000,
        user=unquote(u.username or ""),
        password=unquote(u.password or ""),
        database=db if database else None,
        **({} if local else {"ssl_ca": certifi.where(), "ssl_verify_cert": True, "ssl_verify_identity": True}),
        autocommit=True,
        charset="utf8mb4",
        cursorclass=DictCursor,
        connect_timeout=20,
        read_timeout=60,
        write_timeout=60,
    )


def init_schema():
    """Create the sentify_videos database and its tables (safe to run again)."""
    from pathlib import Path

    _, db = _parts()
    conn = connect(database=False)
    with conn.cursor() as cur:
        cur.execute(f"CREATE DATABASE IF NOT EXISTS `{db}`")
        cur.execute(f"USE `{db}`")
        sql = (Path(__file__).parent / "schema.sql").read_text()
        body = "\n".join(line for line in sql.splitlines() if not line.strip().startswith("--"))
        for stmt in (s.strip() for s in body.split(";")):
            if stmt:
                cur.execute(stmt)
        cur.execute("SHOW TABLES")
        tables = sorted(next(iter(r.values())) for r in cur.fetchall())
    conn.close()
    return db, tables


def new_id() -> str:
    return uuid.uuid4().hex
