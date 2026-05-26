# 漫剧榜单 - 同时启动后端 + 前端
# 用法：
#   powershell -ExecutionPolicy Bypass -File scripts\dev.ps1
# 流程：
#   1) 自动确保 MySQL 容器已起
#   2) 在两个新的 PowerShell 窗口里分别 npm.cmd run dev

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
$Npm = 'npm.cmd'

# ---- 1. 起 MySQL ----
Write-Host '==> [1/3] 检查本地 MySQL 容器' -ForegroundColor Cyan
$running = $false
try {
    $state = (docker inspect -f '{{.State.Running}}' manga-rank-mysql 2>$null)
    if ($state -eq 'true') { $running = $true }
} catch {}

if (-not $running) {
    Write-Host '  容器未运行，执行 docker compose up -d ...'
    docker compose up -d
    Write-Host '  等待 MySQL 健康...'
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Seconds 2
        $hc = (docker inspect -f '{{.State.Health.Status}}' manga-rank-mysql 2>$null)
        if ($hc -eq 'healthy') { Write-Host '  ✅ MySQL 就绪'; break }
    }
} else {
    Write-Host '  ✅ 已在运行'
}

# ---- 2. 起后端 ----
Write-Host '==> [2/3] 启动后端 (新窗口, http://localhost:3000)' -ForegroundColor Cyan
$backCmd = "`$env:PORT='3000'; Set-Location '$Root\backend'; Write-Host '[backend] npm.cmd run dev' -ForegroundColor Yellow; $Npm run dev"
Start-Process powershell -ArgumentList '-NoExit', '-Command', $backCmd | Out-Null

# ---- 3. 起前端 ----
Write-Host '==> [3/3] 启动前端 (新窗口, http://localhost:3001)' -ForegroundColor Cyan
$frontCmd = "Set-Location '$Root\frontend'; Write-Host '[frontend] npm.cmd run dev' -ForegroundColor Yellow; $Npm run dev -- -p 3001"
Start-Process powershell -ArgumentList '-NoExit', '-Command', $frontCmd | Out-Null

Write-Host ''
Write-Host '✅ 已在两个新窗口启动。' -ForegroundColor Green
Write-Host '  后端 API : http://localhost:3000/api/health'
Write-Host '  前端页面 : http://localhost:3001'
Write-Host ''
Write-Host '提示：要让前端调用真实后端，请把 frontend/lib/api.ts 的 mock 切到 fetch，'
Write-Host '      或在 frontend/.env.local 设置 NEXT_PUBLIC_API_BASE=http://localhost:3000'
