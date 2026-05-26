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

  // 1. 查看当前列类型
  const [cols] = await pool.query(
    "SELECT COLUMN_NAME, DATA_TYPE, COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='works' AND COLUMN_NAME='published_at'",
    [process.env.DB_NAME || 'manga_rank']
  );
  console.log('当前 published_at 列类型:', cols[0]?.DATA_TYPE, cols[0]?.COLUMN_TYPE);

  // 2. 修改为 DATETIME 类型
  if (cols[0]?.DATA_TYPE === 'date') {
    console.log('正在将 published_at 从 DATE 改为 DATETIME...');
    await pool.query("ALTER TABLE works MODIFY COLUMN published_at DATETIME NULL");
    console.log('OK: published_at 已改为 DATETIME');
  } else if (cols[0]?.DATA_TYPE === 'datetime') {
    console.log('published_at 已经是 DATETIME 类型，无需修改');
  } else {
    console.log('列不存在或类型异常:', cols[0]);
  }

  // 3. 查看当前数据中的 published_at 值（采样）
  const [samples] = await pool.query(
    "SELECT id, title, published_at FROM works WHERE published_at IS NOT NULL LIMIT 5"
  );
  console.log('采样数据:');
  samples.forEach(r => console.log(`  id=${r.id} title=${r.title} published_at=${r.published_at}`));

  await pool.end();
})().catch(e => { console.error(e); process.exit(1); });
