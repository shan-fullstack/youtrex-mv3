# Youtrex (MV3)

A lightweight Chrome Manifest V3 extension for downloading YouTube video and audio directly using a local Node.js helper server (`http://127.0.0.1:3456`).

## Features

- **Local Helper Backend:** Runs cleanly on your own PC via Node.js—no external cloud servers, no card required, and avoids datacenter IP blocks.
- **Portable 1-Click Setup (Windows):** Works from whichever folder you extract or clone it into (`%~dp0`).
- **Silent Background Execution:** Runs hidden on Windows startup via VBScript with zero visible console window.
- **Real-Time Progress:** Tracks download progress cleanly from the local helper.

---

## Quick Installation (Windows — 1-Click)

1. Download or clone this repository to any folder on your PC:
   ```powershell
   git clone https://github.com/shan-fullstack/youtrex-mv3.git
   ```
2. Double-click **`install.bat`** inside the folder.
   - Checks if **Node.js** is installed (attempts automatic LTS install via `winget` if missing).
   - Runs `npm install` automatically if `package.json` exists and `node_modules` is missing.
   - Registers **`run-hidden.vbs`** in Windows Startup (`shell:startup`) so the local helper runs silently in the background on boot.
   - Starts the helper server right away at `http://127.0.0.1:3456`.
   - Copies the extension folder path to your clipboard and opens `chrome://extensions/`.
3. In Chrome:
   - Turn on **Developer mode** (top-right).
   - Click **Load unpacked**.
   - Press `Ctrl + V` and hit **Enter** to load the extension.

---

## Project Launcher Files

- **`install.bat`** — One-time portable installer (auto-checks Node.js & dependencies, adds Startup shortcut, opens Chrome).
- **`run-hidden.vbs`** — Runs the helper silently with zero visible console window.
- **`start-youtrex.bat`** — Portable launcher (`%~dp0`) that starts `node server/index.mjs` from whichever folder it lives in.

---

## Manual Start (Optional)

If you prefer to run the helper manually in a terminal:

```powershell
node server/index.mjs
```

Health check: open `http://127.0.0.1:3456/health` (or `/api/health`) in your browser.

---

## Uninstall / Stop Background Helper

1. Press `Win + R`, type `shell:startup`, and delete **`YoutrexHelper.lnk`**.
2. Open Task Manager (`Ctrl + Shift + Esc`) and end the **`node.exe`** process running the helper (or restart your PC).
3. Remove the extension from `chrome://extensions/`.

---

## Author

- **Zeeshan Ali** — [shan-fullstack](https://github.com/shan-fullstack)

## License

MIT