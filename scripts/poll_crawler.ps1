for ($i = 1; $i -le 40; $i++) {
    Start-Sleep -Seconds 5
    try {
        $s = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/api/crawler/status'
        $o = $s.Content | ConvertFrom-Json
        Write-Host ('[' + $i + '] running=' + $o.item.running + ' status=' + $o.item.status + ' item_count=' + $o.item.item_count)
        if (-not $o.item.running) {
            Write-Host '  -> message:' $o.item.message
            break
        }
    } catch {
        Write-Host ('[' + $i + '] err: ' + $_.Exception.Message)
    }
}
