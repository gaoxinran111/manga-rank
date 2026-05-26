$r = Invoke-RestMethod 'http://127.0.0.1:3000/api/rankings?period=day&category=all&limit=5'
$r.items | Select-Object rank, @{n='rank_change';e={$_.rank_change}}, published_at, last_on_list, title | Format-Table -AutoSize
