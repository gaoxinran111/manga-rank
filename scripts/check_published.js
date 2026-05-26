const path = require('path');
const mysql = require(path.join(__dirname, '..', 'backend', 'node_modules', 'mysql2', 'promise'));
const dotenv = require(path.join(__dirname, '..', 'backend', 'node_modules', 'dotenv'));
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

(async () => {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'manga_rank',
  });

  // 统计 published_at 非空的数量
  const [stats] = await pool.query(
    "SELECT COUNT(*) AS total, SUM(published_at IS NOT NULL) AS has_time, SUM(published_at IS NULL) AS no_time FROM works"
  );
  console.log('works 表统计:', stats[0]);

  // 查看 first_on_list 有数据的情况
  const [samples] = await pool.query(
    "SELECT id, title, published_at, first_on_list FROM works ORDER BY id LIMIT 10"
  );
  console.log('\n前10条数据:');
  samples.forEach(r => console.log(`  id=${r.id} | ${r.title} | published_at=${r.published_at} | first_on_list=${r.first_on_list}`));

  await pool.end();
})().catch(e => { console.error(e); process.exit(1); });
