"""红果漫剧榜单数据抓取 —— 通过 52api.cn 第三方数据服务获取。

本系统为「漫剧榜单」，只收录三类作品：
  - ai  AI 仿真人剧（AI 短剧 / 虚拟人剧场）
  - 2d  二维漫剧（动漫 / 番剧 / 国漫 / 二次元）
  - 3d  三维漫剧（3D 动画 / CG 建模）
真人剧（real）一律不抓取、不入库。

接口：
- type=mj_search 漫剧搜索（2D/3D/AI 主力来源）
- type=detail    单部短剧详情
"""
from __future__ import annotations

import os
import re
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import List, Optional

import requests
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / ".env")
load_dotenv()


@dataclass
class WorkData:
    title: str
    cover_url: str
    source_id: str                       # 来源平台内部 ID
    category: str                        # ai / 2d / 3d
    source_platform: str = 'hongguo'     # 来源平台标识（hongguo / douyin 等）
    tags: List[str] = field(default_factory=list)
    play_count: int = 0
    like_count: int = 0
    episode_count: int = 0
    update_status: str = "连载中"        # 连载中 / 已完结
    play_delta: int = 0                  # 日增播放（来自CSV或接口计算）
    published_at: Optional[str] = None   # 作品发布时间（YYYY-MM-DD HH:MM:SS），来自接口 time 字段


# 漫剧搜索关键词（type=mj_search） —— 以 2D 为默认汇集点
MJ_KEYWORDS = [
    "漫剧", "动漫", "番剧", "国漫", "二次元",
    "玄幻动漫", "仙侠动漫",
]

# 3D 漫剧专用搜索词：拉回的条目默认归到 3d 分类以避免被 type 字段误判为 2d
MJ_KEYWORDS_3D = [
    "3D动画", "3D动漫", "3D漫剧", "CG动画",
]

# AI 仿真人剧关键词（同样走 mj_search）
AI_KEYWORDS = [
    "AI短剧", "AI仿真", "虚拟人", "AI剧场",
]

# 类型字段中的关键字（用于将抓回的条目细分到 ai / 2d / 3d）
KEYWORDS_AI = ("ai", "ai短剧", "ai仿真", "虚拟人", "ai剧场", "aigc", "ai生成")
KEYWORDS_3D = ("3d", "cg", "建模", "三维", "3d动画", "3d动漫")
KEYWORDS_2D = ("动漫", "漫画", "二次元", "手绘", "2d", "漫剧", "番剧", "国漫", "玄幻", "仙侠")

# 真人剧硬过滤词：命中任意一个即丢弃整条数据（避免漫剧池里夹带的真人短剧入库）
KEYWORDS_REAL_BLOCK = (
    "真人", "实拍", "演员", "主演", "霸总", "豪门",
    "现言", "现代言情", "都市言情",
)


class HongguoScraper:
    """红果短剧榜单抓取（52api.cn 数据服务）。"""

    def __init__(self, base_url: Optional[str] = None, api_key: Optional[str] = None) -> None:
        self.base_url = base_url or os.environ.get("HONGGUO_BASE_URL", "https://www.52api.cn/api/hg_new")
        self.api_key = api_key or os.environ.get("HONGGUO_API_KEY", "")
        self.session = requests.Session()
        self.session.headers.update({
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Accept": "application/json",
        })

    # ------------------------------------------------------------
    # 公开接口
    # ------------------------------------------------------------
    def scrape_rankings(self) -> List[WorkData]:
        """漫剧搜索 + AI 仿真人剧搜索聚合数据，绝不抓真人短剧。"""
        results: List[WorkData] = []

        # 1. 2D 漫剧搜索（漫剧池主力来源） —— 每个关键词最多翻 3 页
        for keyword in MJ_KEYWORDS:
            for page in (1, 2, 3):
                items = self._search(keyword, search_type="mj_search", page=page)
                if not items:
                    break
                for item in items:
                    work = self._parse_item(item, default_category="2d")
                    if work:
                        results.append(work)
                time.sleep(1)

        # 2. 3D 漫剧专用搜索—— default=3d，避免 type 字段不含 3d 关键字被误判为 2d
        for keyword in MJ_KEYWORDS_3D:
            for page in (1, 2, 3):
                items = self._search(keyword, search_type="mj_search", page=page)
                if not items:
                    break
                for item in items:
                    work = self._parse_item(item, default_category="3d")
                    if work:
                        results.append(work)
                time.sleep(1)

        # 3. AI 仿真人剧搜索（同样走 mj_search 接口）
        for keyword in AI_KEYWORDS:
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

        # 按播放量降序排列
        unique.sort(key=lambda w: w.play_count, reverse=True)

        cnt_ai = sum(1 for w in unique if w.category == "ai")
        cnt_2d = sum(1 for w in unique if w.category == "2d")
        cnt_3d = sum(1 for w in unique if w.category == "3d")
        print(f"[hongguo] 共抓取 {len(unique)} 部作品（去重后） ai={cnt_ai} 2d={cnt_2d} 3d={cnt_3d}")
        return unique

    # ------------------------------------------------------------
    # 内部辅助
    # ------------------------------------------------------------
    def _search(self, keyword: str, search_type: str = "search", page: int = 1) -> list:
        """调用搜索接口，返回 data 列表。"""
        params = {
            "key": self.api_key,
            "type": search_type,
            "keyword": keyword,
            "page": str(page),
        }
        print(f"[hongguo] 请求 {search_type} '{keyword}' page={page} ...", flush=True)
        try:
            resp = self.session.get(self.base_url, params=params, timeout=(10, 20))
            resp.raise_for_status()
            data = resp.json()
            if data.get("code") == 200 and isinstance(data.get("data"), list):
                count = len(data["data"])
                print(f"[hongguo]   -> {count} 条", flush=True)
                return data["data"]
            else:
                print(f"[hongguo] {search_type} '{keyword}' 返回非200: code={data.get('code')}, msg={data.get('msg')}")
                return []
        except Exception as e:  # noqa: BLE001
            print(f"[hongguo] {search_type} '{keyword}' 请求失败: {e}")
            return []

    def _parse_item(self, item: dict, default_category: str = "2d") -> Optional[WorkData]:
        """将 API 返回的单条数据转为 WorkData；命中真人词的直接丢弃。"""
        if not item or not item.get("id"):
            return None

        title = str(item.get("title", "")).strip()
        if not title:
            return None

        # 从 type 字段提取标签（格式如 "奇幻脑洞·穿越·139.5万收藏"）
        type_str = str(item.get("type", "") or "")
        tags = [t.strip() for t in type_str.replace("·", ",").split(",") if t.strip() and "收藏" not in t and not re.match(r'^全\d+集$', t.strip())]

        # 真人剧硬过滤：标题或 type 命中真人词即丢弃
        combined_for_filter = (title + " " + type_str + " " + " ".join(tags)).lower()
        if any(kw in combined_for_filter for kw in KEYWORDS_REAL_BLOCK):
            return None

        # 检测分类
        category = self._detect_category(type_str, tags, default_category)

        # 播放量
        play_count = int(item.get("play_num", 0) or item.get("series_play_num", 0) or 0)
        # 关注数作为 like_count 的近似
        like_count = int(item.get("followed_num", 0) or 0)
        # 集数
        episode_count = int(item.get("episode_num", 0) or 0)

        # 发布时间：尝试多个可能的字段名（不同接口版本命名不同）
        raw_time = (item.get("time") or item.get("public_time") or
                    item.get("create_time") or item.get("release_time") or "").strip()
        published_at: Optional[str] = None
        if raw_time:
            # 保留完整时间字符串（精确到秒），兼容 "2024-01-15" 和 "2024-01-15 10:30:00"
            try:
                published_at = raw_time[:19] if len(raw_time) >= 10 else None
            except Exception:
                published_at = None

        return WorkData(
            title=title,
            cover_url=str(item.get("cover", "") or "").strip(),
            source_id=str(item["id"]),
            category=category,
            tags=tags[:5],  # 最多保留5个标签
            play_count=play_count,
            like_count=like_count,
            episode_count=episode_count,
            update_status="连载中",  # API 无明确字段，默认连载中
            play_delta=0,  # 搜索接口无日增数据，由 processor 计算
            published_at=published_at,
        )

    def _detect_category(self, type_str: str, tags: list, default: str) -> str:
        """根据标签和类型字符串判断分类。AI 优先级最高，其次 3D，再次 2D。"""
        combined = (type_str + " " + " ".join(tags)).lower()
        if any(kw in combined for kw in KEYWORDS_AI):
            return "ai"
        if any(kw in combined for kw in KEYWORDS_3D):
            return "3d"
        if any(kw in combined for kw in KEYWORDS_2D):
            return "2d"
        # 兜底：default 必须是 ai/2d/3d 之一，绝不返回 real
        return default if default in ("ai", "2d", "3d") else "2d"
