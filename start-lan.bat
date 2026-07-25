@echo off
REM Force Expo / Metro to use this PC's Wi-Fi LAN IP (not 127.0.0.1)
REM so phones on the same network can open the app.

for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i /c:"IPv4 Address"') do (
  set "IP=%%a"
  goto :found
)

:found
set "IP=%IP: =%"
if "%IP%"=="" (
  echo Could not detect LAN IP. Falling back to expo --host lan
  npx expo start --host lan
  exit /b
)

echo Using LAN host: %IP%
set REACT_NATIVE_PACKAGER_HOSTNAME=%IP%
set EXPO_DEVTOOLS_LISTEN_ADDRESS=0.0.0.0
npx expo start --host lan
