const path = require('path');
const backendDir = path.resolve(__dirname, '..', 'backend');
require(path.resolve(backendDir, 'node_modules', 'dotenv')).config({ path: path.resolve(__dirname, '..', '.env') });
const mysql = require(path.resolve(backendDir, 'node_modules', 'mysql2', 'promise'));

(async () => {
  const pool = await mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'manga_rank',
  });
  try {
    // 1. admins 表加 material_access 列
    const [cols] = await pool.query(
      "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='admins' AND COLUMN_NAME='material_access'"
    );
    if (cols.length > 0) {
      console.log('material_access column already exists');
    } else {
      await pool.query(
        "ALTER TABLE admins ADD COLUMN material_access TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1=可查看素材' AFTER role"
      );
      console.log('OK: material_access column added');
    }

    // 2. 创建 materials 表
    await pool.query(`
      CREATE TABLE IF NOT EXISTS materials (
        id            INT AUTO_INCREMENT PRIMARY KEY,
        content       TEXT         NULL              COMMENT '文案内容',
        image_url     TEXT         NULL              COMMENT '图片URL',
        created_by    VARCHAR(100) NULL              COMMENT '发布者',
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB COMMENT='素材文案'
    `);
    console.log('OK: materials table ready');
  } catch (err) {
    console.error('Error:', err.message);
  }
  await pool.end();
})();
