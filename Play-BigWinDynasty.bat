@echo off
cd /d "C:\Users\18108\BigCrownSports"
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:4790/api/health' -TimeoutSec 1 -UseBasicParsing; Start-Process 'http://127.0.0.1:4790/play/bigcrownsports-21c1a/' } catch { Start-Process 'http://127.0.0.1:4173'; npx vite preview --port 4173 }"
