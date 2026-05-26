$r = Invoke-RestMethod 'http://127.0.0.1:3000/api/trends'
Write-Host ("dates=" + $r.dates.Count + " rank_lines=" + $r.rank_lines.Count + " daily_bars=" + $r.daily_bars.Count)
Write-Host ("fastest_rise=" + $r.fastest_rise.Count + " fastest_fall=" + $r.fastest_fall.Count + " trend_table=" + $r.trend_table.Count)
Write-Host ("stats: period=" + $r.stats.period_days + " tracked=" + $r.stats.tracked_count + " sustained=" + $r.stats.sustained_count + " late_rush=" + $r.stats.late_rush_count)
if ($r.rank_lines.Count -gt 0) {
    Write-Host "`nSample rank_line:"
    $r.rank_lines[0] | Select-Object work_id, title | Format-Table -AutoSize
    Write-Host ("points count: " + $r.rank_lines[0].points.Count)
}
