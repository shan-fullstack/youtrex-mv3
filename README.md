# Youtrex MV3

![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)
![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-10B981)
![Chromium](https://img.shields.io/badge/Browser-Chrome%20%7C%20Edge%20%7C%20Brave-0F172A)
![License](https://img.shields.io/badge/License-MIT-blue)

A lightweight, **zero-dependency Chrome Manifest V3** extension for YouTube quality selection and downloads—built with plain ES modules, native player controls, and a local Node.js helper (`server/index.mjs`) powered by **yt-dlp** and **FFmpeg**.

### Highlights

- **In-player download button:** Injects a native-style download icon directly inside `.ytp-right-controls` on `/watch` videos and inside `ytd-shorts-player-controls` (right before `#closed-captioning-button-container`) on `/shorts/`.
- **YouTube-native dark menu:** Opens a translucent dark dropdown (`rgba(15, 15, 15, 0.90)` with blur) featuring nested **Video** (available resolutions from 8K / 4K / 2K / Full HD down to lower qualities with file sizes) and **Audio** (`MP3 • Best Quality` plus available M4A / WEBM bitrates) submenus.
- **Fast format fetching & caching:** Loads available formats rapidly via YouTube's InnerTube API (with automatic `yt-dlp -J` fallback), prefetches on navigation, and caches per video URL.
- **Real downloads & live progress:** Executes downloads, audio extraction, and stream merging via **yt-dlp** and **FFmpeg**, displaying live percentage progress and completion toasts directly on the page.
- **SPA-aware & auto-closing:** Tracks YouTube client-side navigation (`yt-navigate-finish`), player DOM rebuilds via `MutationObserver`, and automatically hides the menu on scroll or window resize.
- **Zero external dependencies:** Uses only built-in browser and Node.js APIs with no bundlers or third-party runtime packages.

## Prerequisites

Make sure the following are installed and available in your system `PATH`:

- **Node.js** (v18+ recommended; uses built-in `fetch` and `node:http`)
- **yt-dlp** — handles video/audio downloads and fallback format listing
- **FFmpeg** — merges adaptive video/audio streams into `.mp4` and converts audio to `.mp3`

Quick check in terminal:

```powershell
node -v
yt-dlp --version
ffmpeg -version
```

## Setup

```bash
git clone https://github.com/shan-fullstack/youtrex-mv3.git
cd youtrex-mv3
```

To load the extension in Chrome:

1. Open `chrome://extensions`.
2. Turn on Developer mode.
3. Click Load unpacked and pick the `youtrex-mv3` folder.

To start the local helper server:

```powershell
node server/index.mjs
```

The helper runs at `http://127.0.0.1:3456` and saves completed downloads to `C:\Users\<YourUsername>\Downloads\Youtrex`.

## What it includes

- `manifest.json` configured for Manifest V3 with `activeTab`, `downloads`, `storage`, and `scripting` permissions scoped to `*://*.youtube.com/*`.
- `server/index.mjs` local Node.js HTTP helper providing `/health`, `/formats` (InnerTube + `yt-dlp` fallback), `/download`, and `/status/:jobId` for real-time progress polling.
- `src/content/youtube_injector.js` to inject the download button on `/watch` and `/shorts/` pages, render the translucent dark Video/Audio submenu, prefetch/cache formats, hide the menu on scroll/resize, and show live progress toasts.
- `src/background/service_worker.js` as an ES module service worker routing `YOUTREX_GET_FORMATS`, `YOUTREX_DOWNLOAD_CLICK`, and `YOUTREX_CHECK_STATUS` messages to the local helper and persisting `lastVideo` metadata.
- `src/popup/` (`popup.html`, `popup.css`, `popup.js`) for the dark-themed popup interface, active tab detection, and quick quality selection.
- `src/shared/utils.js` with zero-dependency helpers (`extractVideoId`, `sanitizeFilename`, and `formatBytes`).

## Limitations

- Requires the local Node.js helper (`node server/index.mjs`) to be running along with `yt-dlp` and `FFmpeg` on your system `PATH`.
- Chrome Web Store policies restrict YouTube video downloading extensions, so this repository is intended for local unpacked use in Developer mode.
- YouTube frequently updates its player DOM classes and InnerTube API responses, which may occasionally require selector updates in `youtube_injector.js` or relying on the `yt-dlp` fallback.

## Maintainer

Zeeshan Ali (Shan), [@shan-fullstack](https://github.com/shan-fullstack), shan.fullstack@gmail.com

## License

MIT. See [LICENSE](LICENSE).