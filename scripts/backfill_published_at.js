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

  // 将现有 NULL 的 published_at 设为 first_on_list 日期 + 00:00:00
  const [result] = await pool.query(
    "UPDATE works SET published_at = TIMESTAMP(first_on_list) WHERE published_at IS NULL AND first_on_list IS NOT NULL"
  );
  console.log(`已更新 ${result.affectedRows} 条记录的 published_at`);

  // 验证
  const [samples] = await pool.query(
    "SELECT id, title, DATE_FORMAT(published_at, '%Y-%m-%d %H:%i') AS pub, DATE_FORMAT(first_on_list, '%Y-%m-%d') AS fol FROM works LIMIT 5"
  );
  console.log('\n验证:');
  samples.forEach(r => console.log(`  ${r.title}: published_at=${r.pub}, first_on_list=${r.fol}`));

  await pool.end();
})().catch(e => { console.error(e); process.exit(1); });
