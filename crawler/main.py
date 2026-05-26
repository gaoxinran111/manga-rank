"""SCF 入口 + 本地 CLI。

腾讯云定时触发器：handler(event, context) -> dict
本地直接 `python main.py` 也可手动跑一次完整流水线。
"""
from __future__ import annotations

import time
import traceback
from datetime import date

from db import transaction
from processor import upsert_works
from rank_engine import RankEngine
from scrapers import HongguoScraper, DouyinScraper


def run_pipeline(today: date | None = None, platform: str = 'hongguo') -> dict:
    today = today or date.today()
    started = time.time()
    status = "success"
    message = ""
    item_count = 0

    try:
        if platform == 'douyin':
            scraper = DouyinScraper()
        else:
            scraper = HongguoScraper()
        works = scraper.scrape_rankings()
        item_count = upsert_works(works, today)
        RankEngine().recalculate(today)
    except Exception as e:  # noqa: BLE001
        status = "failed"
        message = f"{e}\n{traceback.format_exc()}"
        print(f"[pipeline] 失败: {e}")
    finally:
        duration_ms = int((time.time() - started) * 1000)
        _log_run(today, platform, status, item_count, duration_ms, message)

    return {
        "date": str(today),
        "status": status,
        "item_count": item_count,
        "duration_ms": duration_ms,
    }


def _log_run(run_date: date, platform: str, status: str, item_count: int, duration_ms: int, message: str) -> None:
    try:
        with transaction() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO crawl_logs (run_date, platform, status, item_count, duration_ms, message)
                VALUES (%s,%s,%s,%s,%s,%s)
                """,
                (run_date, platform, status, item_count, duration_ms, message[:65000] if message else None),
            )
            cur.close()
    except Exception as e:  # noqa: BLE001
        print(f"crawl_logs 写入失败: {e}")


def handler(event=None, context=None):
    """腾讯云 SCF 定时触发入口。"""
    return run_pipeline()


if __name__ == "__main__":
    print(run_pipeline())
