import { sanitizeFilename } from "../shared/utils.js";

chrome.runtime.onInstalled.addListener(() => {
  console.log("Youtrex installed.");
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "YOUTREX_DOWNLOAD_CLICK") {
    const safeTitle = sanitizeFilename(message.title);
    console.log("Download requested:", {
      title: safeTitle,
      url: message.url,
      tabId: sender.tab?.id,
    });

    // Save last clicked video so the popup can display it
    chrome.storage.local.set({
      lastVideo: {
        title: safeTitle,
        url: message.url,
        requestedAt: Date.now(),
      },
    });

    sendResponse({ ok: true, title: safeTitle });
    return true;
  }
});