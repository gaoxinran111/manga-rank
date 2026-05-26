"""从 CSV / JSON 导入红果作品数据并生成日榜。

适用于暂时拿不到稳定接口时：
1. 从合法来源导出或人工整理红果数据
2. 保存为 data/hongguo_import.csv 或 .json
3. 运行 python crawler/import_file.py data/hongguo_import.csv
"""
from __future__ import annotations

import csv
import json
import sys
from dataclasses import asdict
from datetime import date
from pathlib import Path
from typing import Iterable

sys.path.insert(0, str(Path(__file__).resolve().parent))

from processor import upsert_works  # noqa: E402
from rank_engine import RankEngine  # noqa: E402
from scrapers import WorkData  # noqa: E402


def _to_int(value: object, default: int = 0) -> int:
    if value in (None, ""):
        return default
    text = str(value).strip().lower().replace(",", "")
    multiplier = 1
    if text.endswith("w") or text.endswith("万"):
        multiplier = 10_000
        text = text[:-1]
    try:
        return int(float(text) * multiplier)
    except ValueError:
        return default


def _normalize_category(value: object) -> str:
    """归一化为 ai / 2d / 3d；旧的 real 一律降级为 2d 兜底（导入侧再不会落 real）。"""
    text = str(value or "2d").strip().lower()
    if text in {"ai", "ai剧", "ai短剧", "ai仿真", "ai仿真人", "虚拟人", "ai剧场"}:
        return "ai"
    if text in {"3d", "三维", "cg", "3d动画", "3d动漫"}:
        return "3d"
    if text in {"2d", "二次元", "动漫", "漫剧", "番剧", "国漫"}:
        return "2d"
    # real / 真人 / 未知 → 一律落到 2d，避免污染 ENUM
    return "2d"


def _split_tags(value: object) -> list[str]:
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    text = str(value or "")
    for sep in ("|", "，", "、", ";"):
        text = text.replace(sep, ",")
    return [item.strip() for item in text.split(",") if item.strip()]


def _row_to_work(row: dict, index: int) -> WorkData:
    title = str(row.get("title") or row.get("标题") or "").strip()
    if not title:
        raise ValueError(f"第 {index} 行缺少 title/标题")

    source_id = str(row.get("source_id") or row.get("来源ID") or row.get("id") or f"import_{index}").strip()
    return WorkData(
        title=title,
        cover_url=str(row.get("cover_url") or row.get("封面") or "").strip(),
        source_id=source_id,
        category=_normalize_category(row.get("category") or row.get("分类")),
        tags=_split_tags(row.get("tags") or row.get("标签")),
        play_count=_to_int(row.get("play_count") or row.get("播放")),
        like_count=_to_int(row.get("like_count") or row.get("点赞")),
        episode_count=_to_int(row.get("episode_count") or row.get("集数")),
        update_status=str(row.get("update_status") or row.get("状态") or "连载中").strip(),
        play_delta=_to_int(row.get("play_delta") or row.get("日增播放")),
    )


def load_works(path: Path) -> list[WorkData]:
    if not path.exists():
        raise FileNotFoundError(path)

    if path.suffix.lower() == ".json":
        data = json.loads(path.read_text(encoding="utf-8"))
        rows: Iterable[dict] = data["items"] if isinstance(data, dict) and "items" in data else data
        return [_row_to_work(row, index) for index, row in enumerate(rows, start=1)]

    if path.suffix.lower() == ".csv":
        with path.open("r", encoding="utf-8-sig", newline="") as f:
            rows = list(csv.DictReader(f))
        return [_row_to_work(row, index) for index, row in enumerate(rows, start=1)]

    raise ValueError("只支持 .csv 或 .json")


def import_file(path: Path, today: date | None = None) -> dict:
    today = today or date.today()
    works = load_works(path)
    local_path = write_local_rank_json(works, today)

    try:
        count = upsert_works(works, today)
        ranked = RankEngine().recalculate(today)
        return {
            "date": str(today),
            "mode": "mysql",
            "imported": count,
            "ranked": ranked,
            "local_json": str(local_path),
        }
    except Exception as e:  # noqa: BLE001
        return {
            "date": str(today),
            "mode": "file_only",
            "imported": len(works),
            "ranked": len(works),
            "local_json": str(local_path),
            "warning": f"MySQL 不可用，已改为本地 JSON 模式: {e}",
        }


def write_local_rank_json(works: list[WorkData], today: date) -> Path:
    """写给后端 fallback 读取的本地 JSON，适合无 MySQL 环境。"""
    project_root = Path(__file__).resolve().parents[1]
    output = project_root / "data" / "imported_rank.json"
    output.parent.mkdir(parents=True, exist_ok=True)

    scored = []
    for work in works:
        # 综合分：播放量40% + 互动率30% + 集数体量15% + 日增热度15%
        play_norm = min(work.play_count / 10_000_000, 1) * 40
        engage_norm = min(work.like_count / max(work.play_count, 1) / 0.06, 1) * 30
        ep_norm = min(work.episode_count / 80, 1) * 15
        delta_norm = min(work.play_delta / 500_000, 1) * 15 if work.play_delta > 0 else 0
        score = min(100, round(play_norm + engage_norm + ep_norm + delta_norm, 1))
        scored.append((score, work))

    scored.sort(key=lambda item: item[0], reverse=True)

    items = []
    for rank, (score, work) in enumerate(scored, start=1):
        item = asdict(work)
        item.update({
            "id": rank,
            "rank": rank,
            "author": "红果导入",
            "content": f"{work.title}，来自本地导入数据。",
            "score": score,
            "collect_count": 0,
            "comment_count": 0,
            "play_delta": work.play_delta,
            "consecutive_days": max(1, int(work.play_delta / 50_000)),
            "total_days": max(1, int(work.play_delta / 30_000)),
            "last_on_list": str(today),
        })
        items.append(item)

    output.write_text(json.dumps({
        "date": str(today),
        "source": "local_import",
        "items": items,
    }, ensure_ascii=False, indent=2), encoding="utf-8")

    return output


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("用法: python crawler/import_file.py data/hongguo_import.csv", file=sys.stderr)
        sys.exit(2)

    result = import_file(Path(sys.argv[1]))
    print(json.dumps(result, ensure_ascii=False, indent=2))
