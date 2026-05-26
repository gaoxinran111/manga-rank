import { Router } from 'express';

const router = Router();

/** GET /api/settings  读取当前系统配置（敏感信息脱敏） */
router.get('/', (_req, res) => {
  const apiKey = process.env.HONGGUO_API_KEY ?? '';
  const masked = apiKey.length > 6
    ? apiKey.slice(0, 3) + '*'.repeat(apiKey.length - 6) + apiKey.slice(-3)
    : '***';

  res.json({
    crawler_cron: process.env.CRAWLER_CRON ?? '0 * * * *',
    douyin_cron: process.env.DOUYIN_CRAWL_CRON ?? '',
    crawler_mode: process.env.CRAWLER_RUN_MODE ?? 'auto',
    hongguo_url: process.env.HONGGUO_BASE_URL ?? '',
    api_key_masked: masked,
    db_host: process.env.DB_HOST ?? '127.0.0.1',
    db_name: process.env.DB_NAME ?? 'manga_rank',
    kline_refresh_interval: Number(process.env.KLINE_REFRESH_INTERVAL ?? 30),
    ranking_refresh_interval: Number(process.env.RANKING_REFRESH_INTERVAL ?? 1),
  });
});

/** PUT /api/settings  更新可变配置（运行时生效，不修改 .env 文件） */
router.put('/', (req, res) => {
  const { crawler_cron, douyin_cron, crawler_mode, kline_refresh_interval, ranking_refresh_interval } = req.body ?? {};

  if (crawler_cron !== undefined) {
    process.env.CRAWLER_CRON = String(crawler_cron);
  }
  if (douyin_cron !== undefined) {
    process.env.DOUYIN_CRAWL_CRON = String(douyin_cron);
  }
  if (crawler_mode !== undefined) {
    const valid = ['auto', 'real', 'file', 'mock'];
    if (valid.includes(String(crawler_mode))) {
      process.env.CRAWLER_RUN_MODE = String(crawler_mode);
    }
  }
  if (kline_refresh_interval !== undefined) {
    const val = Math.min(Math.max(Number(kline_refresh_interval) || 30, 5), 600);
    process.env.KLINE_REFRESH_INTERVAL = String(val);
  }
  if (ranking_refresh_interval !== undefined) {
    const val = Math.min(Math.max(Number(ranking_refresh_interval) || 1, 1), 24);
    process.env.RANKING_REFRESH_INTERVAL = String(val);
  }

  res.json({ ok: true, message: '配置已更新（运行时生效，重启后恢复 .env 设置）' });
});

export default router;
