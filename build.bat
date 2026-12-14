@echo off
REM ORBIS 全栈构建（Windows）：build.bat [all^|web^|server]
setlocal
set ROOT=%~dp0
set TARGET=%1
if "%TARGET%"=="" set TARGET=all

if "%TARGET%"=="web"   goto web
if "%TARGET%"=="server" goto server
if "%TARGET%"=="all"   goto web

echo 用法：build.bat [all^|web^|server]
exit /b 1

:web
echo ===== [1/2] 前端（Vite）=====
cd /d "%ROOT%orbis-web"
if not exist node_modules (
  echo 首次构建，安装依赖…
  call npm install --no-audit --no-fund || exit /b 1
)
call npm run build || exit /b 1
echo 前端产物：%ROOT%orbis-web\dist
if "%TARGET%"=="web" goto done

:server
echo ===== [2/2] 后端（Maven）=====
cd /d "%ROOT%orbis-server"
call mvn -q -DskipTests clean package || exit /b 1
echo 后端产物：%ROOT%orbis-server\target

:done
echo ===== 构建完成 =====
endlocal
