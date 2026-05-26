const mysql = require('../backend/node_modules/mysql2/promise');
(async () => {
  const p = await mysql.createPool({ host: '127.0.0.1', port: 3306, user: 'root', password: 'changeme', database: 'manga_rank' });
  const [r] = await p.query("SELECT MAX(rank_date) AS md FROM rank_history WHERE category='all'");
  console.log('raw:', r[0].md);
  console.log('type:', typeof r[0].md, r[0].md instanceof Date);
  console.log('toISO:', new Date(r[0].md).toISOString());
  console.log('slice:', new Date(r[0].md).toISOString().slice(0, 10));

  // Also test INTERVAL ? DAY
  const maxDate = new Date(r[0].md).toISOString().slice(0, 10);
  console.log('maxDate used:', maxDate);
  const [d] = await p.query("SELECT DISTINCT rank_date FROM rank_history WHERE category='all' AND rank_date > DATE_SUB(?, INTERVAL ? DAY) AND rank_date <= ? ORDER BY rank_date", [maxDate, 7, maxDate]);
  console.log('dates:', d.map(x => new Date(x.rank_date).toISOString().slice(0, 10)));
  await p.end();
})();
