import { extractVideoId } from "../shared/utils.js";

const titleEl = document.getElementById("video-title");
const urlEl = document.getElementById("video-url");
const qualityEl = document.getElementById("quality");
const downloadBtn = document.getElementById("download-btn");
const statusEl = document.getElementById("status");

let currentVideo = null;

async function loadCurrentVideo() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (tab?.url && extractVideoId(tab.url)) {
    currentVideo = {
      title: tab.title?.replace(" - YouTube", "").trim() || "YouTube Video",
      url: tab.url,
    };
  } else {
    const { lastVideo } = await chrome.storage.local.get("lastVideo");
    if (lastVideo?.url) {
      currentVideo = lastVideo;
    }
  }

  if (currentVideo) {
    titleEl.textContent = currentVideo.title;
    urlEl.textContent = currentVideo.url;
    downloadBtn.disabled = false;
  }
}

downloadBtn.addEventListener("click", () => {
  if (!currentVideo) return;

  const quality = qualityEl.value;
  statusEl.textContent = `Queued ${quality} download...`;

  chrome.runtime.sendMessage(
    {
      type: "YOUTREX_DOWNLOAD_CLICK",
      url: currentVideo.url,
      title: currentVideo.title,
      quality,
    },
    (res) => {
      if (res?.ok) {
        statusEl.textContent = `Ready: ${res.title} (${quality})`;
      } else {
        statusEl.textContent = "Could not queue download.";
      }
    }
  );
});

loadCurrentVideo();