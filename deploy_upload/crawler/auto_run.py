"""Automatic crawl entrypoint.

Runs the real Hongguo pipeline when an authorized endpoint is configured.
Falls back to a local CSV/JSON import so the daily ranking job and UI button
stay usable while the real data source is being prepared.
"""
from __future__ import annotations

import json
import os
import sys
import time
import traceback
from datetime import date, datetime
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

sys.path.insert(0, str(Path(__file__).resolve().parent))

from import_file import import_file  # noqa: E402
from main import run_pipeline  # noqa: E402


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = PROJECT_ROOT / "data"
STATUS_PATH = DATA_DIR / "auto_crawl_status.json"
DEFAULT_BASE_URL = "https://api.hongguo.example.com"


def _load_env() -> None:
    load_dotenv(PROJECT_ROOT / ".env")
    load_dotenv()


def _now_iso() -> str:
    return datetime.now().isoformat(timespec="seconds")


def _is_real_configured() -> bool:
    """判断是否配置了可用的真实数据源接口。"""
    base_url = os.environ.get("HONGGUO_BASE_URL", "").strip().rstrip("/")
    api_key = os.environ.get("HONGGUO_API_KEY", "").strip()
    if not base_url:
        return False
    if base_url == DEFAULT_BASE_URL.rstrip("/") or base_url.endswith(".example.com"):
        return False
    # 52api.cn 需要 API key
    if "52api.cn" in base_url and not api_key:
        return False
    return True


def _is_douyin_configured() -> bool:
    """判断是否配置了可用的抖音 API Key（DOUYIN_API_KEY 或复用 HONGGUO_API_KEY）。"""
    api_key = (
        os.environ.get("DOUYIN_API_KEY", "").strip()
        or os.environ.get("HONGGUO_API_KEY", "").strip()
    )
    return bool(api_key)


def _candidate_import_files() -> list[Path]:
    configured = os.environ.get("AUTO_CRAWL_IMPORT_FILE", "").strip()
    candidates: list[Path] = []
    if configured:
        path = Path(configured)
        candidates.append(path if path.is_absolute() else PROJECT_ROOT / path)
    candidates.extend([
        DATA_DIR / "hongguo_import.csv",
        DATA_DIR / "hongguo_import.json",
        DATA_DIR / "hongguo_import_template.csv",
    ])
    return candidates


def _find_import_file() -> Path | None:
    for path in _candidate_import_files():
        if path.exists():
            return path
    return None


def _write_status(payload: dict[str, Any]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    STATUS_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def _run_file_import(today: date, started: float, reason: str) -> dict[str, Any]:
    import_path = _find_import_file()
    if not import_path:
        return {
            "source": "红果短剧",
            "platform": "hongguo",
            "mode": "file",
            "status": "failed",
            "run_date": str(today),
            "item_count": 0,
            "duration_ms": int((time.time() - started) * 1000),
            "message": "未配置真实红果接口，也没有找到 data/hongguo_import.csv、data/hongguo_import.json 或模板文件。",
            "updated_at": _now_iso(),
        }

    result = import_file(import_path, today)
    status = "success" if result.get("imported", 0) else "failed"
    warning = result.get("warning")
    message = f"{reason} 已导入 {import_path.name}。"
    if warning:
        message += f" {warning}"

    return {
        "source": "红果短剧",
        "platform": "hongguo",
        "mode": "file",
        "status": status,
        "run_date": str(today),
        "batch": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "item_count": int(result.get("imported", 0) or 0),
        "ranked": int(result.get("ranked", 0) or 0),
        "duration_ms": int((time.time() - started) * 1000),
        "message": message,
        "source_path": str(import_path),
        "local_json": result.get("local_json"),
        "storage_mode": result.get("mode"),
        "updated_at": _now_iso(),
    }


def run(mode: str = "auto", today: date | None = None, platform: str = "hongguo") -> dict[str, Any]:
    _load_env()
    today = today or date.today()
    mode = (mode or "auto").lower()
    platform = (platform or "hongguo").lower()
    started = time.time()

    if mode not in {"auto", "real", "file"}:
        raise ValueError("mode must be one of: auto, real, file")

    # ---- 抖音平台 ----
    if platform == "douyin":
        try:
            if not _is_douyin_configured():
                payload: dict[str, Any] = {
                    "source": "抖音短剧",
                    "platform": "douyin",
                    "mode": mode,
                    "status": "failed",
                    "run_date": str(today),
                    "item_count": 0,
                    "duration_ms": int((time.time() - started) * 1000),
                    "message": "未配置抖音 API Key（DOUYIN_API_KEY 或 HONGGUO_API_KEY），无法抓取。",
                    "updated_at": _now_iso(),
                }
                _write_status(payload)
                return payload

            real_result = run_pipeline(today, platform="douyin")
            payload = {
                "source": "抖音短剧",
                "platform": "douyin",
                "mode": "real",
                "status": real_result.get("status", "failed"),
                "run_date": real_result.get("date", str(today)),
                "batch": datetime.now().strftime("%Y-%m-%d %H:%M"),
                "item_count": int(real_result.get("item_count", 0) or 0),
                "duration_ms": int(real_result.get("duration_ms", int((time.time() - started) * 1000)) or 0),
                "message": "抖音接口抓取完成。",
                "updated_at": _now_iso(),
            }
            if payload["status"] != "success" or payload["item_count"] == 0:
                payload["message"] = (
                    f"抖音接口返回状态={payload['status']}, item_count={payload['item_count']}，今日榜单未更新。"
                )
            _write_status(payload)
            return payload
        except Exception as exc:  # noqa: BLE001
            payload = {
                "source": "抖音短剧",
                "platform": "douyin",
                "mode": mode,
                "status": "failed",
                "run_date": str(today),
                "item_count": 0,
                "duration_ms": int((time.time() - started) * 1000),
                "message": f"{exc}\n{traceback.format_exc()}",
                "updated_at": _now_iso(),
            }
            _write_status(payload)
            return payload

    # ---- 红果平台（原有逻辑）----
    try:
        if mode == "file" or (mode == "auto" and not _is_real_configured()):
            reason = "未检测到真实 HONGGUO_BASE_URL，自动切换到本地导入模式。"
            payload = _run_file_import(today, started, reason)
            _write_status(payload)
            return payload

        real_result = run_pipeline(today)
        payload = {
            "source": "红果短剧",
            "platform": "hongguo",
            "mode": "real",
            "status": real_result.get("status", "failed"),
            "run_date": real_result.get("date", str(today)),
            "batch": datetime.now().strftime("%Y-%m-%d %H:%M"),
            "item_count": int(real_result.get("item_count", 0) or 0),
            "duration_ms": int(real_result.get("duration_ms", int((time.time() - started) * 1000)) or 0),
            "message": "真实接口抓取完成。",
            "updated_at": _now_iso(),
        }

        if payload["status"] != "success" or payload["item_count"] == 0:
            # 历史上这里会自动调用 _run_file_import 走 data/hongguo_import.csv 兑底，
            # 导致 source_id=HG* 的本地假数据被同步进生产榜单。
            # 为防止假数据进入 works/rank_history，`auto` 模式不再自动回退到
            # 本地导入；如需手动导入请显式调用 mode='file'。
            payload["message"] = (
                f"真实接口返回状态={payload['status']}, item_count={payload['item_count']}。"
                f"已禁用本地 CSV fallback，今日榜单未更新。如确需兑底请手动 mode=file。"
            )

        _write_status(payload)
        return payload
    except Exception as exc:  # noqa: BLE001
        payload = {
            "source": "红果短剧",
            "platform": "hongguo",
            "mode": mode,
            "status": "failed",
            "run_date": str(today),
            "item_count": 0,
            "duration_ms": int((time.time() - started) * 1000),
            "message": f"{exc}\n{traceback.format_exc()}",
            "updated_at": _now_iso(),
        }
        _write_status(payload)
        return payload


if __name__ == "__main__":
    selected_mode = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("AUTO_CRAWL_MODE", "auto")
    selected_platform = sys.argv[2] if len(sys.argv) > 2 else os.environ.get("AUTO_CRAWL_PLATFORM", "hongguo")
    result = run(selected_mode, platform=selected_platform)
    print("AUTO_CRAWL_RESULT_JSON=" + json.dumps(result, ensure_ascii=False))
