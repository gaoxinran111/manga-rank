"""数据清洗 + 落库。

流程：scraper -> processor.upsert_works -> daily_snapshots
日增量 play_delta / like_delta 通过和昨日快照对比计算。
"""
from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Iterable, List

from db import transaction
from scrapers import WorkData


def upsert_works(works: Iterable[WorkData], today: date) -> int:
    """写入 works 主表 + tags + 当日 daily_snapshots，返回处理条数。"""
    works = list(works)
    if not works:
        return 0

    yesterday = today - timedelta(days=1)

    with transaction() as conn:
        cur = conn.cursor(dictionary=True)

        for w in works:
            # --- works 主表 upsert ---
            cur.execute(
                """
                INSERT INTO works (source_id, source_platform, title, cover_url,
                                   category, episode_count, update_status,
                                   first_on_list, last_on_list, published_at)
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                ON DUPLICATE KEY UPDATE
                    title=VALUES(title),
                    cover_url=VALUES(cover_url),
                    category=VALUES(category),
                    episode_count=VALUES(episode_count),
                    update_status=VALUES(update_status),
                    last_on_list=VALUES(last_on_list),
                    published_at=COALESCE(published_at, VALUES(published_at))
                """,
                (
                    w.source_id, w.source_platform, w.title, w.cover_url, w.category,
                    w.episode_count, w.update_status, today, today,
                    w.published_at if w.published_at else datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
                ),
            )

            cur.execute(
                "SELECT id FROM works WHERE source_platform=%s AND source_id=%s",
                (w.source_platform, w.source_id,),
            )
            row = cur.fetchone()
            work_id = row["id"]

            # --- tags ---
            _sync_tags(cur, work_id, w.tags)

            # --- 昨日数据 ---
            cur.execute(
                "SELECT play_count, like_count FROM daily_snapshots "
                "WHERE work_id=%s AND snapshot_date=%s",
                (work_id, yesterday),
            )
            prev = cur.fetchone()
            if prev:
                play_delta = max(w.play_count - prev["play_count"], 0)
                like_delta = max(w.like_count - prev["like_count"], 0)
            else:
                # 第一天入库无昨日快照，使用数据源提供的 play_delta（来自 CSV/接口）
                play_delta = w.play_delta if w.play_delta > 0 else 0
                like_delta = 0

            # --- 当日快照 upsert ---
            cur.execute(
                """
                INSERT INTO daily_snapshots
                    (work_id, snapshot_date, play_count, like_count, play_delta, like_delta)
                VALUES (%s,%s,%s,%s,%s,%s)
                ON DUPLICATE KEY UPDATE
                    play_count=VALUES(play_count),
                    like_count=VALUES(like_count),
                    play_delta=VALUES(play_delta),
                    like_delta=VALUES(like_delta)
                """,
                (work_id, today, w.play_count, w.like_count, max(play_delta, 0), max(like_delta, 0)),
            )

        cur.close()

    return len(works)


def _sync_tags(cur, work_id: int, tags: List[str]) -> None:
    if not tags:
        return
    for name in {t.strip() for t in tags if t and t.strip()}:
        cur.execute("INSERT IGNORE INTO tags (name) VALUES (%s)", (name,))
        cur.execute("SELECT id FROM tags WHERE name=%s", (name,))
        tag = cur.fetchone()
        if tag:
            cur.execute(
                "INSERT IGNORE INTO work_tags (work_id, tag_id) VALUES (%s,%s)",
                (work_id, tag["id"]),
            )
