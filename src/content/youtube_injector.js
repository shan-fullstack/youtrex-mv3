(() => {
  const BUTTON_ID = "youtrex-download-btn";

  function createDownloadButton() {
    const btn = document.createElement("button");
    btn.id = BUTTON_ID;
    btn.className = "ytp-button youtrex-btn";
    btn.type = "button";
    btn.title = "Download with Youtrex";
    btn.setAttribute("aria-label", "Download with Youtrex");
    btn.setAttribute("data-priority", "2");
    btn.setAttribute("data-tooltip-title", "Download with Youtrex");
    btn.style.display = "inline-flex";
    btn.style.alignItems = "center";
    btn.style.justifyContent = "center";

    // Matches YouTube's 24x24 white icon style
    btn.innerHTML = `
      <svg height="24" viewBox="0 0 24 24" width="24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
        <polyline points="7 10 12 15 17 10"></polyline>
        <line x1="12" y1="15" x2="12" y2="3"></line>
      </svg>
    `;

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const videoUrl = window.location.href;
      const title =
        document.querySelector("h1.ytd-watch-metadata yt-formatted-string")?.textContent?.trim() ||
        document.title.replace(" - YouTube", "").trim();

      chrome.runtime.sendMessage({
        type: "YOUTREX_DOWNLOAD_CLICK",
        url: videoUrl,
        title,
      });
    });

    return btn;
  }

  function injectButton() {
    const rightControls = document.querySelector(".ytp-right-controls");
    if (!rightControls || document.getElementById(BUTTON_ID)) return;

    const btn = createDownloadButton();

    // New YouTube layout: .ytp-right-controls-left > button.ytp-autonav-toggle
    const leftGroup = rightControls.querySelector(".ytp-right-controls-left") || rightControls;
    const autoplayBtn = leftGroup.querySelector("button.ytp-autonav-toggle");

    if (autoplayBtn && autoplayBtn.parentNode) {
      autoplayBtn.parentNode.insertBefore(btn, autoplayBtn);
    } else {
      leftGroup.insertBefore(btn, leftGroup.firstChild);
    }
  }

  injectButton();
  window.addEventListener("yt-navigate-finish", injectButton);

  const observer = new MutationObserver(() => {
    if (window.location.pathname.startsWith("/watch") && !document.getElementById(BUTTON_ID)) {
      injectButton();
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
})();