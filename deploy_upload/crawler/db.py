"""数据库连接工具：爬虫与榜单引擎共用。"""
from __future__ import annotations

import os
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

import mysql.connector
from mysql.connector.connection import MySQLConnection
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
load_dotenv()


def get_connection() -> MySQLConnection:
    """读取环境变量创建一次性连接。SCF 函数内单次执行用即可。"""
    return mysql.connector.connect(
        host=os.environ.get("DB_HOST", "127.0.0.1"),
        port=int(os.environ.get("DB_PORT", "3306")),
        user=os.environ.get("DB_USER", "root"),
        password=os.environ.get("DB_PASS", ""),
        database=os.environ.get("DB_NAME", "manga_rank"),
        charset="utf8mb4",
        autocommit=False,
    )


@contextmanager
def transaction() -> Iterator[MySQLConnection]:
    """with transaction() as conn: ... 自动 commit / rollback。"""
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
