@echo off
set "EXT_DIR=%~dp0"
set "STARTUP=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"

:: 1. Create a shortcut in Windows Startup so the helper runs hidden on boot
powershell -NoProfile -Command "$s=(New-Object -COM WScript.Shell).CreateShortcut('%STARTUP%\YoutrexHelper.lnk');$s.TargetPath='%EXT_DIR%run-hidden.vbs';$s.WorkingDirectory='%EXT_DIR%';$s.Save()"

:: 2. Start the hidden helper right now
wscript "%EXT_DIR%run-hidden.vbs"

:: 3. Copy extension folder path and open Chrome Extensions page
powershell -NoProfile -Command "Set-Clipboard -Value '%EXT_DIR%'"
start "" chrome.exe "chrome://extensions/"

echo.
echo Youtrex Helper installed and running hidden in the background.
echo Your extension folder path is copied to the clipboard.
echo In Chrome: Enable Developer mode, click "Load unpacked", and press Ctrl+V.
pause