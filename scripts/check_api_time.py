"""检查爬虫API返回的原始数据中是否包含时间字段"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'crawler'))

from scrapers.hongguo import HongguoScraper

scraper = HongguoScraper()

# 抓取一页数据，观察原始响应中的时间字段
import requests

url = "https://www.hongguo.cn/api/creation/search"
params = {"keyword": "漫剧", "page": 1, "page_size": 5, "type": "mj_search"}
headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}

try:
    resp = requests.get(url, params=params, headers=headers, timeout=10)
    data = resp.json()
    items = data.get("data", {}).get("list", [])
    if not items:
        items = data.get("data", [])
    
    print(f"获取到 {len(items)} 条数据\n")
    for i, item in enumerate(items[:3]):
        print(f"--- 作品 {i+1}: {item.get('title', '?')} ---")
        # 打印所有可能包含时间的字段
        time_fields = ['time', 'public_time', 'create_time', 'release_time', 
                       'publish_time', 'update_time', 'created_at', 'updated_at']
        for f in time_fields:
            if f in item:
                print(f"  {f} = {item[f]}")
        # 打印所有键
        print(f"  所有字段: {list(item.keys())}")
        print()
except Exception as e:
    print(f"请求失败: {e}")
