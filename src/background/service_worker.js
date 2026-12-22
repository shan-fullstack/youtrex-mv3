import { sanitizeFilename } from "../shared/utils.js";

const HELPER_URL = "http://127.0.0.1:3456";

chrome.runtime.onInstalled.addListener(() => {
  console.log("Youtrex installed.");
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "YOUTREX_DOWNLOAD_CLICK") return;

  const safeTitle = sanitizeFilename(message.title);
  const quality = message.quality || "720p";

  // Keep popup synced with the last clicked video
  chrome.storage.local.set({
    lastVideo: {
      title: safeTitle,
      url: message.url,
      requestedAt: Date.now(),
    },
  });

  fetch(`${HELPER_URL}/download`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: message.url, quality }),
  })
    .then((r) => r.json())
    .then((data) => {
      if (data.ok) {
        sendResponse({ ok: true, title: safeTitle, quality, dir: data.dir });
      } else {
        sendResponse({ ok: false, error: data.error || "Download failed" });
      }
    })
    .catch(() => {
      sendResponse({
        ok: false,
        error: "Helper server not running. Start it with: node server/index.mjs",
      });
    });

  return true; // keep message channel open for async response
});