@echo off
title Install Crown League to Samsung Galaxy S25 Ultra (USB)
echo =========================================================
echo   CROWN LEAGUE - SAMSUNG S25 ULTRA USB ADB INSTALLER
echo =========================================================
echo Make sure USB Debugging is enabled on your S25 Ultra and
echo tap "Allow" on the phone screen if prompted.
echo.
"C:\Users\18108\AppData\Local\Android\Sdk\platform-tools\adb.exe" devices
echo.
"C:\Users\18108\AppData\Local\Android\Sdk\platform-tools\adb.exe" install -r "C:\Users\18108\Downloads\CrownLeague-S25Ultra.apk"
echo.
echo Launching Crown League on your Galaxy S25 Ultra...
"C:\Users\18108\AppData\Local\Android\Sdk\platform-tools\adb.exe" shell am start -n com.bigwindynasty.sports/.MainActivity
echo.
pause
