@echo off
title Deploy DocuFlow to Firebase Hosting
color 0b
echo ======================================================================
echo             DocuFlow 1-Click Deployment to Firebase Hosting
echo ======================================================================
echo.
echo Project: first-project-1f568
echo Target:  https://first-project-1f568.web.app
echo.

cd /d "%~dp0frontend"

echo [1/3] Authorizing Firebase...
echo A browser window will pop up. Just click your Google account to log in.
echo.
call firebase login
if %errorlevel% neq 0 (
  echo.
  echo [!] Login was cancelled or failed. Please try running deploy.bat again.
  pause
  exit /b %errorlevel%
)

echo.
echo [2/3] Building production bundle...
call npm run build
if %errorlevel% neq 0 (
  echo.
  echo [!] Build failed. Please check errors above.
  pause
  exit /b %errorlevel%
)

echo.
echo [3/3] Deploying to Firebase Hosting...
call firebase deploy --only hosting
if %errorlevel% neq 0 (
  echo.
  echo [!] Deploy failed. Please check errors above.
  pause
  exit /b %errorlevel%
)

echo.
echo ======================================================================
echo                     CONGRATULATIONS! DEPLOYED!
echo ======================================================================
echo.
echo Your website is now live worldwide at:
echo   https://first-project-1f568.web.app
echo   https://first-project-1f568.firebaseapp.com
echo.
echo Anyone around the world can now use DocuFlow!
echo ======================================================================
echo.
pause
