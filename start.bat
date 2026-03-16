@echo off
echo.
echo  Installing dependencies (first time only)...
call npm install
echo.
echo  Starting CareLink...
echo.
node server.js
pause
