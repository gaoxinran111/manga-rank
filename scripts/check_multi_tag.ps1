$r = Invoke-RestMethod 'http://127.0.0.1:3000/api/rankings?period=day&category=all&tag=%E9%80%86%E8%A2%AD,%E7%A9%BF%E8%B6%8A&limit=5'
Write-Host ("total=" + $r.total)
$r.items | Select-Object rank, title | Format-Table -AutoSize
