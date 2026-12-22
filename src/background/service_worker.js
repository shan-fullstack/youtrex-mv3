import { sanitizeFilename } from "../shared/utils.js";

const HELPER_URL = "http://127.0.0.1:3456";

chrome.runtime.onInstalled.addListener(() => {
  console.log("Youtrex installed.");
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "YOUTREX_DOWNLOAD_CLICK") {
    const safeTitle = sanitizeFilename(message.title);
    const quality = message.quality || "720p";

    chrome.storage.local.set({
      lastVideo: { title: safeTitle, url: message.url, requestedAt: Date.now() },
    });

    fetch(`${HELPER_URL}/download`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: message.url, quality }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.ok) {
          sendResponse({ ok: true, jobId: data.jobId, title: safeTitle, quality, dir: data.dir });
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

    return true;
  }

  if (message?.type === "YOUTREX_CHECK_STATUS" && message.jobId) {
    fetch(`${HELPER_URL}/status/${message.jobId}`)
      .then((r) => r.json())
      .then((data) => sendResponse(data))
      .catch(() => sendResponse({ ok: false, error: "Helper unreachable" }));
    return true;
  }
});