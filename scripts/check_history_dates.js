// 直接用后端的 mysql2 连接池查询日期分布
const path = require('path');
const dotenv = require(path.join(__dirname, '..', 'backend', 'node_modules', 'dotenv'));
const mysql = require(path.join(__dirname, '..', 'backend', 'node_modules', 'mysql2', 'promise'));

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

(async () => {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'manga_rank',
    charset: 'utf8mb4',
  });

  const [rh] = await pool.query(
    `SELECT DATE_FORMAT(rank_date,'%Y-%m-%d') AS d, category, COUNT(DISTINCT work_id) AS c
       FROM rank_history GROUP BY rank_date, category ORDER BY rank_date, category`
  );
  console.log('=== rank_history ===');
  console.table(rh);

  const [ds] = await pool.query(
    `SELECT DATE_FORMAT(snapshot_date,'%Y-%m-%d') AS d, COUNT(DISTINCT work_id) AS c
       FROM daily_snapshots GROUP BY snapshot_date ORDER BY snapshot_date`
  );
  console.log('=== daily_snapshots ===');
  console.table(ds);

  // 检查 daily_snapshots 中早于 rank_history 起点的天有多少作品/score 数据
  const [missing] = await pool.query(
    `SELECT DATE_FORMAT(snapshot_date,'%Y-%m-%d') AS d,
            COUNT(DISTINCT work_id) AS work_count,
            SUM(CASE WHEN score IS NOT NULL THEN 1 ELSE 0 END) AS with_score
       FROM daily_snapshots
       WHERE snapshot_date < (SELECT MIN(rank_date) FROM rank_history)
       GROUP BY snapshot_date ORDER BY snapshot_date`
  );
  console.log('=== daily_snapshots 中早于 rank_history 的天（可回填？）===');
  console.table(missing);

  // 看 daily_snapshots 是否有 score 字段
  const [cols] = await pool.query(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'daily_snapshots'`,
    [process.env.DB_NAME || 'manga_rank']
  );
  console.log('=== daily_snapshots 列 ===');
  console.log(cols.map(c => c.COLUMN_NAME).join(', '));

  await pool.end();
})().catch(e => { console.error(e); process.exit(1); });
