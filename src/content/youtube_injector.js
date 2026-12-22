(() => {
  const BUTTON_ID = "youtrex-download-btn";
  const SHORTS_BUTTON_ID = "youtrex-shorts-download-btn";
  const MENU_ID = "youtrex-quality-menu";
  const TOAST_ID = "youtrex-toast";

  function showToast(text, isError = false, autoHideMs = 0) {
    let toast = document.getElementById(TOAST_ID);
    if (!toast) {
      toast = document.createElement("div");
      toast.id = TOAST_ID;
      Object.assign(toast.style, {
        position: "fixed",
        bottom: "24px",
        right: "24px",
        zIndex: "999999",
        background: "#0d1117",
        color: "#f8fafc",
        border: "1px solid #30363d",
        borderLeft: "4px solid #10b981",
        borderRadius: "8px",
        padding: "12px 16px",
        fontSize: "13px",
        fontFamily: "system-ui, -apple-system, sans-serif",
        boxShadow: "0 10px 25px rgba(0,0,0,0.45)",
        maxWidth: "320px",
        transition: "opacity 0.2s ease",
      });
      document.body.appendChild(toast);
    }

    toast.style.borderLeftColor = isError ? "#ef4444" : "#10b981";
    toast.style.opacity = "1";
    toast.textContent = text;

    if (autoHideMs > 0) {
      setTimeout(() => {
        if (toast.textContent === text) toast.style.opacity = "0";
      }, autoHideMs);
    }
  }

  function pollStatus(jobId, quality) {
    const interval = setInterval(() => {
      chrome.runtime.sendMessage({ type: "YOUTREX_CHECK_STATUS", jobId }, (res) => {
        if (!res || !res.ok) {
          clearInterval(interval);
          showToast(`Youtrex Error: ${res?.error || "Connection lost"}`, true, 6000);
          return;
        }

        if (res.status === "downloading") {
          showToast(`Youtrex (${quality}): Downloading ${res.percent}%...`);
        } else if (res.status === "merging") {
          showToast(`Youtrex (${quality}): Merging audio & video...`);
        } else if (res.status === "done") {
          clearInterval(interval);
          showToast(`Youtrex: Saved to Downloads/Youtrex (${quality})`, false, 5000);
        } else if (res.status === "error") {
          clearInterval(interval);
          showToast(`Youtrex Error: ${res.error}`, true, 7000);
        }
      });
    }, 1000);
  }

  function closeMenu() {
    document.getElementById(MENU_ID)?.remove();
  }

  function startDownload(quality) {
    closeMenu();
    const url = window.location.href;
    const title =
      document.querySelector("h1.ytd-watch-metadata yt-formatted-string")?.textContent?.trim() ||
      document.querySelector("yt-shorts-video-title-view-model")?.textContent?.trim() ||
      document.title.replace(" - YouTube", "").trim();

    showToast(`Youtrex: Starting ${quality} download...`);

    chrome.runtime.sendMessage(
      { type: "YOUTREX_DOWNLOAD_CLICK", url, title, quality },
      (res) => {
        if (!res?.ok) {
          showToast(`Youtrex Error: ${res?.error || "Failed to start"}`, true, 6000);
          return;
        }
        pollStatus(res.jobId, quality);
      }
    );
  }

  function toggleMenu(anchorBtn) {
    const existing = document.getElementById(MENU_ID);
    if (existing) {
      existing.remove();
      return;
    }

    const menu = document.createElement("div");
    menu.id = MENU_ID;
    const rect = anchorBtn.getBoundingClientRect();

    // Shorts controls are at the top of the player -> open menu downward
    const openDownward = rect.top < 220;

    Object.assign(menu.style, {
      position: "fixed",
      ...(openDownward
        ? { top: `${rect.bottom + 8}px` }
        : { bottom: `${window.innerHeight - rect.top + 10}px` }),
      right: `${Math.max(12, window.innerWidth - rect.right)}px`,
      zIndex: "999999",
      background: "#0d1117",
      border: "1px solid #30363d",
      borderRadius: "8px",
      padding: "6px",
      minWidth: "170px",
      boxShadow: "0 12px 28px rgba(0,0,0,0.5)",
      fontFamily: "system-ui, -apple-system, sans-serif",
      display: "flex",
      flexDirection: "column",
      gap: "2px",
    });

    const options = [
      { label: "1080p MP4 (HD)", value: "1080p" },
      { label: "720p MP4", value: "720p" },
      { label: "480p MP4", value: "480p" },
      { label: "Audio Only (MP3)", value: "audio" },
    ];

    for (const opt of options) {
      const item = document.createElement("button");
      item.type = "button";
      item.textContent = opt.label;
      Object.assign(item.style, {
        background: "transparent",
        color: "#f8fafc",
        border: "none",
        borderRadius: "6px",
        padding: "8px 10px",
        fontSize: "13px",
        textAlign: "left",
        cursor: "pointer",
      });
      item.addEventListener("mouseenter", () => {
        item.style.background = "#10b981";
        item.style.color = "#0d1117";
      });
      item.addEventListener("mouseleave", () => {
        item.style.background = "transparent";
        item.style.color = "#f8fafc";
      });
      item.addEventListener("click", (e) => {
        e.stopPropagation();
        startDownload(opt.value);
      });
      menu.appendChild(item);
    }

    document.body.appendChild(menu);
  }

  function createDownloadSvg() {
    return `
      <svg height="24" viewBox="0 0 24 24" width="24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="filter: drop-shadow(0px 1px 4px rgba(0, 0, 0, 0.3)); pointer-events: none;">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
        <polyline points="7 10 12 15 17 10"></polyline>
        <line x1="12" y1="15" x2="12" y2="3"></line>
      </svg>
    `;
  }

  // Standard /watch player button
  function injectWatchButton() {
    const rightControls = document.querySelector(".ytp-right-controls");
    if (!rightControls || document.getElementById(BUTTON_ID)) return;

    const btn = document.createElement("button");
    btn.id = BUTTON_ID;
    btn.className = "ytp-button youtrex-btn";
    btn.type = "button";
    btn.title = "Download with Youtrex";
    btn.setAttribute("aria-label", "Download with Youtrex");
    btn.setAttribute("data-priority", "2");
    btn.style.display = "inline-flex";
    btn.style.alignItems = "center";
    btn.style.justifyContent = "center";
    btn.innerHTML = createDownloadSvg();

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleMenu(btn);
    });

    const leftGroup = rightControls.querySelector(".ytp-right-controls-left") || rightControls;
    const autoplayBtn = leftGroup.querySelector("button.ytp-autonav-toggle");

    if (autoplayBtn && autoplayBtn.parentNode) {
      autoplayBtn.parentNode.insertBefore(btn, autoplayBtn);
    } else {
      leftGroup.insertBefore(btn, leftGroup.firstChild);
    }
  }

  // /shorts/ player button
  function injectShortsButton() {
    const controlsList = document.querySelectorAll("ytd-shorts-player-controls #right-controls");

    controlsList.forEach((rightControls) => {
      if (rightControls.querySelector(`.${SHORTS_BUTTON_ID}`)) return;

      const wrapper = document.createElement("div");
      wrapper.className = `${SHORTS_BUTTON_ID}`;
      Object.assign(wrapper.style, {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "auto",
        position: "relative",
        zIndex: "10",
      });

      const btn = document.createElement("button");
      btn.type = "button";
      btn.title = "Download with Youtrex";
      btn.setAttribute("aria-label", "Download with Youtrex");
      Object.assign(btn.style, {
        background: "transparent",
        border: "none",
        color: "#ffffff",
        width: "40px",
        height: "40px",
        borderRadius: "50%",
        cursor: "pointer",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "0",
        pointerEvents: "auto",
        position: "relative",
        zIndex: "10",
      });
      btn.innerHTML = createDownloadSvg();

      btn.addEventListener("mouseenter", () => {
        btn.style.background = "rgba(255, 255, 255, 0.15)";
      });
      btn.addEventListener("mouseleave", () => {
        btn.style.background = "transparent";
      });
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleMenu(btn);
      });

      wrapper.appendChild(btn);

      // Insert before Closed Captioning button inside #right-controls
      const ccContainer = rightControls.querySelector("#closed-captioning-button-container");
      if (ccContainer) {
        rightControls.insertBefore(wrapper, ccContainer);
      } else {
        rightControls.insertBefore(wrapper, rightControls.firstChild);
      }
    });
  }

  function injectButton() {
    const path = window.location.pathname;
    if (path.startsWith("/watch")) {
      injectWatchButton();
    } else if (path.startsWith("/shorts/")) {
      injectShortsButton();
    }
  }

  document.addEventListener("click", closeMenu);
  injectButton();
  window.addEventListener("yt-navigate-finish", () => {
    closeMenu();
    injectButton();
  });

  const observer = new MutationObserver(() => {
    injectButton();
  });
  observer.observe(document.body, { childList: true, subtree: true });
})();