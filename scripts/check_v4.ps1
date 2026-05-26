$r = Invoke-RestMethod -Uri 'http://localhost:3001/api/trends'

# Compute unified dates like frontend does
$allDates = @{}
foreach ($d in $r.dates) { $allDates[$d.Substring(0,10)] = $true }
foreach ($b in $r.daily_bars) { $allDates[$b.date.Substring(0,10)] = $true }
foreach ($l in $r.rank_lines) { foreach ($p in $l.points) { $allDates[$p.date.Substring(0,10)] = $true } }
$sortedDates = $allDates.Keys | Sort-Object

Write-Host "=== Unified X-axis dates (frontend computed) ==="
Write-Host "  Count: $($sortedDates.Count)"
$sortedDates | ForEach-Object { Write-Host "  $_" }

Write-Host "`n=== Bars mapped to slots ==="
$slotW = 704 / $sortedDates.Count  # innerW = 880-36-140 = 704
foreach ($b in $r.daily_bars) {
    $nd = $b.date.Substring(0,10)
    $idx = [array]::IndexOf($sortedDates, $nd)
    $x = 36 + $slotW * $idx + $slotW / 2
    Write-Host "  $nd -> slot $idx, centerX=$([math]::Round($x,1)), plays=$($b.plays)"
}

Write-Host "`n=== Lines[0] points mapped to slots ==="
$line0 = $r.rank_lines[0]
Write-Host "  title: $($line0.title)"
foreach ($p in $line0.points) {
    $nd = $p.date.Substring(0,10)
    $idx = [array]::IndexOf($sortedDates, $nd)
    $x = 36 + $slotW * $idx + $slotW / 2
    Write-Host "  $nd -> slot $idx, centerX=$([math]::Round($x,1)), rank=$($p.rank)"
}
