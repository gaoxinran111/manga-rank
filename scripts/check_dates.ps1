$r = Invoke-RestMethod -Uri 'http://localhost:3001/api/trends'
Write-Host "=== dates array ==="
$r.dates | ForEach-Object { Write-Host "  [$_]" }

Write-Host "`n=== rank_lines[0] ==="
Write-Host "title: $($r.rank_lines[0].title)"
$r.rank_lines[0].points | ForEach-Object { Write-Host "  date=[$($_.date)] rank=$($_.rank)" }

Write-Host "`n=== daily_bars ==="
$r.daily_bars | ForEach-Object { Write-Host "  date=[$($_.date)] plays=$($_.plays)" }

Write-Host "`n=== Date format check ==="
$d0 = $r.dates[0]
$p0 = $r.rank_lines[0].points[0].date
$b0 = $r.daily_bars[0].date
Write-Host "dates[0] length=$($d0.Length) value=[$d0]"
Write-Host "points[0].date length=$($p0.Length) value=[$p0]"
Write-Host "bars[0].date length=$($b0.Length) value=[$b0]"
Write-Host "dates[0] -eq points[0].date: $($d0 -eq $p0)"
Write-Host "dates[0] -eq bars[0].date: $($d0 -eq $b0)"
