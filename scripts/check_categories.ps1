$cats = @('all', 'ai', '2d', '3d')
Write-Host '=== 各分类榜单数量 ==='
foreach ($c in $cats) {
    try {
        $r = Invoke-WebRequest -UseBasicParsing -Uri ("http://127.0.0.1:3000/api/rankings?category=$c&limit=500")
        $o = $r.Content | ConvertFrom-Json
        $cnt = $o.items.Count
        Write-Host ("  category={0,-4}  total={1,4}  items_returned={2,4}  date={3}" -f $c, $o.total, $cnt, $o.date)
    } catch {
        Write-Host ("  category={0,-4}  ERR: {1}" -f $c, $_.Exception.Message)
    }
}

Write-Host ''
Write-Host '=== Top 5 (category=all) ==='
$r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/api/rankings?category=all&limit=5'
$o = $r.Content | ConvertFrom-Json
foreach ($it in $o.items) {
    Write-Host ("  #{0,2}  [{1}] {2}  play={3}  score={4}" -f $it.rank, $it.category, $it.title, $it.play_count, $it.score)
}

Write-Host ''
Write-Host '=== Top 3 of AI ==='
$r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/api/rankings?category=ai&limit=3'
$o = $r.Content | ConvertFrom-Json
foreach ($it in $o.items) {
    Write-Host ("  #{0,2}  {1}  play={2}" -f $it.rank, $it.title, $it.play_count)
}

Write-Host ''
Write-Host '=== Top 3 of 3D ==='
$r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/api/rankings?category=3d&limit=3'
$o = $r.Content | ConvertFrom-Json
foreach ($it in $o.items) {
    Write-Host ("  #{0,2}  {1}  play={2}" -f $it.rank, $it.title, $it.play_count)
}
