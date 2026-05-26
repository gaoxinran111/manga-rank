"""每日榜单重算引擎。

综合分构成：
- 播放热度    40%（play_delta 归一）
- 互动率      25%（like_count / play_count）
- 7 日增长率  20%（对比 7 日前快照）
- 在榜稳定性  15%（连续在榜天数）

写入：
- 更新 works.current_rank / current_score / consecutive_days / last_on_list
- rank_history 同时写入分类榜 + category='all' 总榜
- 当日未上榜作品 consecutive_days 归零
"""
from __future__ import annotations

from datetime import date, timedelta
from typing import Dict, List, Tuple

from db import transaction


CATEGORIES = ("ai", "2d", "3d")


class RankEngine:
    def recalculate(self, today: date | None = None) -> int:
        today = today or date.today()
        with transaction() as conn:
            cur = conn.cursor(dictionary=True)

            cur.execute(
                """
                SELECT w.id, w.category, w.consecutive_days,
                       s.play_count, s.like_count, s.play_delta
                FROM works w
                JOIN daily_snapshots s ON s.work_id = w.id
                WHERE s.snapshot_date = %s
                """,
                (today,),
            )
            works = cur.fetchall()

            scored: List[Tuple[int, str, float]] = []
            for w in works:
                score = self._calc_score(w, cur, today)
                scored.append((w["id"], w["category"], score))

            scored.sort(key=lambda x: x[2], reverse=True)

            self._write_works_and_history(cur, scored, today)

            cur.close()

        print(f"[rank] 榜单重算完成: {len(scored)} 部作品上榜 ({today})")
        return len(scored)

    # ------------------------------------------------------------
    def _calc_score(self, w: Dict, cur, today: date) -> float:
        # 播放热度
        play_score = min(w["play_delta"] / 500_000, 1.0) * 40

        # 互动率
        if w["play_count"] > 0:
            engage_rate = w["like_count"] / w["play_count"]
            engage_score = min(engage_rate / 0.05, 1.0) * 25
        else:
            engage_score = 0.0

        # 7 日增长
        cur.execute(
            "SELECT play_count FROM daily_snapshots "
            "WHERE work_id=%s AND snapshot_date=%s",
            (w["id"], today - timedelta(days=7)),
        )
        prev = cur.fetchone()
        if prev and prev["play_count"] > 0:
            growth = (w["play_count"] - prev["play_count"]) / prev["play_count"]
            growth_score = min(max(growth, 0), 2.0) / 2.0 * 20
        else:
            growth_score = 10.0  # 新作品冷启动给中间分

        # 在榜稳定性
        stability = min(w["consecutive_days"] / 30, 1.0) * 15

        return round(play_score + engage_score + growth_score + stability, 2)

    def _write_works_and_history(
        self, cur, scored: List[Tuple[int, str, float]], today: date,
    ) -> None:
        # 1. 总榜 rank_history (category='all') + works 更新
        for rank, (work_id, _cat, score) in enumerate(scored, 1):
            cur.execute(
                """
                UPDATE works SET
                    current_rank = %s,
                    current_score = %s,
                    last_on_list = %s,
                    first_on_list = COALESCE(first_on_list, %s),
                    consecutive_days = consecutive_days + 1,
                    total_days = total_days + 1
                WHERE id = %s
                """,
                (rank, score, today, today, work_id),
            )
            cur.execute(
                """
                INSERT INTO rank_history (rank_date, category, rank_position, work_id, score)
                VALUES (%s,'all',%s,%s,%s)
                ON DUPLICATE KEY UPDATE work_id=VALUES(work_id), score=VALUES(score)
                """,
                (today, rank, work_id, score),
            )

        # 2. 分类榜 rank_history
        for cat in CATEGORIES:
            cat_items = [item for item in scored if item[1] == cat]
            for rank, (work_id, _cat, score) in enumerate(cat_items, 1):
                cur.execute(
                    """
                    INSERT INTO rank_history (rank_date, category, rank_position, work_id, score)
                    VALUES (%s,%s,%s,%s,%s)
                    ON DUPLICATE KEY UPDATE work_id=VALUES(work_id), score=VALUES(score)
                    """,
                    (today, cat, rank, work_id, score),
                )

        # 3. 未上榜作品归零连续天数
        on_list_ids = [item[0] for item in scored]
        if on_list_ids:
            placeholders = ",".join(["%s"] * len(on_list_ids))
            cur.execute(
                f"UPDATE works SET consecutive_days=0, current_rank=NULL "
                f"WHERE id NOT IN ({placeholders})",
                on_list_ids,
            )
        else:
            cur.execute("UPDATE works SET consecutive_days=0, current_rank=NULL")
