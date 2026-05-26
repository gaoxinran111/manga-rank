"""向本地 MySQL 充入 mock 数据，便于联调前后端。

用法（在项目根或 crawler/ 目录都可以）：
    python crawler/seed_mock.py

会清空 works/tags/work_tags/daily_snapshots/rank_history 后写入：
- 12 条作品（ai/2d/3d 分布）
- 最近 7 天的 daily_snapshots
- 今天 + 昨天的 rank_history（含 'all' 总榜与三个分类榜）
"""
from __future__ import annotations

import os
import random
import sys
from datetime import date, timedelta
from pathlib import Path

# 让脚本可在项目根目录直接运行
sys.path.insert(0, str(Path(__file__).resolve().parent))

from db import transaction  # noqa: E402

random.seed(42)

CATEGORIES = ["ai", "2d", "3d"]
TAG_POOL = ["都市", "古风", "悬疑", "甜宠", "热血", "搞笑", "校园", "奇幻", "重生", "战斗"]

MOCK_TITLES = [
    ("AI女主播的逆袭人生", "ai"),
    ("虚拟人总裁的秘密妻", "ai"),
    ("AI剧场·重生之门", "ai"),
    ("AI仿真·末世狂想曲", "ai"),
    ("斗破苍穹·龙吟", "2d"),
    ("少年歌行·暗河传", "2d"),
    ("画江湖之不良人", "2d"),
    ("仙逆·凡人路", "2d"),
    ("元龙·万古云霄", "3d"),
    ("吞噬星空·永恒", "3d"),
    ("武庚纪·封神战", "3d"),
    ("斗罗大陆·终极", "3d"),
]


def _rand_tags(k: int = 3) -> list[str]:
    return random.sample(TAG_POOL, k=k)


def seed() -> None:
    today = date.today()
    days = [today - timedelta(days=i) for i in range(6, -1, -1)]  # 7 天，升序

    with transaction() as conn:
        cur = conn.cursor()
        print("==> 清空旧数据")
        # 顺序：先关联表再主表
        for tbl in ("rank_history", "daily_snapshots", "work_tags", "works", "tags", "crawl_logs"):
            cur.execute(f"DELETE FROM {tbl}")

        print("==> 写入 tags")
        for name in TAG_POOL:
            cur.execute("INSERT INTO tags (name) VALUES (%s)", (name,))
        cur.execute("SELECT id, name FROM tags")
        tag_id = {n: i for i, n in cur.fetchall()}

        print("==> 写入 works + work_tags")
        work_ids: list[int] = []
        for idx, (title, cat) in enumerate(MOCK_TITLES, start=1):
            cur.execute(
                """
                INSERT INTO works
                    (source_id, source_platform, title, cover_url, category,
                     episode_count, update_status, first_on_list, last_on_list,
                     consecutive_days, total_days, current_rank, current_score)
                VALUES (%s,'hongguo',%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                """,
                (
                    f"mock_{idx:03d}",
                    title,
                    f"https://picsum.photos/seed/{idx}/300/400",
                    cat,
                    random.randint(20, 80),
                    random.choice(["连载中", "已完结"]),
                    today - timedelta(days=random.randint(7, 30)),
                    today,
                    random.randint(1, 7),
                    random.randint(7, 30),
                    idx,
                    round(random.uniform(60, 95), 2),
                ),
            )
            wid = cur.lastrowid
            work_ids.append(wid)
            for t in _rand_tags():
                cur.execute(
                    "INSERT INTO work_tags (work_id, tag_id) VALUES (%s,%s)",
                    (wid, tag_id[t]),
                )

        print("==> 写入 daily_snapshots（最近 7 天）")
        for wid in work_ids:
            base_play = random.randint(500_000, 5_000_000)
            base_like = random.randint(20_000, 200_000)
            for d in days:
                growth = random.uniform(0.02, 0.15)
                base_play = int(base_play * (1 + growth))
                base_like = int(base_like * (1 + growth * 0.6))
                cur.execute(
                    """
                    INSERT INTO daily_snapshots
                        (work_id, snapshot_date, rank_position, score,
                         play_count, like_count, play_delta, like_delta)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s)
                    """,
                    (
                        wid,
                        d,
                        random.randint(1, 12),
                        round(random.uniform(50, 95), 2),
                        base_play,
                        base_like,
                        int(base_play * growth),
                        int(base_like * growth * 0.6),
                    ),
                )

        print("==> 写入 rank_history（昨天 + 今天，含 'all' 总榜与分类榜）")
        # 取每个作品的当前分用于排序
        cur.execute("SELECT id, category, current_score FROM works")
        rows = cur.fetchall()  # [(wid, cat, score), ...]

        for d in (today - timedelta(days=1), today):
            # 总榜
            ordered = sorted(rows, key=lambda r: r[2], reverse=True)
            for pos, (wid, _cat, score) in enumerate(ordered, start=1):
                cur.execute(
                    """INSERT INTO rank_history
                       (rank_date, category, rank_position, work_id, score)
                       VALUES (%s,'all',%s,%s,%s)""",
                    (d, pos, wid, score),
                )
            # 分类榜
            for cat in CATEGORIES:
                sub = sorted(
                    [r for r in rows if r[1] == cat],
                    key=lambda r: r[2],
                    reverse=True,
                )
                for pos, (wid, _c, score) in enumerate(sub, start=1):
                    cur.execute(
                        """INSERT INTO rank_history
                           (rank_date, category, rank_position, work_id, score)
                           VALUES (%s,%s,%s,%s,%s)""",
                        (d, cat, pos, wid, score),
                    )

        print("==> 写入 crawl_logs")
        cur.execute(
            """INSERT INTO crawl_logs
               (run_date, platform, status, item_count, duration_ms, message)
               VALUES (%s,'hongguo','success',%s,%s,%s)""",
            (today, len(MOCK_TITLES), 1234, "seed_mock"),
        )

    print(f"[seed] 完成: works={len(work_ids)}, days={len(days)}")


if __name__ == "__main__":
    try:
        seed()
    except Exception as e:
        print(f"[seed] 失败: {e}", file=sys.stderr)
        sys.exit(1)
