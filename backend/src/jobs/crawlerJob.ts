import cron, { ScheduledTask } from 'node-cron';
import { triggerCrawler, CrawlerMode } from '../routes/crawler';

let task: ScheduledTask | null = null;
let douyinTask: ScheduledTask | null = null;

/**
 * 在 backend 进程启动时挂一个 cron，按 CRAWLER_CRON 自动触发红果爬虫。
 * - 默认 `0 * * * *`（每小时整点）
 * - 设置 `CRAWLER_CRON=off` 可关闭
 * - 默认模式由 CRAWLER_RUN_MODE 控制（默认 auto）
 */
export function startCrawlerCron(): ScheduledTask | null {
  if (task) return task;

  const expression = (process.env.CRAWLER_CRON ?? '0 * * * *').trim();
  if (!expression || expression.toLowerCase() === 'off' || expression.toLowerCase() === 'disabled') {
    console.log('[cron] CRAWLER_CRON 已关闭，不启动定时爬虫');
    return null;
  }

  if (!cron.validate(expression)) {
    console.warn(`[cron] CRAWLER_CRON="${expression}" 不是合法的 cron 表达式，跳过`);
    return null;
  }

  const mode = (process.env.CRAWLER_RUN_MODE ?? 'auto') as CrawlerMode;

  task = cron.schedule(
    expression,
    () => {
      const result = triggerCrawler(mode, 'cron', 'hongguo');
      if (!result.started) {
        console.log(`[cron/hongguo] 跳过本次触发：${result.reason ?? 'busy'}`);
      }
    },
    { timezone: process.env.CRAWLER_CRON_TZ ?? 'Asia/Shanghai' },
  );

  console.log(`[cron] 已启动红果定时爬虫: schedule="${expression}", mode=${mode}`);
  return task;
}

/**
 * 按 DOUYIN_CRAWL_CRON 自动触发抖音爬虫。
 * - 留空或设为 off 表示不启用
 * - 默认模式由 CRAWLER_RUN_MODE 控制
 */
export function startDouyinCrawlerCron(): ScheduledTask | null {
  if (douyinTask) return douyinTask;

  const expression = (process.env.DOUYIN_CRAWL_CRON ?? '').trim();
  if (!expression || expression.toLowerCase() === 'off' || expression.toLowerCase() === 'disabled') {
    console.log('[cron] DOUYIN_CRAWL_CRON 未配置，跳过抖音定时爬虫');
    return null;
  }

  if (!cron.validate(expression)) {
    console.warn(`[cron] DOUYIN_CRAWL_CRON="${expression}" 不是合法的 cron 表达式，跳过`);
    return null;
  }

  const mode = (process.env.CRAWLER_RUN_MODE ?? 'auto') as CrawlerMode;

  douyinTask = cron.schedule(
    expression,
    () => {
      const result = triggerCrawler(mode, 'cron', 'douyin');
      if (!result.started) {
        console.log(`[cron/douyin] 跳过本次触发：${result.reason ?? 'busy'}`);
      }
    },
    { timezone: process.env.CRAWLER_CRON_TZ ?? 'Asia/Shanghai' },
  );

  console.log(`[cron] 已启动抖音定时爬虫: schedule="${expression}", mode=${mode}`);
  return douyinTask;
}

export function stopCrawlerCron() {
  if (task) {
    task.stop();
    task = null;
  }
}

export function stopDouyinCrawlerCron() {
  if (douyinTask) {
    douyinTask.stop();
    douyinTask = null;
  }
}
