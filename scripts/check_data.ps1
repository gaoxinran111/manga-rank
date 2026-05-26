$ErrorActionPreference = 'Stop'
$resp = Invoke-WebRequest -UseBasicParsing 'http://localhost:3000/api/rankings?category=all&sort=score&limit=200&offset=0' -TimeoutSec 8
$json = $resp.Content | ConvertFrom-Json
$all = $json.items
$hg = $all | Where-Object { $_.source_id -like 'HG*' }
$real = $all | Where-Object { $_.source_id -notlike 'HG*' }
Write-Host ('date    : ' + $json.date)
Write-Host ('total   : ' + $json.total)
Write-Host ('returned: ' + $all.Count)
Write-Host ('HG fake : ' + $hg.Count)
Write-Host ('real src: ' + $real.Count)
Write-Host '--- HG samples (假数据) ---'
$hg | Select-Object -First 10 | ForEach-Object {
  Write-Host ('  rank=' + $_.rank + '  ' + $_.source_id + '  ' + $_.title + '  author=' + $_.author)
}
Write-Host '--- real samples (真数据) ---'
$real | Select-Object -First 5 | ForEach-Object {
  Write-Host ('  rank=' + $_.rank + '  ' + $_.source_id + '  ' + $_.title + '  author=' + $_.author)
}
