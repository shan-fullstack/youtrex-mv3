@echo off
set "EXT_DIR=%~dp0"
set "STARTUP=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"

cd /d "%EXT_DIR%"

:: 1. Check if Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo Node.js nahi mila. Winget se install karne ki koshish kar raha hoon...
    winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
    if %errorlevel% neq 0 (
        echo Please Node.js manually install karein: https://nodejs.org/
        start "" "https://nodejs.org/"
        pause
        exit /b
    )
)

:: 2. Install npm dependencies automatically if package.json exists and node_modules is missing
if exist "%EXT_DIR%package.json" (
    if not exist "%EXT_DIR%node_modules" (
        echo Dependencies download ho rahi hain...
        call npm install
    )
)

:: 3. Create a shortcut in Windows Startup so the helper runs hidden on boot
powershell -NoProfile -Command "$s=(New-Object -COM WScript.Shell).CreateShortcut('%STARTUP%\YoutrexHelper.lnk');$s.TargetPath='%EXT_DIR%run-hidden.vbs';$s.WorkingDirectory='%EXT_DIR%';$s.Save()"

:: 4. Start the hidden helper right now
wscript "%EXT_DIR%run-hidden.vbs"

:: 5. Copy extension folder path and open Chrome Extensions page
powershell -NoProfile -Command "Set-Clipboard -Value '%EXT_DIR%'"
start "" chrome.exe "chrome://extensions/"

echo.
echo Youtrex Helper installed and running hidden in the background.
echo Your extension folder path is copied to the clipboard.
echo In Chrome: Enable Developer mode, click "Load unpacked", and press Ctrl+V.
pause