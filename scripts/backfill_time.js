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

  // 用 created_at (入库时间戳) 作为 published_at 的更精确替代
  // created_at 是 TIMESTAMP 类型，有完整的日期+时间
  const [result] = await pool.query(
    "UPDATE works SET published_at = created_at WHERE published_at IS NULL OR TIME(published_at) = '00:00:00'"
  );
  console.log(`已用 created_at 更新 ${result.affectedRows} 条记录的 published_at`);

  // 验证
  const [samples] = await pool.query(
    "SELECT id, title, DATE_FORMAT(published_at, '%Y-%m-%d %H:%i') AS pub, DATE_FORMAT(created_at, '%Y-%m-%d %H:%i') AS cat FROM works ORDER BY id LIMIT 8"
  );
  console.log('\n验证 (published_at 现在使用入库时间):');
  samples.forEach(r => console.log(`  ${r.title}: published_at=${r.pub}  created_at=${r.cat}`));

  await pool.end();
})().catch(e => { console.error(e); process.exit(1); });
