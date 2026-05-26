$r = Invoke-RestMethod 'http://127.0.0.1:3000/api/trends'
Write-Host ("trending=" + $r.trending.Count + " longest=" + $r.longest.Count + " series=" + $r.series.Count)
if ($r.trending.Count -gt 0) {
    $r.trending[0..2] | Select-Object id, play_delta, title | Format-Table -AutoSize
}
if ($r.series.Count -gt 0) {
    $r.series | Select-Object date, plays | Format-Table -AutoSize
}
