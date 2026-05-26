$ErrorActionPreference = 'Stop'
$r = Invoke-WebRequest -UseBasicParsing 'http://localhost:3000/api/rankings?category=all&period=day&limit=5'
$j = $r.Content | ConvertFrom-Json
Write-Host "total=$($j.total)  date=$($j.date)"
$j.items | Select-Object rank, source_id, title, cover_url | Format-Table -AutoSize -Wrap
Write-Host ""
Write-Host "== 前 3 张封面 URL 探测 (HEAD) =="
foreach ($it in $j.items[0..2]) {
    if (-not $it.cover_url) {
        Write-Host ("rank=$($it.rank)  cover_url=<空>")
        continue
    }
    try {
        $h = Invoke-WebRequest -UseBasicParsing -Method Head -Uri $it.cover_url -TimeoutSec 8
        Write-Host ("rank=$($it.rank)  status=$($h.StatusCode)  ctype=$($h.Headers['Content-Type'])  url=$($it.cover_url)")
    } catch {
        Write-Host ("rank=$($it.rank)  ERR=$($_.Exception.Message)  url=$($it.cover_url)")
    }
}
