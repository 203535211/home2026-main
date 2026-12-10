// 站长挂钩 · 音乐模块：移动端悬浮音乐胶囊条（仅在播放器启用时渲染）
(function () {
  var H = window.__WUMING_HOOK__;
  if (!H) return;

  // 2. Mobile Floating Music Capsule Bar (Only rendered when player is explicitly enabled)
  function initMobileMusicBar() {
    if (window.__WUMING_PLAYER__ && window.__WUMING_PLAYER__.enabled !== true) {
      const existing = document.getElementById('wuming-mobile-music');
      if (existing) existing.remove();
      return;
    }
    if (document.getElementById('wuming-mobile-music')) return;

    // Inject mobile music style & media query
    const style = document.createElement('style');
    style.id = 'wuming-mobile-music-style';
    style.textContent = `
      @media (min-width: 911px) {
        #wuming-mobile-music {
          display: none !important;
        }
      }
      @media (max-width: 910px) {
        #wuming-admin-float {
          bottom: 20px !important;
          right: 12px !important;
          padding: 5px 10px !important;
          font-size: 11px !important;
        }
        #wuming-mobile-music {
          display: flex !important;
        }
      }
      @keyframes spinRecord {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      .music-spinning {
        animation: spinRecord 6s linear infinite !important;
      }
    `;
    document.head.appendChild(style);

    const bar = document.createElement('div');
    bar.id = 'wuming-mobile-music';
    bar.style.cssText = `
      position: fixed;
      bottom: 20px;
      left: 12px;
      right: 105px;
      height: 44px;
      z-index: 99998;
      background: rgba(15, 23, 42, 0.82);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(255, 255, 255, 0.2);
      border-radius: 22px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.4);
      display: none;
      align-items: center;
      padding: 0 10px;
      gap: 8px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      user-select: none;
      transition: all 0.3s ease;
    `;

    bar.innerHTML = `
      <!-- Spinning Disc Icon -->
      <div id="wmm-disc" style="width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg, #4f46e5, #ec4899);display:flex;align-items:center;justify-content:center;color:#fff;cursor:pointer;flex-shrink:0;box-shadow:0 2px 8px rgba(0,0,0,0.3);" title="打开歌单列表">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <circle cx="12" cy="12" r="3"></circle>
        </svg>
      </div>

      <!-- Song Title & Artist -->
      <div id="wmm-info" style="flex:1;min-width:0;cursor:pointer;" title="点击查看播放列表">
        <div id="wmm-title" style="font-size:12px;font-weight:600;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.2;">背景音乐</div>
        <div id="wmm-artist" style="font-size:10px;color:rgba(255,255,255,0.7);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.2;">点击播放/打开列表</div>
      </div>

      <!-- Play / Pause Button -->
      <button id="wmm-toggle" style="background:none;border:none;color:#ffffff;cursor:pointer;padding:4px;display:flex;align-items:center;justify-content:center;outline:none;" title="播放/暂停">
        <svg id="wmm-play-icon" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
          <polygon points="5 3 19 12 5 21 5 3"></polygon>
        </svg>
        <svg id="wmm-pause-icon" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" style="display:none;">
          <rect x="6" y="4" width="4" height="16"></rect>
          <rect x="14" y="4" width="4" height="16"></rect>
        </svg>
      </button>

      <!-- Next Song Button -->
      <button id="wmm-next" style="background:none;border:none;color:rgba(255,255,255,0.85);cursor:pointer;padding:4px;display:flex;align-items:center;justify-content:center;outline:none;" title="下一首">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="5 4 15 12 5 20 5 4" fill="currentColor"></polygon>
          <line x1="19" y1="5" x2="19" y2="19"></line>
        </svg>
      </button>
    `;

    document.body.appendChild(bar);

    // Event Bindings
    function triggerPlayToggle() {
      if (typeof window.$musicPlayToggle === 'function') {
        window.$musicPlayToggle();
      } else {
        const audio = document.querySelector('audio');
        if (audio) {
          if (audio.paused) {
            audio.play().catch(function () {});
          } else {
            audio.pause();
          }
        }
      }
    }

    function triggerNextSong() {
      if (typeof window.$musicChangeSong === 'function') {
        window.$musicChangeSong(1);
      }
    }

    function triggerOpenList() {
      if (typeof window.$openList === 'function') {
        window.$openList();
      }
    }

    document.getElementById('wmm-toggle').onclick = triggerPlayToggle;
    document.getElementById('wmm-next').onclick = triggerNextSong;
    document.getElementById('wmm-disc').onclick = triggerOpenList;
    document.getElementById('wmm-info').onclick = triggerOpenList;

    // Event-driven sync + low-frequency visible fallback (avoids constant 600ms polling)
    var boundAudioEl = null;
    function syncMobileMusicBar() {
      if (!document.getElementById('wuming-mobile-music')) return;
      const store = window.$musicStore;
      const audio = document.querySelector('audio');
      if (audio && audio !== boundAudioEl) {
        boundAudioEl = audio;
        ['play', 'pause', 'ended', 'loadedmetadata', 'emptied'].forEach(function (evt) {
          audio.addEventListener(evt, syncMobileMusicBar);
        });
      }
      const isPlaying = (store && store.playerState) || (audio && !audio.paused);
      const titleEl = document.getElementById('wmm-title');
      const artistEl = document.getElementById('wmm-artist');
      const playIcon = document.getElementById('wmm-play-icon');
      const pauseIcon = document.getElementById('wmm-pause-icon');
      const disc = document.getElementById('wmm-disc');

      if (isPlaying) {
        if (playIcon) playIcon.style.display = 'none';
        if (pauseIcon) pauseIcon.style.display = 'block';
        if (disc) disc.classList.add('music-spinning');
      } else {
        if (playIcon) playIcon.style.display = 'block';
        if (pauseIcon) pauseIcon.style.display = 'none';
        if (disc) disc.classList.remove('music-spinning');
      }

      if (store) {
        const pData = store.getPlayerData || {};
        const title = store.playerTitle || pData.name;
        const artist = store.playerArtist || pData.artist;
        if (title && titleEl && titleEl.textContent !== title) {
          titleEl.textContent = title;
        }
        if (artist && artistEl && artistEl.textContent !== artist) {
          artistEl.textContent = artist;
        }
      }
    }

    syncMobileMusicBar();
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') syncMobileMusicBar();
    });
    if (!window.__WUMING_MUSIC_SYNC_TIMER__) {
      window.__WUMING_MUSIC_SYNC_TIMER__ = setInterval(function () {
        if (document.visibilityState === 'visible') syncMobileMusicBar();
      }, 2000);
    }
  }

  H.initMobileMusicBar = initMobileMusicBar;
})();
