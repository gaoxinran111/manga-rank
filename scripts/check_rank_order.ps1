Write-Host '=== sort=play_delta (按日增播放量排序) ==='
$r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/api/rankings?category=all&limit=10&sort=play_delta'
$o = $r.Content | ConvertFrom-Json
foreach ($it in $o.items) {
    Write-Host ("  rank={0,3}  score_rank={1,3}  [{2}] {3}  play_delta={4}" -f $it.rank, $it.score_rank, $it.category, $it.title, $it.play_delta)
}

Write-Host ''
Write-Host '=== sort=score (默认) ==='
$r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/api/rankings?category=all&limit=5'
$o = $r.Content | ConvertFrom-Json
foreach ($it in $o.items) {
    Write-Host ("  rank={0,3}  score_rank={1,3}  [{2}] {3}  score={4}" -f $it.rank, $it.score_rank, $it.category, $it.title, $it.score)
}
