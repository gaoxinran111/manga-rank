"""直接调用 52api.cn 接口检查返回字段"""
import requests, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'crawler'))
from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env'))

base_url = os.environ.get("HONGGUO_BASE_URL", "https://www.52api.cn/api/hg_new")
api_key = os.environ.get("HONGGUO_API_KEY", "")

params = {
    "key": api_key,
    "type": "mj_search",
    "keyword": "漫剧",
    "page": "1",
}

print(f"请求: {base_url}")
print(f"参数: {params}\n")

try:
    resp = requests.get(base_url, params=params, timeout=15)
    data = resp.json()
    print(f"返回 code={data.get('code')}, msg={data.get('msg')}")
    items = data.get("data", [])
    print(f"数据条数: {len(items)}\n")
    
    if items:
        # 打印第一条的所有字段
        item = items[0]
        print(f"=== 第1条: {item.get('title')} ===")
        print(f"所有字段 keys: {list(item.keys())}\n")
        for k, v in item.items():
            print(f"  {k}: {repr(v)[:100]}")
except Exception as e:
    print(f"请求失败: {e}")
