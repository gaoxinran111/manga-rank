###############################################################################
# 漫剧排行榜 - 智能上传准备脚本
# 用途: 创建清理后的 deploy_upload 目录，排除所有大文件
# 使用: .\prepare-upload.ps1
###############################################################################

$ErrorActionPreference = "Stop"

# 颜色输出函数
function Write-Info {
    Write-Host "[INFO] $args" -ForegroundColor Green
}

function Write-Warn {
    Write-Host "[WARN] $args" -ForegroundColor Yellow
}

function Write-Error {
    Write-Host "[ERROR] $args" -ForegroundColor Red
}

# 获取项目根目录
$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$UploadDir = Join-Path $ProjectRoot "deploy_upload"

Write-Info "========================================="
Write-Info "准备上传文件..."
Write-Info "项目根目录: $ProjectRoot"
Write-Info "上传目录: $UploadDir"
Write-Info "========================================="

# 清理旧的上传目录
if (Test-Path $UploadDir) {
    Write-Info "清理旧的上传目录..."
    Remove-Item -Path $UploadDir -Recurse -Force
}

# 创建新的上传目录
Write-Info "创建新的上传目录..."
New-Item -Path $UploadDir -ItemType Directory -Force | Out-Null

# 1. 复制后端（排除 node_modules、.cover-cache、dist、日志）
Write-Info "复制后端文件..."
New-Item -Path "$UploadDir\backend" -ItemType Directory -Force | Out-Null
Copy-Item -Path "$ProjectRoot\backend\src" -Destination "$UploadDir\backend\src" -Recurse -Force
Copy-Item -Path "$ProjectRoot\backend\package.json" -Destination "$UploadDir\backend\" -Force
Copy-Item -Path "$ProjectRoot\backend\package-lock.json" -Destination "$UploadDir\backend\" -Force
Copy-Item -Path "$ProjectRoot\backend\tsconfig.json" -Destination "$UploadDir\backend\" -Force
Write-Info "  ✓ 已排除: node_modules, .cover-cache, dist, *.log"

# 2. 复制前端（排除 node_modules、.next、out、日志）
Write-Info "复制前端文件..."
New-Item -Path "$UploadDir\frontend" -ItemType Directory -Force | Out-Null
Copy-Item -Path "$ProjectRoot\frontend\app" -Destination "$UploadDir\frontend\app" -Recurse -Force
Copy-Item -Path "$ProjectRoot\frontend\components" -Destination "$UploadDir\frontend\components" -Recurse -Force
Copy-Item -Path "$ProjectRoot\frontend\lib" -Destination "$UploadDir\frontend\lib" -Recurse -Force
Copy-Item -Path "$ProjectRoot\frontend\scripts" -Destination "$UploadDir\frontend\scripts" -Recurse -Force
Copy-Item -Path "$ProjectRoot\frontend\*.json" -Destination "$UploadDir\frontend\" -Force -ErrorAction SilentlyContinue
Copy-Item -Path "$ProjectRoot\frontend\*.js" -Destination "$UploadDir\frontend\" -Force -ErrorAction SilentlyContinue
Copy-Item -Path "$ProjectRoot\frontend\*.ts" -Destination "$UploadDir\frontend\" -Force -ErrorAction SilentlyContinue
Copy-Item -Path "$ProjectRoot\frontend\.env.local" -Destination "$UploadDir\frontend\" -Force -ErrorAction SilentlyContinue
Write-Info "  ✓ 已排除: node_modules, .next, out, *.log"

# 3. 复制爬虫（排除 __pycache__、.venv）
Write-Info "复制爬虫文件..."
New-Item -Path "$UploadDir\crawler" -ItemType Directory -Force | Out-Null
Copy-Item -Path "$ProjectRoot\crawler\scrapers" -Destination "$UploadDir\crawler\scrapers" -Recurse -Force
Copy-Item -Path "$ProjectRoot\crawler\*.py" -Destination "$UploadDir\crawler\" -Force
Copy-Item -Path "$ProjectRoot\crawler\requirements.txt" -Destination "$UploadDir\crawler\" -Force
Write-Info "  ✓ 已排除: __pycache__, *.pyc, .venv"

# 4. 复制数据目录
Write-Info "复制数据文件..."
Copy-Item -Path "$ProjectRoot\data" -Destination "$UploadDir\data" -Recurse -Force -ErrorAction SilentlyContinue

# 5. 复制部署配置
Write-Info "复制部署配置..."
Copy-Item -Path "$ProjectRoot\deploy" -Destination "$UploadDir\deploy" -Recurse -Force

# 6. 复制环境配置文件
Write-Info "复制环境配置..."
if (Test-Path "$ProjectRoot\.env") {
    Copy-Item -Path "$ProjectRoot\.env" -Destination "$UploadDir\" -Force
}
if (Test-Path "$ProjectRoot\.env.example") {
    Copy-Item -Path "$ProjectRoot\.env.example" -Destination "$UploadDir\" -Force
}

# 计算大小
$SizeBefore = (Get-ChildItem -Path $ProjectRoot -Recurse -File | Measure-Object -Property Length -Sum).Sum / 1MB
$SizeAfter = (Get-ChildItem -Path $UploadDir -Recurse -File | Measure-Object -Property Length -Sum).Sum / 1MB

Write-Info "========================================="
Write-Info "上传准备完成!"
Write-Info "========================================="
Write-Info "原始项目大小: $([math]::Round($SizeBefore, 2)) MB"
Write-Info "上传目录大小: $([math]::Round($SizeAfter, 2)) MB"
Write-Info "节省空间: $([math]::Round($SizeBefore - $SizeAfter, 2)) MB ($([math]::Round(($SizeBefore - $SizeAfter) / $SizeBefore * 100, 1))%)"
Write-Info "========================================="
Write-Info ""
Write-Info "下一步: 上传到服务器"
Write-Info "scp -r deploy_upload/* root@110.42.251.248:/opt/manga-rank/"
Write-Info ""
