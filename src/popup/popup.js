downloadBtn.addEventListener("click", () => {
  if (!currentVideo) return;

  const quality = qualityEl.value;
  downloadBtn.disabled = true;
  statusEl.textContent = `Downloading ${quality}...`;

  chrome.runtime.sendMessage(
    {
      type: "YOUTREX_DOWNLOAD_CLICK",
      url: currentVideo.url,
      title: currentVideo.title,
      quality,
    },
    (res) => {
      downloadBtn.disabled = false;
      if (res?.ok) {
        statusEl.textContent = `Saved to Downloads/Youtrex (${quality})`;
      } else {
        statusEl.textContent = res?.error || "Download failed.";
      }
    }
  );
});