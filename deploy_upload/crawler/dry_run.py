"""只抓取并打印红果数据，不写数据库。

用法：
    python crawler/dry_run.py

需要先在 .env 里配置 HONGGUO_BASE_URL / HONGGUO_ENDPOINTS。
"""
from __future__ import annotations

import json
import sys
from dataclasses import asdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from scrapers import HongguoScraper  # noqa: E402


def main() -> None:
    scraper = HongguoScraper()
    works = scraper.scrape_rankings()
    print(f"抓取到 {len(works)} 条作品")
    print(json.dumps([asdict(work) for work in works[:10]], ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
