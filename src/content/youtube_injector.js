(() => {
  const BUTTON_ID = "youtrex-download-btn";

  function createDownloadButton() {
    const btn = document.createElement("button");
    btn.id = BUTTON_ID;
    btn.className = "ytp-button youtrex-btn";
    btn.type = "button";
    btn.title = "Download with Youtrex";
    btn.setAttribute("aria-label", "Download with Youtrex");

    // Native-sized crisp download SVG
    btn.innerHTML = `
      <svg height="100%" viewBox="0 0 24 24" width="100%" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="padding: 11px; box-sizing: border-box;">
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
    if (!rightControls) return;

    // Already injected
    if (document.getElementById(BUTTON_ID)) return;

    const btn = createDownloadButton();

    // Autoplay button ke bilkul left mein insert karein
    const autoplayBtn = rightControls.querySelector(".ytp-autonav-toggle-button");
    if (autoplayBtn) {
      rightControls.insertBefore(btn, autoplayBtn);
    } else {
      rightControls.insertBefore(btn, rightControls.firstChild);
    }
  }

  // Initial try
  injectButton();

  // YouTube SPA navigation support
  window.addEventListener("yt-navigate-finish", injectButton);

  // Player DOM rebuild hone par dobara inject karein
  const observer = new MutationObserver(() => {
    if (window.location.pathname.startsWith("/watch") && !document.getElementById(BUTTON_ID)) {
      injectButton();
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });
})();