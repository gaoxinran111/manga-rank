$ErrorActionPreference = 'Continue'
$src = 'https://p3-reading-sign.fqnovelpic.com/novel-pic/b37d845e4a294c2725660e755e2abdb1~tplv-81nmtwyey9-superreso-aifit:600:0.heic?lk3s=ae45642e&x-expires=1784553428&x-signature=7niaRXykW0a3TXJfGiBiDT1ufD0%3D'

$candidates = @(
    $src,
    ($src -replace '\.heic\?', '.jpeg?'),
    ($src -replace '\.heic\?', '.webp?'),
    ($src -replace '~tplv-[^?]+', ''),                          # 去掉 tplv 模板
    ($src -replace 'superreso-aifit:600:0\.heic', 'origin')     # 原图 origin
)
foreach ($u in $candidates) {
    try {
        $h = Invoke-WebRequest -UseBasicParsing -Method Head -Uri $u -TimeoutSec 8
        Write-Host ("OK status=$($h.StatusCode)  ctype=$($h.Headers['Content-Type'])`n  URL=$u`n")
    } catch {
        Write-Host ("FAIL $($_.Exception.Message)`n  URL=$u`n")
    }
}
