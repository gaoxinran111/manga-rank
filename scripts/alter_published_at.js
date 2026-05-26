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

  try {
    await pool.query(
      "ALTER TABLE works ADD COLUMN published_at DATE NULL AFTER last_on_list"
    );
    console.log('OK: published_at column added (or already exists)');
  } catch (e) {
    console.error('ERROR:', e.message);
  }

  // 验证列已存在
  const [cols] = await pool.query(
    "SELECT COLUMN_NAME, DATA_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='works' ORDER BY ORDINAL_POSITION",
    [process.env.DB_NAME || 'manga_rank']
  );
  console.log('works columns:', cols.map(c => c.COLUMN_NAME).join(', '));

  await pool.end();
})().catch(e => { console.error(e); process.exit(1); });
