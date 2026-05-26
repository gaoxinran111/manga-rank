import mysql, { Pool, PoolOptions } from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '..', '.env') });
dotenv.config();

const config: PoolOptions = {
  host: (process.env.DB_HOST ?? '127.0.0.1').trim(),
  port: Number((process.env.DB_PORT ?? '3306').trim()),
  user: (process.env.DB_USER ?? 'root').trim(),
  password: (process.env.DB_PASS ?? '').trim(),
  database: (process.env.DB_NAME ?? 'manga_rank').trim(),
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: 5,
  queueLimit: 0,
  // SCF 实例可能被复用，避免连接累积
  enableKeepAlive: true,
  keepAliveInitialDelay: 10_000,
};

let pool: Pool | null = null;

export function getPool(): Pool {
  if (!pool) pool = mysql.createPool(config);
  return pool;
}
