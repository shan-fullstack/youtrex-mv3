const HELPER_URL = "http://127.0.0.1:3456";
const statusBadge = document.getElementById("server-status");
const activeBox = document.getElementById("active-video");
const videoTitle = document.getElementById("video-title");

async function checkHelper() {
  try {
    const res = await fetch(`${HELPER_URL}/health`);
    const data = await res.json();
    if (data?.ok) {
      statusBadge.textContent = "Ready";
      statusBadge.className = "badge ok";
      return;
    }
  } catch {
    // ignore
  }
  statusBadge.textContent = "Offline";
  statusBadge.className = "badge err";
}

async function loadActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || !tab.url.includes("youtube.com")) return;
  if (tab.url.includes("/watch") || tab.url.includes("/shorts/")) {
    videoTitle.textContent = (tab.title || "YouTube Video").replace(" - YouTube", "");
    activeBox.hidden = false;
  }
}

checkHelper();
loadActiveTab();