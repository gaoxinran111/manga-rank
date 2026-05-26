import { Request, Response, Router } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

// heic-convert 是 CJS 包，无类型声明
// eslint-disable-next-line @typescript-eslint/no-var-requires
const heicConvert: (opts: { buffer: Buffer; format: 'JPEG' | 'PNG'; quality?: number }) => Promise<Buffer> = require('heic-convert');

const router = Router();

// 允许代理的图片域名白名单（防 SSRF）
const ALLOWED_HOSTS = new Set<string>([
  'p3-reading-sign.fqnovelpic.com',
  'p9-reading-sign.fqnovelpic.com',
  'p6-reading-sign.fqnovelpic.com',
  'p1-reading-sign.fqnovelpic.com',
  'p2-reading-sign.fqnovelpic.com',
  'p5-reading-sign.fqnovelpic.com',
  'p3-novel.byteimg.com',
  'p9-novel.byteimg.com',
  'p1-novel.byteimg.com',
  'p6-novel.byteimg.com',
  'p3.fqnovelpic.com',
  // novelfmpic.com 域名（红果新版 CDN）
  'p9-novelfm-sign.novelfmpic.com',
  'p3-novelfm-sign.novelfmpic.com',
  'p6-novelfm-sign.novelfmpic.com',
  'p1-novelfm-sign.novelfmpic.com',
]);

// 缓存目录：backend/.cover-cache
const CACHE_DIR = path.resolve(__dirname, '..', '..', '.cover-cache');
if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}

function hashKey(url: string): string {
  return crypto.createHash('sha1').update(url).digest('hex');
}

router.get('/', async (req: Request, res: Response) => {
  const raw = req.query.url;
  if (typeof raw !== 'string' || !raw) {
    res.status(400).json({ error: 'missing url' });
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    res.status(400).json({ error: 'invalid url' });
    return;
  }
  if (!ALLOWED_HOSTS.has(parsed.hostname)) {
    res.status(403).json({ error: `host not allowed: ${parsed.hostname}` });
    return;
  }

  const key = hashKey(raw);
  const cachePath = path.join(CACHE_DIR, `${key}.jpg`);

  // 命中本地缓存直接返回
  if (fs.existsSync(cachePath)) {
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    res.setHeader('X-Cover-Cache', 'HIT');
    fs.createReadStream(cachePath).pipe(res);
    return;
  }

  try {
    // 拉源图（HEIC）
    const upstream = await fetch(raw, {
      headers: {
        // 红果 CDN 会校验 UA，模拟普通浏览器
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        Accept: 'image/heic,image/*,*/*;q=0.8',
      },
    });
    if (!upstream.ok) {
      res.status(upstream.status).json({ error: `upstream ${upstream.status}` });
      return;
    }
    const ab = await upstream.arrayBuffer();
    const heicBuf = Buffer.from(ab);

    const contentType = upstream.headers.get('content-type') ?? '';
    let jpegBuf: Buffer;
    if (contentType.includes('heic') || contentType.includes('heif')) {
      jpegBuf = await heicConvert({ buffer: heicBuf, format: 'JPEG', quality: 0.82 });
    } else {
      // 不是 HEIC 直接透传
      res.setHeader('Content-Type', contentType || 'application/octet-stream');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Cover-Cache', 'PASSTHRU');
      res.send(heicBuf);
      return;
    }

    // 写缓存（异步即可，不阻塞响应）
    fs.promises.writeFile(cachePath, jpegBuf).catch((e) => {
      console.warn('[img-proxy] cache write failed', e);
    });

    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    res.setHeader('X-Cover-Cache', 'MISS');
    res.send(jpegBuf);
  } catch (e: any) {
    console.error('[img-proxy] failed', e);
    res.status(502).json({ error: e?.message ?? 'proxy failed' });
  }
});

export default router;
