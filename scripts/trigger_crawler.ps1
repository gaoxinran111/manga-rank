$ErrorActionPreference = 'Stop'

Write-Host '=== 触发真实爬虫 (mode=real) ==='
$body = @{ mode = 'real' } | ConvertTo-Json
$r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/api/crawler/run' -Method POST -ContentType 'application/json' -Body $body
Write-Host ('Status: ' + $r.StatusCode)
Write-Host $r.Content

Write-Host ''
Write-Host '=== 轮询状态 (最多 90 秒) ==='
for ($i = 1; $i -le 30; $i++) {
    Start-Sleep -Seconds 3
    try {
        $s = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/api/crawler/status' -Method GET
        $obj = $s.Content | ConvertFrom-Json
        $running = $obj.item.running
        $status = $obj.item.status
        $cnt = $obj.item.item_count
        Write-Host ("[{0:00}] running={1} status={2} item_count={3}" -f $i, $running, $status, $cnt)
        if (-not $running -and $i -gt 1) {
            Write-Host '  -> 最新 message:' $obj.item.message
            break
        }
    } catch {
        Write-Host ("[{0:00}] poll err: {1}" -f $i, $_.Exception.Message)
    }
}
