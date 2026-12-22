(() => {
  const BUTTON_ID = "youtrex-download-btn";
  const SHORTS_BUTTON_ID = "youtrex-shorts-download-btn";
  const MENU_ID = "youtrex-quality-menu";
  const TOAST_ID = "youtrex-toast";

  // Cache formats per video URL (avoids re-fetching on every click)
  const formatsCache = new Map();
  const inflightRequests = new Map();
  let observer = null;

  function isContextValid() {
    try {
      return Boolean(typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id);
    } catch {
      return false;
    }
  }

  function safeSendMessage(payload) {
    return new Promise((resolve) => {
      if (!isContextValid()) {
        if (observer) observer.disconnect();
        resolve({ ok: false, error: "Extension reloaded. Refresh this page (F5)." });
        return;
      }

      try {
        chrome.runtime.sendMessage(payload, (res) => {
          if (chrome.runtime.lastError) {
            resolve({ ok: false, error: chrome.runtime.lastError.message });
            return;
          }
          resolve(res || { ok: false, error: "No response from background worker." });
        });
      } catch {
        if (observer) observer.disconnect();
        resolve({ ok: false, error: "Extension reloaded. Refresh this page (F5)." });
      }
    });
  }

  function getCleanUrl() {
    try {
      const u = new URL(window.location.href);
      if (u.pathname === "/watch") {
        return `${u.origin}/watch?v=${u.searchParams.get("v") || ""}`;
      }
      return `${u.origin}${u.pathname}`;
    } catch {
      return window.location.href;
    }
  }

  function loadFormats(url) {
    if (!isContextValid()) {
      return Promise.resolve({ ok: false, error: "Extension reloaded. Refresh this page (F5)." });
    }
    if (formatsCache.has(url)) {
      return Promise.resolve({ ok: true, ...formatsCache.get(url) });
    }
    if (inflightRequests.has(url)) {
      return inflightRequests.get(url);
    }

    const req = safeSendMessage({ type: "YOUTREX_GET_FORMATS", url }).then((res) => {
      inflightRequests.delete(url);
      if (res?.ok) {
        formatsCache.set(url, res);
      }
      return res;
    });

    inflightRequests.set(url, req);
    return req;
  }


  const ICONS = {
    download: `<svg height="24" viewBox="0 0 24 24" width="24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="filter: drop-shadow(0px 1px 4px rgba(0,0,0,0.3)); pointer-events:none;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    video: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="15" height="16" rx="2"/><path d="m17 10 5-3v10l-5-3"/></svg>`,
    audio: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
    chevronRight: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.7)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`,
    back: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`,
    quality: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>`,
  };

  function ensureMenuStyles() {
    if (document.getElementById("youtrex-menu-styles")) return;
    const style = document.createElement("style");
    style.id = "youtrex-menu-styles";
    style.textContent = `
      #${MENU_ID} .youtrex-scroll::-webkit-scrollbar {
        width: 6px;
      }
      #${MENU_ID} .youtrex-scroll::-webkit-scrollbar-track {
        background: transparent;
      }
      #${MENU_ID} .youtrex-scroll::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.22);
        border-radius: 999px;
      }
      #${MENU_ID} .youtrex-scroll::-webkit-scrollbar-thumb:hover {
        background: rgba(255, 255, 255, 0.36);
      }
      #${MENU_ID} button:hover {
        background: rgba(255, 255, 255, 0.1) !important;
      }
    `;
    document.head.appendChild(style);
  }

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
        background: "rgba(15, 15, 15, 0.90)",
        backdropFilter: "blur(20px) saturate(1.2)",
        WebkitBackdropFilter: "blur(20px) saturate(1.2)",
        color: "#f1f1f1",
        border: "1px solid rgba(255,255,255,0.12)",
        borderLeft: "3px solid #10b981",
        borderRadius: "10px",
        padding: "12px 16px",
        fontSize: "13px",
        fontFamily: "Roboto, Arial, sans-serif",
        boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
        maxWidth: "340px",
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

  function pollStatus(jobId, label) {
    const interval = setInterval(() => {
      safeSendMessage({ type: "YOUTREX_CHECK_STATUS", jobId }).then((res) => {
        if (!res || !res.ok) {
          clearInterval(interval);
          showToast(`Youtrex Error: ${res?.error || "Connection lost"}`, true, 6000);
          return;
        }
        if (res.status === "downloading") {
          showToast(`Youtrex (${label}): Downloading ${res.percent}%`);
        } else if (res.status === "merging") {
          showToast(`Youtrex (${label}): Merging streams...`);
        } else if (res.status === "done") {
          clearInterval(interval);
          showToast(`Saved to Downloads/Youtrex (${label})`, false, 5000);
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

  function startDownload(formatId, mediaType, label) {
    closeMenu();
    const url = getCleanUrl();
    const title =
      document.querySelector("h1.ytd-watch-metadata yt-formatted-string")?.textContent?.trim() ||
      document.querySelector("yt-shorts-video-title-view-model")?.textContent?.trim() ||
      document.title.replace(" - YouTube", "").trim();

    showToast(`Youtrex: Starting ${label}...`);

    safeSendMessage({ type: "YOUTREX_DOWNLOAD_CLICK", url, title, formatId, mediaType, label }).then(
      (res) => {
        if (!res?.ok) {
          showToast(`Youtrex Error: ${res?.error || "Failed to start"}`, true, 6000);
          return;
        }
        pollStatus(res.jobId, label);
      }
    );
  }

  function createMenuRow({ icon, label, subtext = "", trailing = "", onClick }) {
    const row = document.createElement("button");
    row.type = "button";
    Object.assign(row.style, {
      display: "flex",
      alignItems: "center",
      gap: "12px",
      width: "100%",
      padding: "8px 16px",
      minHeight: "40px",
      background: "transparent",
      border: "none",
      color: "#ffffff",
      fontSize: "14px",
      fontWeight: "400",
      lineHeight: "20px",
      fontFamily: "Roboto, Arial, sans-serif",
      cursor: "pointer",
      textAlign: "left",
      transition: "background 0.1s ease",
      boxSizing: "border-box",
    });

    row.innerHTML = `
      <span style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;flex-shrink:0;">${icon}</span>
      <span style="flex:1;white-space:nowrap;">${label}</span>
      ${subtext ? `<span style="font-size:12px;color:rgba(255,255,255,0.6);margin-left:12px;font-weight:400;">${subtext}</span>` : ""}
      ${trailing ? `<span style="display:flex;align-items:center;margin-left:4px;">${trailing}</span>` : ""}
    `;

    row.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick();
    });
    return row;
  }

  function createDivider() {
    const div = document.createElement("div");
    Object.assign(div.style, {
      height: "1px",
      background: "rgba(255,255,255,0.12)",
      margin: "6px 0",
    });
    return div;
  }

  function renderMainMenu(menu, formatsData, anchorBtn) {
    menu.innerHTML = "";

    const videoCount = formatsData?.videos?.length ? `${formatsData.videos.length}` : "";
    const audioCount = formatsData?.audios?.length ? `${formatsData.audios.length}` : "";

    menu.appendChild(
      createMenuRow({
        icon: ICONS.video,
        label: "Video",
        subtext: videoCount ? `${videoCount} qualities` : "Loading...",
        trailing: ICONS.chevronRight,
        onClick: () => renderSubmenu(menu, "video", formatsData, anchorBtn),
      })
    );

    menu.appendChild(
      createMenuRow({
        icon: ICONS.audio,
        label: "Audio",
        subtext: audioCount ? `${audioCount} formats` : "Loading...",
        trailing: ICONS.chevronRight,
        onClick: () => renderSubmenu(menu, "audio", formatsData, anchorBtn),
      })
    );
  }

  function renderSubmenu(menu, type, formatsData, anchorBtn) {
    menu.innerHTML = "";

    menu.appendChild(
      createMenuRow({
        icon: ICONS.back,
        label: type === "video" ? "Video Qualities" : "Audio Formats",
        onClick: () => renderMainMenu(menu, formatsData, anchorBtn),
      })
    );
    menu.appendChild(createDivider());

    const list = type === "video" ? formatsData?.videos : formatsData?.audios;

    if (!list || list.length === 0) {
      const msg = document.createElement("div");
      msg.textContent = "No formats found.";
      Object.assign(msg.style, {
        padding: "12px 16px",
        fontSize: "13px",
        color: "rgba(255,255,255,0.6)",
      });
      menu.appendChild(msg);
      return;
    }

    const scrollWrap = document.createElement("div");
    scrollWrap.className = "youtrex-scroll";
    Object.assign(scrollWrap.style, {
      maxHeight: "340px",
      overflowY: "auto",
      paddingBottom: "4px",
    });

    for (const item of list) {
      scrollWrap.appendChild(
        createMenuRow({
          icon: ICONS.quality,
          label: item.label,
          subtext: item.size || item.ext.toUpperCase(),
          onClick: () => startDownload(item.formatId, type, item.label),
        })
      );
    }

    menu.appendChild(scrollWrap);
  }

  function toggleMenu(anchorBtn) {
    const existing = document.getElementById(MENU_ID);
    if (existing) {
      existing.remove();
      return;
    }

    ensureMenuStyles();

    const menu = document.createElement("div");
    menu.id = MENU_ID;
    const rect = anchorBtn.getBoundingClientRect();
    const openDownward = rect.top < 260;

    Object.assign(menu.style, {
      position: "fixed",
      ...(openDownward
        ? { top: `${rect.bottom + 8}px` }
        : { bottom: `${window.innerHeight - rect.top + 10}px` }),
      right: `${Math.max(12, window.innerWidth - rect.right)}px`,
      zIndex: "999999",
      background: "rgba(28, 28, 28, 0.88)",
      backdropFilter: "blur(20px) saturate(1.2)",
      WebkitBackdropFilter: "blur(20px) saturate(1.2)",
      borderRadius: "12px",
      padding: "8px 0",
      minWidth: "260px",
      boxShadow: "0 4px 32px rgba(0, 0, 0, 0.45)",
      border: "1px solid rgba(255, 255, 255, 0.08)",
      fontFamily: "Roboto, Arial, sans-serif",
      overflow: "hidden",
    });

    menu.addEventListener("click", (e) => e.stopPropagation());
    document.body.appendChild(menu);

    const url = getCleanUrl();

    // Instant render from cache
    if (formatsCache.has(url)) {
      renderMainMenu(menu, formatsCache.get(url), anchorBtn);
      return;
    }

    renderMainMenu(menu, null, anchorBtn);

    loadFormats(url).then((res) => {
      if (!document.getElementById(MENU_ID)) return;
      if (!res?.ok) {
        menu.innerHTML = `<div style="padding:12px 16px;font-size:13px;color:#ef4444;">${res?.error || "Failed to load formats"}</div>`;
        return;
      }
      renderMainMenu(menu, res, anchorBtn);
    });
  }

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
    Object.assign(btn.style, {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
    });
    btn.innerHTML = ICONS.download;

    btn.addEventListener("click", (e) => {
      e.preventDefault();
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

  function injectShortsButton() {
    const controlsList = document.querySelectorAll("ytd-shorts-player-controls #right-controls");

    controlsList.forEach((rightControls) => {
      if (rightControls.querySelector(`.${SHORTS_BUTTON_ID}`)) return;

      const wrapper = document.createElement("div");
      wrapper.className = SHORTS_BUTTON_ID;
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
      btn.innerHTML = ICONS.download;

      btn.addEventListener("mouseenter", () => (btn.style.background = "rgba(255,255,255,0.15)"));
      btn.addEventListener("mouseleave", () => (btn.style.background = "transparent"));
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleMenu(btn);
      });

      wrapper.appendChild(btn);

      const ccContainer = rightControls.querySelector("#closed-captioning-button-container");
      if (ccContainer) {
        rightControls.insertBefore(wrapper, ccContainer);
      } else {
        rightControls.insertBefore(wrapper, rightControls.firstChild);
      }
    });
  }

  function injectButton() {
    if (!isContextValid()) {
      if (observer) observer.disconnect();
      return;
    }

    const p = window.location.pathname;
    if (p.startsWith("/watch")) {
      injectWatchButton();
      loadFormats(getCleanUrl());
    } else if (p.startsWith("/shorts/")) {
      injectShortsButton();
      loadFormats(getCleanUrl());
    }
  }

  document.addEventListener("click", closeMenu);
  window.addEventListener("scroll", closeMenu, { passive: true });
  window.addEventListener("resize", closeMenu, { passive: true });
  injectButton();
  window.addEventListener("yt-navigate-finish", () => {
    closeMenu();
    injectButton();
  });

  observer = new MutationObserver(() => injectButton());
  observer.observe(document.body, { childList: true, subtree: true });
})();