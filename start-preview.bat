@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Career Radar 本地预览启动器

echo.
echo  ══════════════════════════════════════════════════════
echo   个人求职雷达 · 本地预览一键启动（新版 MOOWORK 界面）
echo  ══════════════════════════════════════════════════════
echo.

rem ---------- 1. 检查 Node.js ----------
where node >nul 2>nul
if errorlevel 1 (
  echo  [错误] 未检测到 Node.js。
  echo         请先安装 Node.js 24（https://nodejs.org），安装后重新双击本脚本。
  echo.
  pause
  exit /b 1
)
for /f "delims=v." %%v in ('node --version') do set NODE_MAJOR=%%v
if %NODE_MAJOR% LSS 18 (
  echo  [错误] 当前 Node 版本过低（node --version 输出），项目需要 Node 18 及以上，推荐 Node 24。
  echo.
  pause
  exit /b 1
)
if %NODE_MAJOR% LSS 24 (
  echo  [提示] 当前 Node 主版本为 %NODE_MAJOR%，项目已用 Node 24 核验，建议升级后再使用。
)
echo  [1/4] Node.js 已就绪（主版本 %NODE_MAJOR%）。

rem ---------- 2. 检查并安装依赖 ----------
if not exist node_modules (
  echo  [2/4] 首次运行，正在安装依赖（npm ci，需要联网，约 1-3 分钟）...
  call npm ci
  if errorlevel 1 (
    echo.
    echo  [错误] 依赖安装失败。请检查网络后重新双击本脚本。
    pause
    exit /b 1
  )
) else (
  echo  [2/4] 依赖已存在，跳过安装。
)

rem ---------- 3. 构建 dist（dist 不入库，每次启动都重建，确保与源码一致） ----------
echo  [3/4] 正在构建页面与后端模块...
node build.mjs dist\offline.html
if errorlevel 1 (
  echo.
  echo  [错误] 构建失败，请把上方报错发给负责人。
  pause
  exit /b 1
)
echo        构建完成。

rem ---------- 4. 启动本地预览服务（前端 /app/ 新版界面 + 后端 API 同端口） ----------
set PORT=18777
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort %PORT% -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }" >nul 2>nul
if not errorlevel 1 (
  echo  [4/4] 端口 %PORT% 已有服务在运行，直接打开页面...
  goto open
)
start "Career Radar 本地预览服务（关闭此窗口即停止）" /min cmd /c "node scripts\preview-career-profile.mjs %PORT%"
echo  [4/4] 正在启动本地预览服务（已最小化到任务栏）...

set /a WAIT=0
:waitloop
timeout /t 1 /nobreak >nul
set /a WAIT+=1
powershell -NoProfile -Command "$ProgressPreference='SilentlyContinue'; try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:%PORT%/' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } } catch {}; exit 1" >nul 2>nul
if not errorlevel 1 goto open
if %WAIT% GEQ 30 (
  echo.
  echo  [错误] 服务 30 秒内未就绪。请确认 Node 版本、端口未被占用后重试，或把报错发给负责人。
  pause
  exit /b 1
)
goto waitloop

:open
if not defined CR_NO_BROWSER (
  start "" "http://127.0.0.1:%PORT%/app/"
)
echo.
echo  ✓ 已就绪：新版界面 http://127.0.0.1:%PORT%/app/ （旧版工作台 http://127.0.0.1:%PORT%/）
echo    未配置 DeepSeek Key 时使用演示模式；停止服务请关闭最小化的服务窗口。
echo.
pause
