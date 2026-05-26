"""抖音漫剧榜单数据抓取 —— 通过 52api.cn 第三方数据服务获取。

接口地址：https://www.52api.cn/api/dy_new
接口参数与红果接口（hg_new）格式完全相同，仅端点不同。
"""
from __future__ import annotations

import os
import re
import time
from pathlib import Path
from typing import List, Optional

import requests
from dotenv import load_dotenv

from .hongguo import (
    WorkData,
    KEYWORDS_AI, KEYWORDS_3D, KEYWORDS_2D, KEYWORDS_REAL_BLOCK,
)

load_dotenv(Path(__file__).resolve().parents[2] / ".env")
load_dotenv()


# 抖音漫剧搜索关键词（与红果平台保持一致）
DY_MJ_KEYWORDS = [
    "漫剧", "动漫", "番剧", "国漫", "二次元",
    "玄幻动漫", "仙侠动漫",
]

DY_MJ_KEYWORDS_3D = [
    "3D动画", "3D动漫", "3D漫剧", "CG动画",
]

DY_AI_KEYWORDS = [
    "AI短剧", "AI仿真", "虚拟人", "AI剧场",
]


class DouyinScraper:
    """抖音漫剧榜单抓取（52api.cn dy_new 接口）。"""

    def __init__(self, base_url: Optional[str] = None, api_key: Optional[str] = None) -> None:
        self.base_url = (
            base_url
            or os.environ.get("DOUYIN_BASE_URL", "")
            or "https://www.52api.cn/api/dy_new"
        )
        # 优先用 DOUYIN_API_KEY，没有则 fallback 到 HONGGUO_API_KEY（同平台同账号）
        self.api_key = (
            api_key
            or os.environ.get("DOUYIN_API_KEY", "")
            or os.environ.get("HONGGUO_API_KEY", "")
        )
        self.session = requests.Session()
        self.session.headers.update({
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Accept": "application/json",
        })

    # ------------------------------------------------------------
    # 公开接口
    # ------------------------------------------------------------
    def scrape_rankings(self) -> List[WorkData]:
        """漫剧搜索 + AI 仿真人剧搜索聚合，绝不抓真人短剧。"""
        results: List[WorkData] = []

        # 1. 2D 漫剧
        for keyword in DY_MJ_KEYWORDS:
            for page in (1, 2, 3):
                items = self._search(keyword, search_type="mj_search", page=page)
                if not items:
                    break
                for item in items:
                    work = self._parse_item(item, default_category="2d")
                    if work:
                        results.append(work)
                time.sleep(1)

        # 2. 3D 漫剧
        for keyword in DY_MJ_KEYWORDS_3D:
            for page in (1, 2, 3):
                items = self._search(keyword, search_type="mj_search", page=page)
                if not items:
                    break
                for item in items:
                    work = self._parse_item(item, default_category="3d")
                    if work:
                        results.append(work)
                time.sleep(1)

        # 3. AI 仿真人剧
        for keyword in DY_AI_KEYWORDS:
            for page in (1, 2):
                items = self._search(keyword, search_type="mj_search", page=page)
                if not items:
                    break
                for item in items:
                    work = self._parse_item(item, default_category="ai")
                    if work:
                        results.append(work)
                time.sleep(1)

        # 按 source_id 去重，保留播放量最高的
        seen: dict[str, WorkData] = {}
        for w in results:
            if w.source_id:
                if w.source_id not in seen or w.play_count > seen[w.source_id].play_count:
                    seen[w.source_id] = w
        unique = list(seen.values())
        unique.sort(key=lambda w: w.play_count, reverse=True)

        cnt_ai = sum(1 for w in unique if w.category == "ai")
        cnt_2d = sum(1 for w in unique if w.category == "2d")
        cnt_3d = sum(1 for w in unique if w.category == "3d")
        print(f"[douyin] 共抓取 {len(unique)} 部作品（去重后） ai={cnt_ai} 2d={cnt_2d} 3d={cnt_3d}")
        return unique

    # ------------------------------------------------------------
    # 内部辅助
    # ------------------------------------------------------------
    def _search(self, keyword: str, search_type: str = "mj_search", page: int = 1) -> list:
        params = {
            "key": self.api_key,
            "type": search_type,
            "keyword": keyword,
            "page": str(page),
        }
        try:
            resp = self.session.get(self.base_url, params=params, timeout=15)
            resp.raise_for_status()
            data = resp.json()
            if data.get("code") == 200 and isinstance(data.get("data"), list):
                return data["data"]
            else:
                print(f"[douyin] {search_type} '{keyword}' 返回非200: code={data.get('code')}, msg={data.get('msg')}")
                return []
        except Exception as e:  # noqa: BLE001
            print(f"[douyin] {search_type} '{keyword}' 请求失败: {e}")
            return []

    def _parse_item(self, item: dict, default_category: str = "2d") -> Optional[WorkData]:
        if not item or not item.get("id"):
            return None

        title = str(item.get("title", "")).strip()
        if not title:
            return None

        type_str = str(item.get("type", "") or "")
        tags = [
            t.strip() for t in type_str.replace("·", ",").split(",")
            if t.strip() and "收藏" not in t and not re.match(r'^全\d+集$', t.strip())
        ]

        combined_for_filter = (title + " " + type_str + " " + " ".join(tags)).lower()
        if any(kw in combined_for_filter for kw in KEYWORDS_REAL_BLOCK):
            return None

        category = self._detect_category(type_str, tags, default_category)

        play_count = int(item.get("play_num", 0) or item.get("series_play_num", 0) or 0)
        like_count = int(item.get("followed_num", 0) or 0)
        episode_count = int(item.get("episode_num", 0) or 0)

        raw_time = (item.get("time") or item.get("public_time") or
                    item.get("create_time") or item.get("release_time") or "").strip()
        published_at: Optional[str] = None
        if raw_time:
            try:
                published_at = raw_time[:19] if len(raw_time) >= 10 else None
            except Exception:
                published_at = None

        return WorkData(
            title=title,
            cover_url=str(item.get("cover", "") or "").strip(),
            source_id=str(item["id"]),
            source_platform="douyin",
            category=category,
            tags=tags[:5],
            play_count=play_count,
            like_count=like_count,
            episode_count=episode_count,
            update_status="连载中",
            play_delta=0,
            published_at=published_at,
        )

    def _detect_category(self, type_str: str, tags: list, default: str) -> str:
        combined = (type_str + " " + " ".join(tags)).lower()
        if any(kw in combined for kw in KEYWORDS_AI):
            return "ai"
        if any(kw in combined for kw in KEYWORDS_3D):
            return "3d"
        if any(kw in combined for kw in KEYWORDS_2D):
            return "2d"
        return default if default in ("ai", "2d", "3d") else "2d"
