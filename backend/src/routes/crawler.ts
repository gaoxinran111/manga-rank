import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { Router } from 'express';
import { getPool } from '../db/pool';

const router = Router();

export type CrawlerMode = 'auto' | 'real' | 'file';

interface RunningTask {
  mode: CrawlerMode;
  platform: string;
  startedAt: number;
  trigger: 'manual' | 'cron';
}

// 模块级运行状态：保证同一时刻只有一个爬虫子进程
let runningTask: RunningTask | null = null;
let lastFinish: { finishedAt: number; mode: CrawlerMode; status: string; message?: string; durationMs: number } | null = null;

// DB 不可用时的空占位状态（不含任何假数据）
const emptyCrawlerStatus = {
  source: null as string | null,
  batch: null as string | null,
  item_count: 0,
  status: 'unknown' as string,
  message: '暂无爬取记录',
  updated_at: null as string | null,
};

function getProjectRoot() {
  return path.resolve(process.cwd(), '..');
}

function readAutoStatus() {
  const statusPath = path.resolve(getProjectRoot(), 'data', 'auto_crawl_status.json');
  try {
    const raw = fs.readFileSync(statusPath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * 启动一次爬虫任务（异步、非阻塞）。
 * - 若已有任务正在运行，则返回 { started: false, reason: 'busy' }
 * - mock 模式不会真正调用 Python，仅刷新内存中的状态
 */
export function triggerCrawler(
  mode: CrawlerMode = 'auto',
  trigger: 'manual' | 'cron' = 'manual',
  platform: string = 'hongguo',
): { started: boolean; reason?: string; running?: RunningTask | null } {
  if (runningTask) {
    return { started: false, reason: 'busy', running: runningTask };
  }

  const startedAt = Date.now();

  runningTask = { mode, platform, startedAt, trigger };

  const python = process.env.PYTHON_BIN ?? 'python';
  const crawlerDir = path.resolve(getProjectRoot(), 'crawler');

  execFile(
    python,
    ['auto_run.py', mode, platform],
    {
      cwd: crawlerDir,
      timeout: 10 * 60 * 1000,
      env: { ...process.env },
      windowsHide: true,
      maxBuffer: 16 * 1024 * 1024,
    },
    (err, stdout, stderr) => {
      const auto = readAutoStatus();
      const duration = Date.now() - startedAt;
      const status = err ? 'failed' : auto?.status ?? 'success';
      const message = err
        ? `${err.message}\n${stderr ?? ''}`.slice(0, 2000)
        : auto?.message ?? '爬虫执行完成';
      lastFinish = { finishedAt: Date.now(), mode, status, message, durationMs: duration };
      runningTask = null;
      console.log(
        `[crawler] ${trigger} ${mode} 完成: status=${status}, duration=${duration}ms` +
          (err ? `, error=${err.message}` : ''),
      );
      if (stdout) console.log(`[crawler stdout]\n${stdout.slice(0, 4000)}`);
      if (stderr) console.warn(`[crawler stderr]\n${stderr.slice(0, 2000)}`);
    },
  );

  console.log(`[crawler] ${trigger} 触发 mode=${mode}`);
  return { started: true, running: runningTask };
}

/** GET /api/crawler/status  最新爬取状态 */
router.get('/status', async (_req, res, next) => {
  try {
    const autoStatus = readAutoStatus();
    const meta = {
      running: !!runningTask,
      running_task: runningTask
        ? { mode: runningTask.mode, platform: runningTask.platform, trigger: runningTask.trigger, started_at: new Date(runningTask.startedAt).toISOString() }
        : null,
      last_finish: lastFinish,
    };

    if (autoStatus) {
      return res.json({ item: { ...autoStatus, ...meta } });
    }

    try {
      const pool = getPool();
      const [rows] = await pool.query<any[]>(
        `SELECT DATE_FORMAT(run_date, '%Y-%m-%d') AS run_date,
                platform, status, item_count, duration_ms, message,
                DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') AS created_at
         FROM crawl_logs
         ORDER BY created_at DESC LIMIT 1`,
      );
      if (rows.length) return res.json({ item: { ...rows[0], ...meta } });
    } catch (dbError) {
      return res.json({
        item: { ...emptyCrawlerStatus, ...meta },
        fallback: true,
        message: dbError instanceof Error ? dbError.message : 'database unavailable',
      });
    }

    res.json({ item: { ...emptyCrawlerStatus, ...meta }, fallback: true });
  } catch (e) {
    next(e);
  }
});

/**
 * POST /api/crawler/run
 *
 * 异步触发：立即返回 running 状态，子进程后台执行。
 * body.mode 可传 auto / real / file / mock，默认读取 CRAWLER_RUN_MODE，否则 auto。
 */
router.post('/run', async (req, res, next) => {
  try {
    const mode = String(req.body?.mode ?? process.env.CRAWLER_RUN_MODE ?? 'auto') as CrawlerMode;
    const platform = String(req.body?.platform ?? 'hongguo');
    if (!['auto', 'real', 'file'].includes(mode)) {
      return res.status(400).json({ error: 'invalid mode' });
    }
    if (!['hongguo', 'douyin'].includes(platform)) {
      return res.status(400).json({ error: 'invalid platform' });
    }

    const result = triggerCrawler(mode, 'manual', platform);
    if (!result.started) {
      const startedAt = runningTask ? new Date(runningTask.startedAt).toISOString() : null;
      return res.status(202).json({
        status: 'running',
        mode: runningTask?.mode ?? mode,
        message: '已有爬虫任务在执行中，请稍候。',
        started_at: startedAt,
        busy: true,
      });
    }

    res.status(202).json({
      status: 'running',
      mode,
      message: '爬虫已在后台启动，请通过 /api/crawler/status 查看进度。',
      started_at: new Date().toISOString(),
      async: true,
    });
  } catch (e) {
    next(e);
  }
});

/** GET /api/crawler/logs  爬虫执行日志列表 */
router.get('/logs', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit ?? 50), 200);
    try {
      const pool = getPool();
      const [rows] = await pool.query<any[]>(
        `SELECT id,
                DATE_FORMAT(run_date, '%Y-%m-%d') AS run_date,
                platform AS source, status, item_count, duration_ms, message,
                DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') AS created_at
         FROM crawl_logs
         ORDER BY created_at DESC LIMIT ?`,
        [limit],
      );
      // 添加 mode 和 trigger 字段（crawl_logs 表可能没有这些字段，用默认值）
      const items = rows.map(row => ({
        ...row,
        mode: row.mode ?? 'auto',
        trigger: row.trigger ?? 'cron',
      }));
      res.json({ items });
    } catch (dbError) {
      // 数据库不可用时，返回内存中的 lastFinish 作为唯一一条记录
      const items = lastFinish
        ? [{
            id: 1,
            run_date: new Date(lastFinish.finishedAt).toISOString().slice(0, 10),
            source: '红果短剧',
            mode: lastFinish.mode,
            trigger: 'manual',
            status: lastFinish.status,
            item_count: 0,
            duration_ms: lastFinish.durationMs,
            message: lastFinish.message ?? '',
            created_at: new Date(lastFinish.finishedAt).toISOString(),
          }]
        : [];
      res.json({
        items,
        fallback: true,
        message: dbError instanceof Error ? dbError.message : 'database unavailable',
      });
    }
  } catch (e) {
    next(e);
  }
});

export default router;
