# Youtrex MV3

![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)
![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-10B981)
![Chromium](https://img.shields.io/badge/Browser-Chrome%20%7C%20Edge%20%7C%20Brave-0F172A)
![License](https://img.shields.io/badge/License-MIT-blue)

A lightweight, **zero-dependency Chrome Manifest V3** extension for YouTube quality selection and downloads—built with plain ES modules, native player controls, and minimal overhead.

### Highlights

- **In-player download button:** Injects a native-style download icon directly to the left of YouTube's autoplay toggle inside `.ytp-right-controls`.
- **SPA-aware injection:** Tracks YouTube client-side navigation (`yt-navigate-finish`) and player DOM rebuilds via `MutationObserver` so the button stays attached across videos.
- **Popup UI & quality selector:** Clean dark popup displaying the active video title/URL with quality options (`1080p`, `720p`, `480p`, and `Audio Only`).
- **Local state sync:** Uses `chrome.storage.local` to pass the last clicked video from the player straight to the popup.
- **Zero external dependencies:** Built directly on modern browser APIs without bundlers or third-party runtime packages.

## Setup

```bash
git clone [https://github.com/shan-fullstack/youtrex-mv3.git](https://github.com/shan-fullstack/youtrex-mv3.git)
cd youtrex-mv3
```

To load it in Chrome:

1. Open `chrome://extensions`.
2. Turn on Developer mode.
3. Click Load unpacked and pick the `youtrex-mv3` folder.

## What it includes

- `manifest.json` configured for Manifest V3 with `activeTab`, `downloads`, `storage`, and `scripting` permissions scoped to `*://*.youtube.com/*`.
- `src/content/youtube_injector.js` to inject a native `.ytp-button` SVG download icon before `.ytp-autonav-toggle-button` on `/watch` and `/shorts/` pages.
- `src/background/service_worker.js` as an ES module service worker handling `YOUTREX_DOWNLOAD_CLICK` messages and persisting `lastVideo` metadata.
- `src/popup/` (`popup.html`, `popup.css`, `popup.js`) for the dark-themed popup interface, active tab detection, and quality selection.
- `src/shared/utils.js` with zero-dependency helpers (`extractVideoId`, `sanitizeFilename`, and `formatBytes`).

## Limitations

- Download queuing and UI wiring are in place, but direct media stream extraction/muxing (such as combining adaptive 1080p video and audio streams) is not yet implemented.
- Chrome Web Store policies restrict YouTube video downloading extensions, so this repository is intended for local unpacked use in Developer mode.
- YouTube frequently updates its player DOM classes, which may occasionally require selector updates in `youtube_injector.js`.

## Maintainer

Zeeshan Ali (Shan), [@shan-fullstack](https://github.com/shan-fullstack), shan.fullstack@gmail.com

## License

MIT. See [LICENSE](LICENSE).