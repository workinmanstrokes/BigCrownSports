@echo off
setlocal
cd /d "C:\Users\18108\BigCrownSports"
curl -s -o nul -m 1 http://127.0.0.1:4895/api/health
if errorlevel 1 (
  start "Crown League Server" /min "C:\Program Files\nodejs\node.exe" "C:\Users\18108\BigCrownSports\server.cjs"
  ping 127.0.0.1 -n 2 >nul
)
if exist "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" (
  start "" "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --app=http://127.0.0.1:4895/?sport=basketball --window-size=1440,920
) else if exist "C:\Program Files\Google\Chrome\Application\chrome.exe" (
  start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --app=http://127.0.0.1:4895/?sport=basketball --window-size=1440,920
) else (
  start "" http://127.0.0.1:4895/?sport=basketball
)
exit /b 0
