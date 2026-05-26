$ErrorActionPreference = 'Stop'

$w = Invoke-RestMethod 'http://127.0.0.1:3000/api/rankings?period=week&category=all&limit=10'
$m = Invoke-RestMethod 'http://127.0.0.1:3000/api/rankings?period=month&category=all&limit=10'

Write-Host '=== WEEK ==='
Write-Host ("window_days={0}  total={1}" -f $w.window_days, $w.total)
$w.items | Select-Object rank, @{n='avg_score';e={[math]::Round($_.score,2)}}, days_in_window, title | Format-Table -AutoSize

Write-Host '=== MONTH ==='
Write-Host ("window_days={0}  total={1}" -f $m.window_days, $m.total)
$m.items | Select-Object rank, @{n='avg_score';e={[math]::Round($_.score,2)}}, days_in_window, title | Format-Table -AutoSize

# 计算两个 Top10 的标题列表是否完全一致
$wTitles = ($w.items | Select-Object -ExpandProperty title) -join '|'
$mTitles = ($m.items | Select-Object -ExpandProperty title) -join '|'
Write-Host ("Top10 顺序完全相同？ {0}" -f ($wTitles -eq $mTitles))
