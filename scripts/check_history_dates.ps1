$ErrorActionPreference = 'Stop'

# 直接连数据库看 daily_snapshots 与 rank_history 的日期分布
$envFile = 'e:\漫剧排行榜\.env'
$envMap = @{}
Get-Content $envFile -Encoding UTF8 | ForEach-Object {
  if ($_ -match '^\s*([A-Z_]+)\s*=\s*(.*)\s*$') {
    $envMap[$Matches[1]] = $Matches[2]
  }
}

$mysqlExe = 'mysql'
$pwd = $envMap['DB_PASSWORD']
$user = $envMap['DB_USER']
$db = $envMap['DB_NAME']
$h = $envMap['DB_HOST']
$port = $envMap['DB_PORT']

$sql = @"
SELECT '=== rank_history ===' AS section, NULL AS d, NULL AS c
UNION ALL
SELECT 'rank_history', DATE_FORMAT(rank_date,'%Y-%m-%d'), COUNT(DISTINCT work_id)
  FROM rank_history GROUP BY rank_date ORDER BY rank_date
LIMIT 50;
"@

# 简化：用两条独立 SQL，避免 UNION 类型不一致
$sqlRH = "SELECT DATE_FORMAT(rank_date,'%Y-%m-%d') AS d, COUNT(DISTINCT work_id) AS c FROM rank_history WHERE category='all' GROUP BY rank_date ORDER BY rank_date;"
$sqlDS = "SELECT DATE_FORMAT(snapshot_date,'%Y-%m-%d') AS d, COUNT(DISTINCT work_id) AS c FROM daily_snapshots GROUP BY snapshot_date ORDER BY snapshot_date;"

Write-Host '=== rank_history (category=all) ==='
& $mysqlExe -h $h -P $port -u $user "-p$pwd" $db -e $sqlRH

Write-Host ''
Write-Host '=== daily_snapshots ==='
& $mysqlExe -h $h -P $port -u $user "-p$pwd" $db -e $sqlDS
