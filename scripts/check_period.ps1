$env:MYSQL_PWD = ((Get-Content e:\漫剧排行榜\.env -Raw) -split "`n" | Where-Object { $_ -match '^MYSQL_PASSWORD=' }) -replace '^MYSQL_PASSWORD=', '' -replace '\r', ''

Write-Host '=== rank_history 涉及多少日期 (category=all) ==='
$r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/api/rankings/dates?category=all'
$o = $r.Content | ConvertFrom-Json
foreach ($it in $o.items) {
    Write-Host ("  {0}  works={1}" -f $it.date, $it.work_count)
}
Write-Host ('  total_dates=' + $o.items.Count)

Write-Host ''
Write-Host '=== 周榜 Top 5 (period=week) ==='
$rw = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/api/rankings?category=all&limit=5&period=week'
$ow = $rw.Content | ConvertFrom-Json
Write-Host ("  date={0}  total={1}  window_days={2}" -f $ow.date, $ow.total, $ow.window_days)
foreach ($it in $ow.items) {
    Write-Host ("  rank={0,3}  days_in_window={1}  score={2}  {3}" -f $it.rank, $it.days_in_window, $it.score, $it.title)
}

Write-Host ''
Write-Host '=== 日榜 Top 5 (period=day) ==='
$rd = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/api/rankings?category=all&limit=5&period=day'
$od = $rd.Content | ConvertFrom-Json
Write-Host ("  date={0}  total={1}" -f $od.date, $od.total)
foreach ($it in $od.items) {
    Write-Host ("  rank={0,3}  score={1}  {2}" -f $it.rank, $it.score, $it.title)
}
