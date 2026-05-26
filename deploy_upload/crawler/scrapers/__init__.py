"""scrapers 包，集中存放各平台数据抓取实现。"""
from .hongguo import HongguoScraper, WorkData
from .douyin import DouyinScraper

__all__ = ["HongguoScraper", "DouyinScraper", "WorkData"]
