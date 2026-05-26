# 漫剧榜单 - 一键安装依赖
# 用法：powershell -ExecutionPolicy Bypass -File scripts\setup.ps1

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
$Npm = 'npm.cmd'

Write-Host '==> [1/4] 检查环境' -ForegroundColor Cyan
foreach ($cmd in @('node', 'npm', 'python', 'docker')) {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
        Write-Warning "缺少 $cmd，部分步骤可能失败。请安装后重试。"
    } else {
        $ver = & $cmd --version 2>$null
        Write-Host ("  {0,-7} {1}" -f $cmd, $ver)
    }
}

Write-Host '==> [2/4] 复制 .env.example -> .env（如已存在则跳过）' -ForegroundColor Cyan
if (-not (Test-Path '.env')) {
    Copy-Item '.env.example' '.env'
    Write-Host '  已生成 .env'
} else {
    Write-Host '  .env 已存在，跳过'
}

Write-Host '==> [3/4] 安装后端依赖' -ForegroundColor Cyan
Push-Location backend
& $Npm install
Pop-Location

Write-Host '==> [4/4] 安装前端依赖' -ForegroundColor Cyan
Push-Location frontend
& $Npm install
Pop-Location

Write-Host ''
Write-Host '==> 爬虫依赖（可选，需要 Python 环境）' -ForegroundColor Cyan
$ans = Read-Host '是否安装爬虫 Python 依赖? (y/N)'
if ($ans -match '^[Yy]') {
    Push-Location crawler
    python -m pip install -r requirements.txt
    Pop-Location
}

Write-Host ''
Write-Host '✅ 完成。下一步：' -ForegroundColor Green
Write-Host '  1) docker compose up -d           # 启动本地 MySQL（自动建表）'
Write-Host '  2) python crawler\seed_mock.py    # 充 mock 数据（可选）'
Write-Host '  3) powershell scripts\dev.ps1     # 同时起后端 + 前端'
