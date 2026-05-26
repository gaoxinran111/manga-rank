$ErrorActionPreference = 'Continue'
$r = Invoke-WebRequest -UseBasicParsing 'http://localhost:3000/api/rankings?category=all&period=day&limit=3'
$j = $r.Content | ConvertFrom-Json
foreach ($it in $j.items[0..2]) {
    if (-not $it.cover_url) {
        Write-Host ("rank=$($it.rank)  <no cover>")
        continue
    }
    $proxy = 'http://localhost:3000/api/img-proxy?url=' + [System.Web.HttpUtility]::UrlEncode($it.cover_url)
    try {
        $start = Get-Date
        $h = Invoke-WebRequest -UseBasicParsing -Uri $proxy -TimeoutSec 60
        $ms = [int]((Get-Date) - $start).TotalMilliseconds
        Write-Host ("rank=$($it.rank)  status=$($h.StatusCode)  ctype=$($h.Headers['Content-Type'])  bytes=$($h.RawContentLength)  cache=$($h.Headers['X-Cover-Cache'])  ${ms}ms")
    } catch {
        Write-Host ("rank=$($it.rank)  ERR=$($_.Exception.Message)")
    }
}

# 测一次缓存命中
Write-Host ""
Write-Host "== 再请求一次第 1 张测缓存 HIT =="
$proxy = 'http://localhost:3000/api/img-proxy?url=' + [System.Web.HttpUtility]::UrlEncode($j.items[0].cover_url)
$start = Get-Date
$h = Invoke-WebRequest -UseBasicParsing -Uri $proxy -TimeoutSec 30
$ms = [int]((Get-Date) - $start).TotalMilliseconds
Write-Host ("status=$($h.StatusCode)  ctype=$($h.Headers['Content-Type'])  bytes=$($h.RawContentLength)  cache=$($h.Headers['X-Cover-Cache'])  ${ms}ms")
