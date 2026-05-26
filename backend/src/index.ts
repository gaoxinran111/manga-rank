import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import serverlessHttp from 'serverless-http';
import 'dotenv/config';

import { authMiddleware } from './middleware/auth';
import auth from './routes/auth';
import rankings from './routes/rankings';
import works from './routes/works';
import tags from './routes/tags';
import trends from './routes/trends';
import crawler from './routes/crawler';
import settings from './routes/settings';
import imgProxy from './routes/imgProxy';
import notices from './routes/notices';
import copyright from './routes/copyright';
import material from './routes/material';
import { startCrawlerCron, startDouyinCrawlerCron } from './jobs/crawlerJob';

const app = express();
app.use(cors());
app.use(express.json());

// JWT 鉴权中间件（白名单: /api/auth/login, /api/health）
app.use(authMiddleware);

app.get('/api/health', (_req, res) => res.json({ ok: true, ts: Date.now() }));

app.use('/api/auth', auth);

app.use('/api/rankings', rankings);
app.use('/api/works', works);
app.use('/api/tags', tags);
app.use('/api/trends', trends);
app.use('/api/crawler', crawler);
app.use('/api/settings', settings);
app.use('/api/notices', notices);
app.use('/api/copyright', copyright);
app.use('/api/material', material);
app.use('/api/img-proxy', imgProxy);

// 统一错误处理
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[api error]', err);
  res.status(500).json({ error: err?.message ?? 'internal error' });
});

// 本地开发：node/ts-node-dev 直接起 HTTP
if (require.main === module) {
  const port = Number(process.env.PORT ?? 3001);
  app.listen(port, () => console.log(`API listening on http://localhost:${port}`));
  // 仅本地常驻进程启动定时爬虫；Serverless 函数由 deploy/serverless.yml 的 timer 触发
  startCrawlerCron();
  startDouyinCrawlerCron();
}

// 腾讯云 SCF / API 网关入口
export const handler = serverlessHttp(app);
export default app;
