// 站长挂钩 · 音乐模块：双样式绚丽彩虹播放器（classic 经典彩虹卡片 / capsule 极简彩虹胶囊，后台可切换）
(function () {
  var H = window.__WUMING_HOOK__;
  if (!H) return;

  var AUDIO_ID = 'wuming-rainbow-audio';
  var STYLE_ID = 'wuming-rainbow-player-style';
  var LEGACY_HIDE_STYLE_ID = 'wuming-legacy-player-hide';
  var ROOT_ID = 'wuming-rainbow-player';
  var PLAYLIST_MODAL_ID = 'wuming-rainbow-playlist';
  var LRC_BAR_ID = 'wuming-rainbow-lrc';
  var TOAST_ID = 'wuming-rainbow-toast';
  var VOLUME_STORAGE_KEY = 'wuming_player_user_volume';
  var LRC_ENABLE_STORAGE_KEY = 'wuming_player_lrc_enabled';
  var BOTTOM_STORAGE_KEY = 'wuming_player_bottom_px';
  var MODE_STORAGE_KEY = 'wuming_player_play_mode';
  var LAST_CFG_MODE_KEY = 'wuming_player_last_cfg_mode';

  var PLAY_MODES = [
    { key: 'order', label: '顺序播放' },
    { key: 'random', label: '随机播放' },
    { key: 'single', label: '单曲循环' }
  ];

  var state = {
    enabled: false,
    styleMode: 'classic', // 'classic' | 'capsule'
    dockEnabled: true,
    dockInitialized: false,
    pinned: false,
    docked: true,
    playlistOpen: true,
    modalOpen: false,
    plDirty: true,
    searchQuery: '',
    searchVisible: false,
    playModeIndex: 0,
    lrcBarEnabled: true,
    configSig: '',
    inFlightSig: '',
    fetchAbort: null,
    songs: [],
    currentIndex: 0,
    lrcLines: [],
    lrcSeq: 0,
    lrcCache: Object.create(null),
    volume: 0.7,
    autoplayPending: false,
    errorSkipCount: 0,
    hoverTimer: null,
    idleTimer: null,
    errorTimer: null,
    toastTimer: null,
    audio: null,
    dom: null,
    lastTimeStr: '',
    lastCurStr: '',
    lastDurStr: '',
    lastFillPct: '',
    lastLyric: '',
    lastResizeMobile: null,
    legacyGuardBound: false,
    keydownHandler: null,
    resizeHandler: null,
    autoplayUnlockCleanup: null
  };

  function safeUrl(raw) {
    if (typeof raw !== 'string') return '';
    var v = raw.trim();
    if (!v) return '';
    if (/^https?:\/\//i.test(v)) return v;
    if (v.startsWith('/') && !v.startsWith('//')) return v;
    return '';
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '00:00';
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function parseLrc(lrcText) {
    if (typeof lrcText !== 'string' || !lrcText.trim()) return [];
    var lines = [];
    var rawLines = lrcText.split(/\r?\n/);
    for (var i = 0; i < rawLines.length; i++) {
      var line = rawLines[i];
      var timeMatches = line.match(/\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g);
      if (!timeMatches) continue;
      var text = line.replace(/\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g, '').trim();
      if (!text) continue;
      for (var j = 0; j < timeMatches.length; j++) {
        var m = timeMatches[j].match(/\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/);
        if (!m) continue;
        var min = parseInt(m[1], 10);
        var sec = parseInt(m[2], 10);
        var msStr = m[3] || '0';
        var ms = msStr.length === 3 ? parseInt(msStr, 10) / 1000 : parseInt(msStr.padEnd(2, '0'), 10) / 100;
        lines.push({ time: min * 60 + sec + ms, text: text });
      }
    }
    lines.sort(function (a, b) { return a.time - b.time; });
    return lines;
  }

  function findActiveLrc(lines, currentTime) {
    if (!lines || !lines.length) return '';
    var active = '';
    for (var i = 0; i < lines.length; i++) {
      if (lines[i].time <= currentTime + 0.2) {
        active = lines[i].text;
      } else {
        break;
      }
    }
    return active;
  }

  function ensureLegacyHidden() {
    if (!document.getElementById(LEGACY_HIDE_STYLE_ID)) {
      var st = document.createElement('style');
      st.id = LEGACY_HIDE_STYLE_ID;
      st.textContent = [
        '.music, .music-list, .open-music, .aplayer, #music-player, .music-menu, .music-open, #wuming-mobile-music {',
        '  display: none !important;',
        '  visibility: hidden !important;',
        '  pointer-events: none !important;',
        '}'
      ].join('\n');
      document.head.appendChild(st);
    }
    if (window.$musicStore) {
      try { window.$musicStore.musicIsOk = false; } catch (e) {}
    }
    document.querySelectorAll('audio').forEach(function (el) {
      if (el.id !== AUDIO_ID) {
        try {
          el.pause();
          el.muted = true;
        } catch (e) {}
      }
    });
    if (!state.legacyGuardBound) {
      state.legacyGuardBound = true;
      document.addEventListener('play', function (ev) {
        var target = ev.target;
        if (target && target.tagName === 'AUDIO' && target.id !== AUDIO_ID && state.enabled) {
          try {
            target.pause();
            target.muted = true;
          } catch (e) {}
        }
      }, true);
    }
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      @keyframes wmrRainbowFlow {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
      }
      @keyframes wmrSpin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      @keyframes wmrEqBar {
        0%, 100% { transform: scaleY(0.35); }
        50% { transform: scaleY(1); }
      }

      /* 公共根容器 & 左侧外挂窄耳标 */
      #${ROOT_ID} {
        position: fixed;
        left: 8px;
        bottom: 42px;
        z-index: 99998;
        width: 304px;
        max-width: calc(100vw - 36px);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", sans-serif;
        color: #f8fafc;
        user-select: none;
        transition: transform 0.36s cubic-bezier(0.22, 1, 0.36, 1), left 0.36s cubic-bezier(0.22, 1, 0.36, 1);
        will-change: transform;
      }
      #${ROOT_ID}.is-style-capsule {
        width: 356px;
        bottom: 24px;
      }
      #${ROOT_ID}.is-docked {
        left: 0;
        transform: translateX(-100%);
      }
      #${ROOT_ID}.is-dragging,
      #${ROOT_ID}.is-no-anim,
      #${ROOT_ID}.is-no-anim .wmr-edge-arrow {
        transition: none !important;
      }

      #${ROOT_ID} .wmr-edge-tab {
        position: absolute !important;
        top: 22px !important;
        right: -22px !important;
        width: 22px !important;
        height: 54px !important;
        border: 1px solid rgba(255, 255, 255, 0.28) !important;
        border-left: none !important;
        border-radius: 0 10px 10px 0 !important;
        background: linear-gradient(180deg, rgba(168, 85, 247, 0.78), rgba(56, 189, 248, 0.78), rgba(236, 72, 153, 0.78)) !important;
        background-size: 100% 240% !important;
        animation: wmrRainbowFlow 7s ease infinite;
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        color: #fff !important;
        display: flex !important;
        align-items: center;
        justify-content: center;
        cursor: grab;
        touch-action: none;
        padding: 0 !important;
        box-shadow: 2px 3px 12px rgba(15, 23, 42, 0.32);
        transition: width 0.18s ease, right 0.18s ease, filter 0.18s ease;
      }
      #${ROOT_ID} .wmr-edge-tab:active {
        cursor: grabbing;
      }
      #${ROOT_ID}.is-style-capsule .wmr-edge-tab {
        top: 50% !important;
        transform: translateY(-50%);
      }
      #${ROOT_ID} .wmr-edge-tab:hover {
        filter: brightness(1.12);
        width: 25px !important;
        right: -25px !important;
      }
      #${ROOT_ID} .wmr-edge-arrow {
        transition: transform 0.28s ease;
        transform: rotate(180deg);
      }
      #${ROOT_ID}.is-docked .wmr-edge-arrow {
        transform: rotate(0deg);
      }

      /* 公共进度条 */
      #${ROOT_ID} .wmr-progress-track {
        position: relative;
        flex: 1;
        height: 18px;
        display: flex;
        align-items: center;
        cursor: pointer;
        touch-action: none;
      }
      #${ROOT_ID} .wmr-progress-rail {
        position: relative;
        width: 100%;
        height: 4px;
        border-radius: 999px;
        background: #cbd5e1;
      }
      #${ROOT_ID} .wmr-progress-fill {
        position: relative;
        height: 100%;
        width: 0%;
        border-radius: 999px;
        background: linear-gradient(90deg, #38bdf8, #818cf8, #ec4899);
      }
      #${ROOT_ID} .wmr-vol-range {
        width: 48px;
        height: 3px;
        accent-color: #38bdf8;
        cursor: pointer;
      }

      /* ================= 样式一：classic 经典绚丽彩虹卡片 ================= */
      #${ROOT_ID} .wmr-card-border {
        border-radius: 10px;
        padding: 1.5px;
        background: linear-gradient(135deg, #ff5f6d, #ffc371, #47e4c2, #38bdf8, #a855f7, #ec4899, #ff5f6d);
        background-size: 300% 300%;
        animation: wmrRainbowFlow 9s ease infinite;
        box-shadow: 0 12px 36px rgba(15, 23, 42, 0.45);
      }
      #${ROOT_ID} .wmr-card {
        border-radius: 9px;
        overflow: hidden;
        background: rgba(30, 34, 46, 0.88);
        backdrop-filter: blur(18px) saturate(160%);
        -webkit-backdrop-filter: blur(18px) saturate(160%);
      }
      #${ROOT_ID} .wmr-stage {
        position: relative;
        height: 124px;
        padding: 9px 10px;
        background: radial-gradient(circle at 50% 48%, rgba(56, 189, 248, 0.24), rgba(168, 85, 247, 0.16) 45%, rgba(15, 23, 42, 0.72) 100%);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      #${ROOT_ID} .wmr-stage-col {
        position: relative;
        z-index: 2;
        flex: 1;
        min-width: 0;
        height: 100%;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      #${ROOT_ID} .wmr-stage-col.is-right {
        align-items: flex-end;
        text-align: right;
      }
      #${ROOT_ID} .wmr-info-line {
        font-size: 11px;
        line-height: 1.45;
        color: rgba(248, 250, 252, 0.92);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 96px;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.55);
      }
      #${ROOT_ID} .wmr-info-line.is-title {
        font-weight: 700;
        color: #fff;
      }
      #${ROOT_ID} .wmr-chip-btn {
        border: none !important;
        background: none !important;
        padding: 1px 0 !important;
        font-size: 11px;
        line-height: 1.45;
        color: rgba(241, 245, 249, 0.94) !important;
        cursor: pointer;
        white-space: nowrap;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.55);
      }
      #${ROOT_ID} .wmr-chip-btn:hover,
      #${ROOT_ID} .wmr-chip-btn.is-active {
        color: #7dd3fc !important;
        font-weight: 600;
      }
      #${ROOT_ID} .wmr-stage-bottom {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        width: 100%;
      }
      #${ROOT_ID} .wmr-stage-col.is-right .wmr-stage-bottom {
        flex-direction: row-reverse;
      }
      #${ROOT_ID} .wmr-mini-btn {
        width: 24px;
        height: 24px;
        border: none !important;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.1) !important;
        color: #f8fafc !important;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0 !important;
      }
      #${ROOT_ID} .wmr-mini-btn:hover {
        background: rgba(255, 255, 255, 0.24) !important;
        color: #fff !important;
      }
      #${ROOT_ID} .wmr-mini-btn.is-active {
        background: rgba(56, 189, 248, 0.5) !important;
      }
      #${ROOT_ID} .wmr-disc-center {
        position: relative;
        z-index: 2;
        width: 82px;
        height: 82px;
        margin: 0 6px;
        flex-shrink: 0;
        border-radius: 50%;
        padding: 2.5px;
        background: linear-gradient(135deg, #ffffff, #7dd3fc, #f472b6, #ffffff);
        box-shadow: 0 0 18px rgba(56, 189, 248, 0.42), 0 4px 14px rgba(0, 0, 0, 0.45);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      #${ROOT_ID} .wmr-disc {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        overflow: hidden;
        background: radial-gradient(circle at center, #1e293b 22%, #312e81 65%, #0f172a 100%);
      }
      #${ROOT_ID} .wmr-disc.is-spinning {
        animation: wmrSpin 9s linear infinite;
      }
      #${ROOT_ID} .wmr-disc img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      #${ROOT_ID} .wmr-center-play {
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: 34px;
        height: 34px;
        border-radius: 50%;
        border: 2px solid rgba(255, 255, 255, 0.92) !important;
        background: rgba(15, 23, 42, 0.58) !important;
        color: #fff !important;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0 !important;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.4);
      }
      #${ROOT_ID} .wmr-bar {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 5px 8px;
        background: rgba(255, 255, 255, 0.96);
        color: #334155 !important;
      }
      #${ROOT_ID} .wmr-bar .wmr-progress-fill::after {
        content: '';
        position: absolute;
        right: -5px;
        top: 50%;
        transform: translateY(-50%);
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: #fff;
        border: 2px solid #38bdf8;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
      }
      #${ROOT_ID} .wmr-bar-actions {
        display: flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
      }
      #${ROOT_ID} .wmr-bar-btn {
        width: 24px;
        height: 24px;
        border: none !important;
        border-radius: 5px;
        background: rgba(15, 23, 42, 0.06) !important;
        color: #1e293b !important;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0 !important;
        transition: background 0.15s ease, color 0.15s ease;
      }
      #${ROOT_ID} .wmr-bar-btn:hover {
        background: rgba(56, 189, 248, 0.22) !important;
        color: #0284c7 !important;
      }
      #${ROOT_ID} .wmr-pl-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 7px 10px;
        background: rgba(71, 85, 105, 0.46);
        border-top: 1px solid rgba(255, 255, 255, 0.14);
        border-bottom: 1px solid rgba(255, 255, 255, 0.12);
        cursor: pointer;
      }
      #${ROOT_ID} .wmr-pl-head-left {
        font-size: 12px;
        font-weight: 600;
        color: #fff;
      }
      #${ROOT_ID} .wmr-pl-search {
        padding: 6px 8px;
        background: rgba(15, 23, 42, 0.56);
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        display: none;
      }
      #${ROOT_ID} .wmr-pl-search.is-open {
        display: block;
      }
      #${ROOT_ID} .wmr-pl-search input {
        width: 100%;
        box-sizing: border-box;
        border: 1px solid rgba(255, 255, 255, 0.24);
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.12);
        color: #fff;
        font-size: 11px;
        padding: 4px 8px;
        outline: none;
      }
      #${ROOT_ID} .wmr-pl-list {
        max-height: 224px;
        overflow-y: auto;
        background: rgba(30, 36, 48, 0.58);
        transition: max-height 0.25s ease;
      }
      #${ROOT_ID} .wmr-pl-list.is-collapsed {
        max-height: 0;
        overflow: hidden;
      }
      #${ROOT_ID} .wmr-pl-list::-webkit-scrollbar {
        width: 4px;
      }
      #${ROOT_ID} .wmr-pl-list::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.28);
        border-radius: 4px;
      }
      #${ROOT_ID} .wmr-pl-item {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 7px 10px;
        font-size: 12px;
        color: rgba(241, 245, 249, 0.92);
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        cursor: pointer;
      }
      #${ROOT_ID} .wmr-pl-item:hover {
        background: rgba(56, 189, 248, 0.24);
      }
      #${ROOT_ID} .wmr-pl-item.is-current {
        background: linear-gradient(90deg, rgba(56, 189, 248, 0.88), rgba(129, 140, 248, 0.85));
        color: #fff;
        font-weight: 600;
      }
      #${ROOT_ID} .wmr-pl-idx {
        min-width: 20px;
        font-size: 11px;
        opacity: 0.8;
      }
      #${ROOT_ID} .wmr-pl-text {
        flex: 1;
        min-width: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* ================= 样式二：capsule 极简彩虹胶囊（上一版） ================= */
      #${ROOT_ID}.is-style-capsule .wmr-cap-shell {
        border-radius: 18px;
        padding: 1.5px;
        background: linear-gradient(120deg, #ff5f6d, #ffc371, #47e4c2, #38bdf8, #a855f7, #ec4899, #ff5f6d);
        background-size: 300% 300%;
        animation: wmrRainbowFlow 8s ease infinite;
        box-shadow: 0 10px 32px rgba(15, 23, 42, 0.45), 0 0 22px rgba(168, 85, 247, 0.28);
      }
      #${ROOT_ID}.is-style-capsule .wmr-cap-inner {
        display: flex;
        align-items: center;
        gap: 11px;
        padding: 10px 12px;
        border-radius: 17px;
        background: linear-gradient(135deg, rgba(15, 23, 42, 0.9), rgba(28, 20, 54, 0.88));
        backdrop-filter: blur(20px) saturate(180%);
        -webkit-backdrop-filter: blur(20px) saturate(180%);
      }
      #${ROOT_ID}.is-style-capsule .wmr-cap-left {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 5px;
        flex-shrink: 0;
      }
      #${ROOT_ID}.is-style-capsule .wmr-cap-ring {
        width: 50px;
        height: 50px;
        border-radius: 50%;
        padding: 2px;
        background: conic-gradient(#ff5f6d, #ffc371, #47e4c2, #38bdf8, #a855f7, #ec4899, #ff5f6d);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      #${ROOT_ID}.is-style-capsule .wmr-eq {
        display: flex;
        align-items: flex-end;
        gap: 2px;
        height: 9px;
      }
      #${ROOT_ID}.is-style-capsule .wmr-eq span {
        width: 2.5px;
        height: 100%;
        border-radius: 2px;
        background: linear-gradient(180deg, #f472b6, #38bdf8);
        transform: scaleY(0.35);
      }
      #${ROOT_ID}.is-style-capsule.is-playing .wmr-eq span {
        animation: wmrEqBar 0.75s ease-in-out infinite;
      }
      #${ROOT_ID}.is-style-capsule.is-playing .wmr-eq span:nth-child(2) { animation-delay: 0.18s; }
      #${ROOT_ID}.is-style-capsule.is-playing .wmr-eq span:nth-child(3) { animation-delay: 0.36s; }
      #${ROOT_ID}.is-style-capsule .wmr-cap-body {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      #${ROOT_ID}.is-style-capsule .wmr-cap-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      #${ROOT_ID}.is-style-capsule .wmr-cap-meta {
        flex: 1;
        min-width: 0;
      }
      #${ROOT_ID}.is-style-capsule .wmr-cap-title {
        font-size: 13px;
        font-weight: 700;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        color: #fff;
      }
      #${ROOT_ID}.is-style-capsule .wmr-cap-sub {
        font-size: 11px;
        color: rgba(226, 232, 240, 0.82);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        margin-top: 2px;
      }
      #${ROOT_ID}.is-style-capsule .wmr-cap-prog {
        display: flex;
        align-items: center;
        gap: 7px;
      }
      #${ROOT_ID}.is-style-capsule .wmr-cap-time {
        font-size: 10px;
        font-variant-numeric: tabular-nums;
        color: rgba(203, 213, 225, 0.85);
        flex-shrink: 0;
      }
      #${ROOT_ID}.is-style-capsule .wmr-progress-rail {
        background: rgba(255, 255, 255, 0.16);
      }
      #${ROOT_ID}.is-style-capsule .wmr-cap-ctrl {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      #${ROOT_ID}.is-style-capsule .wmr-cap-btns {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      #${ROOT_ID}.is-style-capsule .wmr-cap-play {
        width: 32px;
        height: 32px;
        border: none !important;
        border-radius: 50%;
        background: linear-gradient(135deg, #ec4899, #8b5cf6, #06b6d4) !important;
        color: #fff !important;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0 !important;
      }

      /* 胶囊版歌单弹窗 */
      #${PLAYLIST_MODAL_ID} {
        position: fixed;
        inset: 0;
        z-index: 100000;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 16px;
        background: rgba(2, 6, 23, 0.62);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", sans-serif;
      }
      #${PLAYLIST_MODAL_ID}.is-open {
        display: flex;
      }
      #${PLAYLIST_MODAL_ID} .wmr-pl-box {
        width: 100%;
        max-width: 420px;
        max-height: 76vh;
        border-radius: 18px;
        padding: 1.5px;
        background: linear-gradient(135deg, #ff5f6d, #ffc371, #47e4c2, #38bdf8, #a855f7, #ec4899);
        background-size: 250% 250%;
        animation: wmrRainbowFlow 8s ease infinite;
      }
      #${PLAYLIST_MODAL_ID} .wmr-pl-inner {
        display: flex;
        flex-direction: column;
        max-height: calc(76vh - 3px);
        border-radius: 17px;
        background: rgba(15, 23, 42, 0.94);
        color: #f8fafc;
        overflow: hidden;
      }
      #${PLAYLIST_MODAL_ID} .wmr-pl-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 14px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      }
      #${PLAYLIST_MODAL_ID} .wmr-pl-close {
        width: 26px;
        height: 26px;
        border: none !important;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.1) !important;
        color: #e2e8f0 !important;
        cursor: pointer;
      }
      #${PLAYLIST_MODAL_ID} .wmr-pl-modal-list {
        overflow-y: auto;
        padding: 8px;
      }
      #${PLAYLIST_MODAL_ID} .wmr-pl-item {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 10px;
        border-radius: 10px;
        font-size: 13px;
        cursor: pointer;
      }
      #${PLAYLIST_MODAL_ID} .wmr-pl-item:hover {
        background: rgba(255, 255, 255, 0.08);
      }
      #${PLAYLIST_MODAL_ID} .wmr-pl-item.is-current {
        background: linear-gradient(90deg, rgba(236, 72, 153, 0.28), rgba(56, 189, 248, 0.24));
        font-weight: 600;
      }

      /* 底部大歌词横条 & 左上角切换气泡 */
      #${LRC_BAR_ID} {
        position: fixed;
        left: 50%;
        bottom: 10px;
        transform: translateX(-50%);
        z-index: 99990;
        max-width: min(92vw, 720px);
        padding: 4px 14px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.42);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        color: #fff;
        font-size: 14px;
        font-weight: 600;
        text-align: center;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        text-shadow: 0 1px 4px rgba(14, 165, 233, 0.95), 0 0 8px rgba(168, 85, 247, 0.65);
        pointer-events: none;
        display: none;
      }
      #${LRC_BAR_ID}.is-visible {
        display: block;
      }
      #${TOAST_ID} {
        position: fixed;
        left: 12px;
        top: 14px;
        z-index: 99999;
        max-width: min(82vw, 320px);
        padding: 7px 12px;
        border-radius: 8px;
        background: rgba(30, 34, 46, 0.86);
        backdrop-filter: blur(10px);
        border: 1px solid rgba(255, 255, 255, 0.16);
        color: #f8fafc;
        font-size: 12px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        opacity: 0;
        pointer-events: none;
        transform: translateY(-6px);
        transition: opacity 0.22s ease, transform 0.22s ease;
      }
      #${TOAST_ID}.is-show {
        opacity: 1;
        transform: translateY(0);
      }

      @media (max-width: 768px) {
        #${ROOT_ID},
        #${ROOT_ID}.is-style-capsule {
          left: 6px;
          bottom: calc(44px + env(safe-area-inset-bottom, 0px));
          width: 292px;
          max-width: calc(100vw - 32px);
        }
        #${ROOT_ID}.is-docked {
          left: 0;
        }
        #${ROOT_ID} .wmr-vol-range {
          display: none;
        }
        #${ROOT_ID} .wmr-pl-list {
          max-height: 170px;
        }
        #${LRC_BAR_ID} {
          bottom: calc(8px + env(safe-area-inset-bottom, 0px));
          font-size: 12px;
          padding: 3px 10px;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        #${ROOT_ID},
        #${ROOT_ID} .wmr-card-border,
        #${ROOT_ID} .wmr-cap-shell,
        #${ROOT_ID} .wmr-edge-tab,
        #${ROOT_ID} .wmr-disc.is-spinning,
        #${ROOT_ID}.is-style-capsule.is-playing .wmr-eq span {
          animation: none !important;
          transition: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function showToast(msg) {
    var toastEl = (state.dom && state.dom.toast) || document.getElementById(TOAST_ID);
    if (!toastEl || !msg) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      toastEl.classList.remove('is-show');
    }, 2400);
  }

  function ensureAudio() {
    var existing = document.getElementById(AUDIO_ID);
    if (existing) {
      state.audio = existing;
      return existing;
    }
    var audio = document.createElement('audio');
    audio.id = AUDIO_ID;
    audio.preload = 'metadata';
    audio.style.display = 'none';
    document.body.appendChild(audio);

    audio.addEventListener('play', updatePlaybackUI);
    audio.addEventListener('pause', updatePlaybackUI);
    audio.addEventListener('timeupdate', updateProgressUI);
    audio.addEventListener('loadedmetadata', updateProgressUI);
    audio.addEventListener('ended', function () {
      state.errorSkipCount = 0;
      if (PLAY_MODES[state.playModeIndex].key === 'single') {
        audio.currentTime = 0;
        audio.play().catch(function () {});
      } else {
        changeTrack(1, true);
      }
    });
    audio.addEventListener('error', function () {
      if (!state.enabled || !state.songs.length) return;
      state.errorSkipCount++;
      if (state.errorSkipCount >= state.songs.length) {
        showToast('当前歌单暂无可播放音源');
        updatePlaybackUI();
        return;
      }
      showToast('音频加载失败，自动切换下一首');
      clearTimeout(state.errorTimer);
      state.errorTimer = setTimeout(function () {
        changeTrack(1, true);
      }, 1200);
    });

    state.audio = audio;
    return audio;
  }

  function removePlayerDOMNodes() {
    state.dom = null;
    var root = document.getElementById(ROOT_ID);
    if (root) root.remove();
    var plModal = document.getElementById(PLAYLIST_MODAL_ID);
    if (plModal) plModal.remove();
    var lrcBar = document.getElementById(LRC_BAR_ID);
    if (lrcBar) lrcBar.remove();
    var toast = document.getElementById(TOAST_ID);
    if (toast) toast.remove();
  }

  function ensureDOM() {
    var existingRoot = document.getElementById(ROOT_ID);
    if (existingRoot && existingRoot.getAttribute('data-style') === state.styleMode) {
      return;
    }
    if (existingRoot) {
      removePlayerDOMNodes();
      state.plDirty = true;
    }

    injectStyles();
    ensureAudio();

    var root = document.createElement('div');
    root.id = ROOT_ID;
    root.setAttribute('data-style', state.styleMode);
    if (state.docked) {
      root.classList.add('is-docked');
    }
    root.classList.add('is-no-anim');
    applySavedBottomPosition(root);

    if (state.styleMode === 'capsule') {
      root.classList.add('is-style-capsule');
      root.innerHTML = `
        <button type="button" class="wmr-edge-tab" id="wmr-handle" title="展开 / 收起音乐播放器">
          <svg class="wmr-edge-arrow" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
        <div class="wmr-cap-shell">
          <div class="wmr-cap-inner">
            <div class="wmr-cap-left">
              <div class="wmr-cap-ring">
                <div class="wmr-disc" id="wmr-disc">
                  <img id="wmr-cover" alt="" style="display:none;" />
                </div>
              </div>
              <div class="wmr-eq"><span></span><span></span><span></span></div>
            </div>
            <div class="wmr-cap-body">
              <div class="wmr-cap-top">
                <div class="wmr-cap-meta">
                  <div class="wmr-cap-title" id="wmr-title">正在加载歌单...</div>
                  <div class="wmr-cap-sub" id="wmr-sub">绚丽彩虹胶囊播放器</div>
                </div>
                <button type="button" class="wmr-mini-btn" id="wmr-pin" title="固定展开 / 自动贴边">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>
                </button>
              </div>
              <div class="wmr-cap-prog">
                <span class="wmr-cap-time" id="wmr-cur">00:00</span>
                <div class="wmr-progress-track" id="wmr-track" title="点击或拖动跳转进度">
                  <div class="wmr-progress-rail"><div class="wmr-progress-fill" id="wmr-fill"></div></div>
                </div>
                <span class="wmr-cap-time" id="wmr-dur">00:00</span>
              </div>
              <div class="wmr-cap-ctrl">
                <div class="wmr-cap-btns">
                  <button type="button" class="wmr-mini-btn" id="wmr-prev" title="上一首">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="19 20 9 12 19 4 19 20"/><rect x="5" y="4" width="2.5" height="16"/></svg>
                  </button>
                  <button type="button" class="wmr-cap-play" id="wmr-play" title="播放 / 暂停">
                    <svg id="wmr-play-ico" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>
                    <svg id="wmr-pause-ico" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style="display:none;"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
                  </button>
                  <button type="button" class="wmr-mini-btn" id="wmr-next" title="下一首">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 4 15 12 5 20 5 4"/><rect x="16.5" y="4" width="2.5" height="16"/></svg>
                  </button>
                </div>
                <input type="range" min="0" max="1" step="0.02" class="wmr-vol-range" id="wmr-vol" title="音量调节" />
                <button type="button" class="wmr-chip-btn" id="wmr-mode" title="切换播放模式" style="font-size:10px;padding:2px 4px !important;">顺序播放</button>
                <button type="button" class="wmr-mini-btn" id="wmr-modal-btn" title="播放列表">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(root);

      var modal = document.createElement('div');
      modal.id = PLAYLIST_MODAL_ID;
      modal.innerHTML = `
        <div class="wmr-pl-box">
          <div class="wmr-pl-inner">
            <div class="wmr-pl-head">
              <span id="wmr-pl-title">播放列表</span>
              <button type="button" class="wmr-pl-close" id="wmr-pl-close" title="关闭">&times;</button>
            </div>
            <div class="wmr-pl-modal-list" id="wmr-pl-list"></div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      state.dom = {
        root: root,
        modal: modal,
        title: document.getElementById('wmr-title'),
        sub: document.getElementById('wmr-sub'),
        cur: document.getElementById('wmr-cur'),
        dur: document.getElementById('wmr-dur'),
        fill: document.getElementById('wmr-fill'),
        disc: document.getElementById('wmr-disc'),
        cover: document.getElementById('wmr-cover'),
        playIco: document.getElementById('wmr-play-ico'),
        pauseIco: document.getElementById('wmr-pause-ico'),
        pin: document.getElementById('wmr-pin'),
        mode: document.getElementById('wmr-mode'),
        vol: document.getElementById('wmr-vol'),
        plTitle: document.getElementById('wmr-pl-title'),
        plList: document.getElementById('wmr-pl-list')
      };
    } else {
      root.innerHTML = `
        <button type="button" class="wmr-edge-tab" id="wmr-handle" title="展开 / 收起彩虹播放器">
          <svg class="wmr-edge-arrow" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
        <div class="wmr-card-border">
          <div class="wmr-card">
            <div class="wmr-stage">
              <div class="wmr-stage-col">
                <div>
                  <div class="wmr-info-line is-title" id="wmr-title">正在加载歌单...</div>
                  <div class="wmr-info-line" id="wmr-artist">未知歌手</div>
                </div>
                <div class="wmr-stage-bottom">
                  <button type="button" class="wmr-mini-btn" id="wmr-pin" title="固定展开 / 自动贴边">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>
                  </button>
                  <button type="button" class="wmr-mini-btn" id="wmr-prev" title="上一首">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="19 20 9 12 19 4 19 20"/><rect x="5" y="4" width="2.5" height="16"/></svg>
                  </button>
                </div>
              </div>

              <div class="wmr-disc-center">
                <div class="wmr-disc" id="wmr-disc">
                  <img id="wmr-cover" alt="" style="display:none;" />
                </div>
                <button type="button" class="wmr-center-play" id="wmr-play" title="播放 / 暂停">
                  <svg id="wmr-play-ico" width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><polygon points="7 4 20 12 7 20 7 4"/></svg>
                  <svg id="wmr-pause-ico" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" style="display:none;"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
                </button>
              </div>

              <div class="wmr-stage-col is-right">
                <div>
                  <div class="wmr-info-line" id="wmr-time">00:00 / 00:00</div>
                  <button type="button" class="wmr-chip-btn" id="wmr-mode" title="切换播放模式">顺序播放</button><br />
                  <button type="button" class="wmr-chip-btn is-active" id="wmr-lrc-toggle" title="开关底部歌词">Lrc歌词开启</button>
                </div>
                <div class="wmr-stage-bottom">
                  <button type="button" class="wmr-mini-btn" id="wmr-search-btn" title="搜索歌曲">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                  </button>
                  <button type="button" class="wmr-mini-btn" id="wmr-next" title="下一首">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 4 15 12 5 20 5 4"/><rect x="16.5" y="4" width="2.5" height="16"/></svg>
                  </button>
                </div>
              </div>
            </div>

            <div class="wmr-bar">
              <div class="wmr-progress-track" id="wmr-track" title="点击或拖动跳转进度">
                <div class="wmr-progress-rail">
                  <div class="wmr-progress-fill" id="wmr-fill"></div>
                </div>
              </div>
              <div class="wmr-bar-actions">
                <button type="button" class="wmr-bar-btn" id="wmr-bar-play" title="播放 / 暂停">
                  <svg id="wmr-bar-play-ico" width="12" height="12" viewBox="0 0 24 24" fill="#1e293b"><polygon points="6 4 20 12 6 20 6 4"/></svg>
                  <svg id="wmr-bar-pause-ico" width="12" height="12" viewBox="0 0 24 24" fill="#1e293b" style="display:none;"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
                </button>
                <input type="range" min="0" max="1" step="0.02" class="wmr-vol-range" id="wmr-vol" title="音量调节" />
                <button type="button" class="wmr-bar-btn" id="wmr-list-btn" title="展开 / 收起播放列表">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1" fill="#1e293b"/><circle cx="4" cy="12" r="1" fill="#1e293b"/><circle cx="4" cy="18" r="1" fill="#1e293b"/></svg>
                </button>
              </div>
            </div>

            <div class="wmr-pl-header" id="wmr-pl-header">
              <span class="wmr-pl-head-left" id="wmr-pl-title">我的音乐 (0)</span>
            </div>
            <div class="wmr-pl-search" id="wmr-pl-search-box">
              <input type="text" id="wmr-pl-search-input" placeholder="输入歌名或歌手筛选..." />
            </div>
            <div class="wmr-pl-list" id="wmr-pl-list"></div>
          </div>
        </div>
      `;
      document.body.appendChild(root);

      var lrcBar = document.createElement('div');
      lrcBar.id = LRC_BAR_ID;
      document.body.appendChild(lrcBar);

      state.dom = {
        root: root,
        title: document.getElementById('wmr-title'),
        artist: document.getElementById('wmr-artist'),
        time: document.getElementById('wmr-time'),
        fill: document.getElementById('wmr-fill'),
        disc: document.getElementById('wmr-disc'),
        cover: document.getElementById('wmr-cover'),
        playIco: document.getElementById('wmr-play-ico'),
        pauseIco: document.getElementById('wmr-pause-ico'),
        barPlayIco: document.getElementById('wmr-bar-play-ico'),
        barPauseIco: document.getElementById('wmr-bar-pause-ico'),
        pin: document.getElementById('wmr-pin'),
        mode: document.getElementById('wmr-mode'),
        lrcToggle: document.getElementById('wmr-lrc-toggle'),
        vol: document.getElementById('wmr-vol'),
        plTitle: document.getElementById('wmr-pl-title'),
        plList: document.getElementById('wmr-pl-list'),
        plSearchBox: document.getElementById('wmr-pl-search-box'),
        plSearchInput: document.getElementById('wmr-pl-search-input'),
        lrcBar: lrcBar
      };
    }

    var toast = document.getElementById(TOAST_ID);
    if (!toast) {
      toast = document.createElement('div');
      toast.id = TOAST_ID;
      document.body.appendChild(toast);
    }
    state.dom.toast = toast;

    bindEvents(root);

    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          root.classList.remove('is-no-anim');
        });
      });
    } else {
      setTimeout(function () {
        root.classList.remove('is-no-anim');
      }, 40);
    }
  }

  function clampBottomPx(root, rawPx) {
    var vh = window.innerHeight || 720;
    var elHeight = (root && root.offsetHeight) ? Math.min(root.offsetHeight, vh - 36) : 140;
    var maxBottom = Math.max(24, vh - Math.max(96, Math.min(elHeight, 180)));
    return Math.round(Math.min(maxBottom, Math.max(12, rawPx)));
  }

  function applySavedBottomPosition(root) {
    if (!root) return;
    try {
      var saved = localStorage.getItem(BOTTOM_STORAGE_KEY);
      if (saved !== null && saved !== '') {
        var parsed = parseFloat(saved);
        if (Number.isFinite(parsed)) {
          root.style.bottom = clampBottomPx(root, parsed) + 'px';
        }
      }
    } catch (e) {}
  }

  function isMobileViewport() {
    return window.innerWidth <= 768;
  }

  function setDocked(docked) {
    var root = (state.dom && state.dom.root) || document.getElementById(ROOT_ID);
    state.docked = !!docked;
    if (root) {
      root.classList.toggle('is-docked', state.docked);
    }
    if (!state.docked) {
      if (state.styleMode === 'classic' && state.plDirty && state.songs.length) {
        renderPlaylist();
      }
      scheduleMobileIdleDock();
    } else {
      clearTimeout(state.idleTimer);
    }
  }

  function scheduleMobileIdleDock() {
    clearTimeout(state.idleTimer);
    if (!state.dockEnabled || state.pinned || state.modalOpen) return;
    if (!isMobileViewport()) return;
    state.idleTimer = setTimeout(function () {
      if (state.dockEnabled && !state.pinned && !state.modalOpen && isMobileViewport()) {
        setDocked(true);
      }
    }, 6500);
  }

  function resolveModeIndex(modeKey) {
    for (var i = 0; i < PLAY_MODES.length; i++) {
      if (PLAY_MODES[i].key === modeKey) return i;
    }
    return 0;
  }

  function updateModeUI() {
    var modeBtn = (state.dom && state.dom.mode) || document.getElementById('wmr-mode');
    if (modeBtn) {
      var mode = PLAY_MODES[state.playModeIndex] || PLAY_MODES[0];
      modeBtn.textContent = mode.label;
      modeBtn.classList.toggle('is-active', mode.key !== 'order');
    }
  }

  function updatePinUI() {
    var pinBtn = (state.dom && state.dom.pin) || document.getElementById('wmr-pin');
    if (pinBtn) {
      pinBtn.classList.toggle('is-active', state.pinned);
      pinBtn.title = state.pinned ? '已固定展开（点击恢复自动贴边）' : '固定展开 / 自动贴边';
    }
  }

  function updateLrcToggleUI() {
    if (state.styleMode !== 'classic') return;
    var btn = (state.dom && state.dom.lrcToggle) || document.getElementById('wmr-lrc-toggle');
    var bar = (state.dom && state.dom.lrcBar) || document.getElementById(LRC_BAR_ID);
    if (btn) {
      btn.textContent = state.lrcBarEnabled ? 'Lrc歌词开启' : 'Lrc歌词关闭';
      btn.classList.toggle('is-active', state.lrcBarEnabled);
    }
    if (bar) {
      var isPlaying = !!(state.audio && !state.audio.paused);
      bar.classList.toggle('is-visible', !!(state.enabled && state.lrcBarEnabled && isPlaying && bar.textContent));
    }
  }

  function updateLyricDisplay(text) {
    if (!text) return;
    if (state.styleMode === 'capsule') {
      var subEl = (state.dom && state.dom.sub) || document.getElementById('wmr-sub');
      if (subEl && text !== state.lastLyric) {
        state.lastLyric = text;
        subEl.textContent = text;
      }
      return;
    }
    var bar = (state.dom && state.dom.lrcBar) || document.getElementById(LRC_BAR_ID);
    if (!bar) return;
    if (text !== state.lastLyric) {
      state.lastLyric = text;
      bar.textContent = text;
    }
    var isPlaying = !!(state.audio && !state.audio.paused);
    bar.classList.toggle('is-visible', !!(state.enabled && state.lrcBarEnabled && isPlaying));
  }

  function updatePlaybackUI() {
    var root = (state.dom && state.dom.root) || document.getElementById(ROOT_ID);
    var disc = (state.dom && state.dom.disc) || document.getElementById('wmr-disc');
    var playIco = (state.dom && state.dom.playIco) || document.getElementById('wmr-play-ico');
    var pauseIco = (state.dom && state.dom.pauseIco) || document.getElementById('wmr-pause-ico');
    var barPlayIco = state.dom && state.dom.barPlayIco;
    var barPauseIco = state.dom && state.dom.barPauseIco;
    var isPlaying = !!(state.audio && !state.audio.paused);

    if (root) root.classList.toggle('is-playing', isPlaying);
    if (disc) disc.classList.toggle('is-spinning', isPlaying);
    if (playIco) playIco.style.display = isPlaying ? 'none' : 'block';
    if (pauseIco) pauseIco.style.display = isPlaying ? 'block' : 'none';
    if (barPlayIco) barPlayIco.style.display = isPlaying ? 'none' : 'block';
    if (barPauseIco) barPauseIco.style.display = isPlaying ? 'block' : 'none';
    updateLrcToggleUI();
  }

  function updateProgressUI() {
    if (!state.audio) return;
    var cur = state.audio.currentTime || 0;
    var dur = state.audio.duration || 0;
    var fillEl = (state.dom && state.dom.fill) || document.getElementById('wmr-fill');

    if (state.styleMode === 'capsule') {
      var curEl = (state.dom && state.dom.cur) || document.getElementById('wmr-cur');
      var durEl = (state.dom && state.dom.dur) || document.getElementById('wmr-dur');
      var curStr = formatTime(cur);
      var durStr = formatTime(dur);
      if (curEl && curStr !== state.lastCurStr) {
        state.lastCurStr = curStr;
        curEl.textContent = curStr;
      }
      if (durEl && durStr !== state.lastDurStr) {
        state.lastDurStr = durStr;
        durEl.textContent = durStr;
      }
    } else {
      var timeEl = (state.dom && state.dom.time) || document.getElementById('wmr-time');
      var timeStr = formatTime(cur) + ' / ' + formatTime(dur);
      if (timeEl && timeStr !== state.lastTimeStr) {
        state.lastTimeStr = timeStr;
        timeEl.textContent = timeStr;
      }
    }

    if (fillEl) {
      var pctNum = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;
      var pctStr = pctNum.toFixed(2) + '%';
      if (pctStr !== state.lastFillPct) {
        state.lastFillPct = pctStr;
        fillEl.style.width = pctStr;
      }
    }

    if (state.lrcLines.length) {
      var lyric = findActiveLrc(state.lrcLines, cur);
      if (lyric) updateLyricDisplay(lyric);
    }
  }

  function scrollActiveTrackIntoView(listEl) {
    if (!listEl) return;
    var activeItem = listEl.querySelector('.wmr-pl-item.is-current');
    if (activeItem && typeof activeItem.scrollIntoView === 'function') {
      activeItem.scrollIntoView({ block: 'nearest' });
    }
  }

  function updatePlaylistHighlight() {
    var listEl = (state.dom && state.dom.plList) || document.getElementById('wmr-pl-list');
    if (!listEl || !listEl.children.length) return;
    var items = listEl.children;
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var idx = parseInt(item.getAttribute('data-idx') || '-1', 10);
      item.classList.toggle('is-current', idx === state.currentIndex);
    }
    if ((state.styleMode === 'classic' && !state.docked && state.playlistOpen) ||
        (state.styleMode === 'capsule' && state.modalOpen)) {
      scrollActiveTrackIntoView(listEl);
    }
  }

  function renderPlaylist() {
    var listEl = (state.dom && state.dom.plList) || document.getElementById('wmr-pl-list');
    var titleEl = (state.dom && state.dom.plTitle) || document.getElementById('wmr-pl-title');
    if (!listEl) return;
    if (titleEl) {
      titleEl.textContent = state.styleMode === 'capsule'
        ? '播放列表（' + state.songs.length + ' 首）'
        : '我的音乐 (' + state.songs.length + ')';
    }

    var q = state.styleMode === 'classic' ? (state.searchQuery || '').trim().toLowerCase() : '';
    var frag = document.createDocumentFragment();
    for (var i = 0; i < state.songs.length; i++) {
      var s = state.songs[i];
      var songName = s.name || s.title || '未知歌曲';
      var songArtist = s.artist || s.author || '未知歌手';
      if (q && songName.toLowerCase().indexOf(q) === -1 && songArtist.toLowerCase().indexOf(q) === -1) {
        continue;
      }
      var item = document.createElement('div');
      item.className = 'wmr-pl-item' + (i === state.currentIndex ? ' is-current' : '');
      item.setAttribute('data-idx', String(i));

      var idxEl = document.createElement('span');
      idxEl.className = 'wmr-pl-idx';
      idxEl.textContent = String(i + 1);

      var textEl = document.createElement('span');
      textEl.className = 'wmr-pl-text';
      textEl.textContent = songName + ' - ' + songArtist;

      item.appendChild(idxEl);
      item.appendChild(textEl);
      frag.appendChild(item);
    }
    listEl.textContent = '';
    listEl.appendChild(frag);
    state.plDirty = false;
    scrollActiveTrackIntoView(listEl);
  }

  function togglePlaylistDrawer(forceOpen) {
    if (state.styleMode !== 'classic') return;
    var listEl = (state.dom && state.dom.plList) || document.getElementById('wmr-pl-list');
    if (!listEl) return;
    state.playlistOpen = forceOpen !== undefined ? !!forceOpen : !state.playlistOpen;
    listEl.classList.toggle('is-collapsed', !state.playlistOpen);
    if (state.playlistOpen && state.plDirty) {
      renderPlaylist();
    }
  }

  function openModalPlaylist() {
    var modal = (state.dom && state.dom.modal) || document.getElementById(PLAYLIST_MODAL_ID);
    if (!modal) return;
    state.modalOpen = true;
    clearTimeout(state.hoverTimer);
    clearTimeout(state.idleTimer);
    if (state.plDirty) renderPlaylist();
    else updatePlaylistHighlight();
    modal.classList.add('is-open');
  }

  function closeModalPlaylist() {
    var modal = (state.dom && state.dom.modal) || document.getElementById(PLAYLIST_MODAL_ID);
    if (!modal) return;
    state.modalOpen = false;
    modal.classList.remove('is-open');
    scheduleMobileIdleDock();
  }

  function openPlaylist() {
    if (state.styleMode === 'capsule') {
      openModalPlaylist();
    } else {
      setDocked(false);
      togglePlaylistDrawer(true);
    }
  }

  function loadTrackLyrics(rawLrc, trackIndex, seq, fallbackText) {
    state.lrcLines = [];
    if (typeof rawLrc !== 'string' || !rawLrc.trim()) {
      updateLyricDisplay(fallbackText);
      return;
    }
    var trimmed = rawLrc.trim();
    var lrcUrl = /^https?:\/\//i.test(trimmed) ? safeUrl(trimmed) : '';
    if (!lrcUrl) {
      state.lrcLines = parseLrc(trimmed);
      var initLyric = state.lrcLines.length ? findActiveLrc(state.lrcLines, 0) : '';
      updateLyricDisplay(initLyric || fallbackText);
      return;
    }
    if (state.lrcCache[lrcUrl] !== undefined) {
      state.lrcLines = parseLrc(state.lrcCache[lrcUrl]);
      var cachedLyric = state.lrcLines.length ? findActiveLrc(state.lrcLines, 0) : '';
      updateLyricDisplay(cachedLyric || fallbackText);
      return;
    }
    updateLyricDisplay(fallbackText);
    fetch(lrcUrl)
      .then(function (resp) { return resp.ok ? resp.text() : ''; })
      .then(function (text) {
        if (typeof text !== 'string') return;
        state.lrcCache[lrcUrl] = text;
        if (!state.enabled || state.lrcSeq !== seq || state.currentIndex !== trackIndex) return;
        state.lrcLines = parseLrc(text);
        if (state.lrcLines.length && state.audio) {
          var lyric = findActiveLrc(state.lrcLines, state.audio.currentTime || 0);
          if (lyric) updateLyricDisplay(lyric);
        }
      })
      .catch(function () {});
  }

  function syncTrackMetaToUI() {
    if (!state.songs.length) return;
    var song = state.songs[state.currentIndex] || {};
    var songTitle = song.name || song.title || '未知歌曲';
    var songArtist = song.artist || song.author || '未知歌手';
    var coverUrl = safeUrl(song.cover || song.pic);

    var titleEl = (state.dom && state.dom.title) || document.getElementById('wmr-title');
    var artistEl = (state.dom && state.dom.artist) || document.getElementById('wmr-artist');
    var coverEl = (state.dom && state.dom.cover) || document.getElementById('wmr-cover');

    if (titleEl) {
      titleEl.textContent = songTitle;
      titleEl.title = songTitle;
    }
    if (artistEl) {
      artistEl.textContent = songArtist;
      artistEl.title = songArtist;
    }
    if (coverEl) {
      if (coverUrl) {
        coverEl.onerror = function () { coverEl.style.display = 'none'; };
        coverEl.src = coverUrl;
        coverEl.style.display = 'block';
      } else {
        coverEl.onerror = null;
        coverEl.removeAttribute('src');
        coverEl.style.display = 'none';
      }
    }
    var fallbackLine = state.styleMode === 'capsule' ? songArtist : (songTitle + ' - ' + songArtist);
    updateLyricDisplay(fallbackLine);
    if (state.audio && state.lrcLines.length) {
      var lyric = findActiveLrc(state.lrcLines, state.audio.currentTime || 0);
      if (lyric) updateLyricDisplay(lyric);
    }
    updatePlaybackUI();
    updateProgressUI();
  }

  function loadTrack(index, shouldPlay, showSwitchToast) {
    if (!state.songs.length) return;
    var len = state.songs.length;
    state.currentIndex = ((index % len) + len) % len;
    var song = state.songs[state.currentIndex] || {};
    var songUrl = safeUrl(song.url);
    var songTitle = song.name || song.title || '未知歌曲';
    var songArtist = song.artist || song.author || '未知歌手';

    state.lastTimeStr = '';
    state.lastCurStr = '';
    state.lastDurStr = '';
    state.lastFillPct = '';
    state.lastLyric = '';

    state.lrcSeq += 1;
    var fallbackLine = state.styleMode === 'capsule' ? songArtist : (songTitle + ' - ' + songArtist);
    loadTrackLyrics(song.lrc || '', state.currentIndex, state.lrcSeq, fallbackLine);
    syncTrackMetaToUI();

    if (!state.plDirty) {
      updatePlaylistHighlight();
    }

    var audio = ensureAudio();
    audio.volume = state.volume;
    clearTimeout(state.errorTimer);
    if (songUrl) {
      audio.src = songUrl;
      if (shouldPlay) {
        if (showSwitchToast) {
          showToast('开始播放 - ' + songTitle);
        }
        audio.play().then(function () {
          state.errorSkipCount = 0;
        }).catch(function () {
          updatePlaybackUI();
        });
      }
    } else {
      try { audio.pause(); } catch (e) {}
      audio.removeAttribute('src');
      audio.load();
      if (shouldPlay) {
        state.errorSkipCount += 1;
        if (state.errorSkipCount >= state.songs.length) {
          showToast('当前歌单暂无有效音源');
        } else {
          state.errorTimer = setTimeout(function () {
            changeTrack(1, true);
          }, 600);
        }
      }
    }
    updatePlaybackUI();
    updateProgressUI();
  }

  function togglePlay() {
    if (!state.songs.length || !state.audio) return;
    state.errorSkipCount = 0;
    clearAutoplayUnlock();
    var song = state.songs[state.currentIndex] || {};
    var songTitle = song.name || song.title || '当前曲目';
    if (state.audio.paused) {
      if (!state.audio.src) {
        loadTrack(state.currentIndex, true, true);
        return;
      }
      state.audio.play().then(function () {
        showToast('继续播放 - ' + songTitle);
      }).catch(function () {});
    } else {
      state.audio.pause();
      showToast('暂停播放 - ' + songTitle);
    }
  }

  function changeTrack(delta, autoPlay) {
    if (!state.songs.length) return;
    var modeKey = (PLAY_MODES[state.playModeIndex] || PLAY_MODES[0]).key;
    var nextIndex;
    if (modeKey === 'random' && state.songs.length > 1) {
      do {
        nextIndex = Math.floor(Math.random() * state.songs.length);
      } while (nextIndex === state.currentIndex);
    } else {
      var step = delta === 0 ? -1 : (delta > 0 ? 1 : -1);
      nextIndex = state.currentIndex + step;
    }
    var shouldPlay = autoPlay !== undefined ? autoPlay : (state.audio && !state.audio.paused);
    loadTrack(nextIndex, shouldPlay, !!shouldPlay);
  }

  function bindEvents(root) {
    var handle = document.getElementById('wmr-handle');
    var playBtn = document.getElementById('wmr-play');
    var barPlayBtn = document.getElementById('wmr-bar-play');
    var prevBtn = document.getElementById('wmr-prev');
    var nextBtn = document.getElementById('wmr-next');
    var pinBtn = document.getElementById('wmr-pin');
    var modeBtn = document.getElementById('wmr-mode');
    var lrcToggleBtn = document.getElementById('wmr-lrc-toggle');
    var listBtn = document.getElementById('wmr-list-btn');
    var modalBtn = document.getElementById('wmr-modal-btn');
    var modalClose = document.getElementById('wmr-pl-close');
    var modal = document.getElementById(PLAYLIST_MODAL_ID);
    var plHeader = document.getElementById('wmr-pl-header');
    var searchBtn = document.getElementById('wmr-search-btn');
    var searchBox = document.getElementById('wmr-pl-search-box');
    var searchInput = document.getElementById('wmr-pl-search-input');
    var plList = document.getElementById('wmr-pl-list');
    var trackEl = document.getElementById('wmr-track');
    var volEl = document.getElementById('wmr-vol');

    if (volEl) {
      volEl.value = String(state.volume);
      volEl.addEventListener('input', function () {
        var v = Math.min(1, Math.max(0, parseFloat(volEl.value) || 0));
        state.volume = v;
        if (state.audio) state.audio.volume = v;
        try { localStorage.setItem(VOLUME_STORAGE_KEY, String(v)); } catch (e) {}
      });
    }

    if (playBtn) playBtn.addEventListener('click', function () { togglePlay(); scheduleMobileIdleDock(); });
    if (barPlayBtn) barPlayBtn.addEventListener('click', function () { togglePlay(); scheduleMobileIdleDock(); });
    if (prevBtn) prevBtn.addEventListener('click', function () { state.errorSkipCount = 0; changeTrack(-1, true); scheduleMobileIdleDock(); });
    if (nextBtn) nextBtn.addEventListener('click', function () { state.errorSkipCount = 0; changeTrack(1, true); scheduleMobileIdleDock(); });

    if (modeBtn) {
      modeBtn.addEventListener('click', function () {
        state.playModeIndex = (state.playModeIndex + 1) % PLAY_MODES.length;
        var mode = PLAY_MODES[state.playModeIndex] || PLAY_MODES[0];
        try { localStorage.setItem(MODE_STORAGE_KEY, mode.key); } catch (e) {}
        updateModeUI();
        showToast('播放模式：' + mode.label);
        scheduleMobileIdleDock();
      });
    }

    if (lrcToggleBtn) {
      lrcToggleBtn.addEventListener('click', function () {
        state.lrcBarEnabled = !state.lrcBarEnabled;
        try { localStorage.setItem(LRC_ENABLE_STORAGE_KEY, state.lrcBarEnabled ? '1' : '0'); } catch (e) {}
        updateLrcToggleUI();
        scheduleMobileIdleDock();
      });
    }

    if (listBtn) listBtn.addEventListener('click', function () { togglePlaylistDrawer(); scheduleMobileIdleDock(); });
    if (plHeader) plHeader.addEventListener('click', function () { togglePlaylistDrawer(); scheduleMobileIdleDock(); });
    if (modalBtn) modalBtn.addEventListener('click', openModalPlaylist);
    if (modalClose) modalClose.addEventListener('click', closeModalPlaylist);
    if (modal) {
      modal.addEventListener('click', function (ev) {
        if (ev.target === modal) closeModalPlaylist();
      });
    }

    if (searchBtn && searchBox && searchInput) {
      searchBtn.addEventListener('click', function () {
        state.searchVisible = !state.searchVisible;
        searchBox.classList.toggle('is-open', state.searchVisible);
        if (state.searchVisible) {
          togglePlaylistDrawer(true);
          searchInput.focus();
        } else {
          state.searchQuery = '';
          searchInput.value = '';
          renderPlaylist();
        }
        scheduleMobileIdleDock();
      });
      searchInput.addEventListener('input', function () {
        state.searchQuery = searchInput.value || '';
        renderPlaylist();
        scheduleMobileIdleDock();
      });
    }

    if (plList) {
      plList.addEventListener('click', function (ev) {
        var item = ev.target && ev.target.closest ? ev.target.closest('.wmr-pl-item') : null;
        if (!item) return;
        var idx = parseInt(item.getAttribute('data-idx') || '', 10);
        if (!Number.isNaN(idx)) {
          loadTrack(idx, true, true);
          if (state.styleMode === 'capsule') closeModalPlaylist();
          else scheduleMobileIdleDock();
        }
      });
    }

    if (trackEl) {
      var seekAt = function (clientX) {
        if (!state.audio || !state.audio.duration) return;
        var rect = trackEl.getBoundingClientRect();
        if (!rect.width) return;
        var ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
        state.audio.currentTime = ratio * state.audio.duration;
        updateProgressUI();
        scheduleMobileIdleDock();
      };
      var dragging = false;
      trackEl.addEventListener('pointerdown', function (ev) {
        if (!state.audio || !state.audio.duration) return;
        dragging = true;
        if (typeof trackEl.setPointerCapture === 'function') {
          try { trackEl.setPointerCapture(ev.pointerId); } catch (e) {}
        }
        seekAt(ev.clientX);
      });
      trackEl.addEventListener('pointermove', function (ev) {
        if (!dragging) return;
        seekAt(ev.clientX);
      });
      var endDrag = function () { dragging = false; };
      trackEl.addEventListener('pointerup', endDrag);
      trackEl.addEventListener('pointercancel', endDrag);
    }

    if (handle) {
      var edgeDragActive = false;
      var edgeDragMoved = false;
      var edgeSuppressClick = false;
      var edgeStartY = 0;
      var edgeStartBottom = 42;
      var edgeCurrentBottom = 42;

      handle.title = '点击展开/收起，按住上下拖动位置';

      handle.addEventListener('pointerdown', function (ev) {
        if (ev.button && ev.button !== 0) return;
        edgeDragActive = true;
        edgeDragMoved = false;
        edgeStartY = ev.clientY;
        var cs = typeof window.getComputedStyle === 'function' ? window.getComputedStyle(root) : null;
        var parsedBottom = cs ? parseFloat(cs.bottom) : parseFloat(root.style.bottom);
        edgeStartBottom = Number.isFinite(parsedBottom) ? parsedBottom : (state.styleMode === 'capsule' ? 24 : 42);
        edgeCurrentBottom = edgeStartBottom;
        clearTimeout(state.hoverTimer);
        if (typeof handle.setPointerCapture === 'function') {
          try { handle.setPointerCapture(ev.pointerId); } catch (e) {}
        }
      });

      handle.addEventListener('pointermove', function (ev) {
        if (!edgeDragActive) return;
        var dy = edgeStartY - ev.clientY;
        if (!edgeDragMoved && Math.abs(dy) >= 6) {
          edgeDragMoved = true;
          root.classList.add('is-dragging');
        }
        if (edgeDragMoved) {
          clearTimeout(state.hoverTimer);
          edgeCurrentBottom = clampBottomPx(root, edgeStartBottom + dy);
          root.style.bottom = edgeCurrentBottom + 'px';
        }
      });

      var endEdgeDrag = function () {
        if (!edgeDragActive) return;
        edgeDragActive = false;
        root.classList.remove('is-dragging');
        if (edgeDragMoved) {
          edgeSuppressClick = true;
          try { localStorage.setItem(BOTTOM_STORAGE_KEY, String(edgeCurrentBottom)); } catch (e) {}
          setTimeout(function () { edgeSuppressClick = false; }, 60);
        }
      };
      handle.addEventListener('pointerup', endEdgeDrag);
      handle.addEventListener('pointercancel', endEdgeDrag);

      handle.addEventListener('click', function () {
        if (edgeSuppressClick) return;
        clearTimeout(state.hoverTimer);
        if (state.docked) {
          setDocked(false);
        } else {
          state.pinned = false;
          updatePinUI();
          setDocked(true);
        }
      });
    }

    if (pinBtn) {
      pinBtn.addEventListener('click', function () {
        state.pinned = !state.pinned;
        updatePinUI();
        if (state.pinned) {
          setDocked(false);
        } else if (state.dockEnabled) {
          scheduleMobileIdleDock();
        }
      });
    }

    root.addEventListener('mouseenter', function () {
      if (isMobileViewport() || root.classList.contains('is-dragging')) return;
      clearTimeout(state.hoverTimer);
      if (state.docked) {
        state.hoverTimer = setTimeout(function () {
          if (!root.classList.contains('is-dragging')) setDocked(false);
        }, 120);
      }
    });

    root.addEventListener('mouseleave', function () {
      if (isMobileViewport() || root.classList.contains('is-dragging')) return;
      clearTimeout(state.hoverTimer);
      if (state.dockEnabled && !state.pinned && !state.modalOpen) {
        state.hoverTimer = setTimeout(function () {
          setDocked(true);
        }, 900);
      }
    });

    if (!state.keydownHandler) {
      state.keydownHandler = function (e) {
        if (!state.enabled) return;
        if (e.code === 'Space') {
          var active = document.activeElement;
          var tag = active && active.tagName ? active.tagName.toUpperCase() : '';
          if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (active && active.isContentEditable)) {
            return;
          }
          e.preventDefault();
          togglePlay();
        } else if (e.key === 'Escape') {
          if (state.modalOpen) closeModalPlaylist();
          else if (!state.docked && !state.pinned) setDocked(true);
        }
      };
      window.addEventListener('keydown', state.keydownHandler);
    }

    if (!state.resizeHandler) {
      state.lastResizeMobile = isMobileViewport();
      state.resizeHandler = function () {
        var r = (state.dom && state.dom.root) || document.getElementById(ROOT_ID);
        if (r && r.style.bottom) {
          var curB = parseFloat(r.style.bottom);
          if (Number.isFinite(curB)) r.style.bottom = clampBottomPx(r, curB) + 'px';
        }
        var nowMobile = isMobileViewport();
        if (nowMobile !== state.lastResizeMobile) {
          state.lastResizeMobile = nowMobile;
          clearTimeout(state.hoverTimer);
          clearTimeout(state.idleTimer);
          if (!state.docked && nowMobile) {
            scheduleMobileIdleDock();
          }
        }
      };
      window.addEventListener('resize', state.resizeHandler);
    }
  }

  function exposeGlobalControls() {
    window.$musicPlayToggle = togglePlay;
    window.$musicChangeSong = function (dir) { changeTrack(dir, true); };
    window.$openList = openPlaylist;
  }

  function clearAutoplayUnlock() {
    state.autoplayPending = false;
    if (state.autoplayUnlockCleanup) {
      state.autoplayUnlockCleanup();
      state.autoplayUnlockCleanup = null;
    }
  }

  function tryAutoplay() {
    if (!state.audio || !state.songs.length) return;
    if (!state.audio.paused) {
      clearAutoplayUnlock();
      return;
    }
    var playPromise = state.audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise.then(function () {
        state.errorSkipCount = 0;
        clearAutoplayUnlock();
      }).catch(function () {
        state.autoplayPending = true;
        if (!state.autoplayUnlockCleanup) {
          var resumeOnce = function (ev) {
            if (!state.enabled || !state.autoplayPending || !state.audio) {
              clearAutoplayUnlock();
              return;
            }
            if (!state.audio.paused) {
              clearAutoplayUnlock();
              return;
            }
            var target = ev && ev.target;
            // 点在播放/切歌等播放器自身按钮上时交给对应按钮逻辑处理，不抢先消费
            if (target && target.closest && target.closest('#wmr-play, #wmr-bar-play, #wmr-prev, #wmr-next')) {
              return;
            }
            var p = state.audio.play();
            if (p && typeof p.then === 'function') {
              p.then(function () {
                clearAutoplayUnlock();
              }).catch(function () {
                // 手机端若本次触摸被判为滑动手势仍未解锁，则保留监听等待下一次有效点击
              });
            }
          };
          state.autoplayUnlockCleanup = function () {
            document.removeEventListener('click', resumeOnce, true);
            document.removeEventListener('touchend', resumeOnce, true);
            document.removeEventListener('keydown', resumeOnce, true);
          };
          document.addEventListener('click', resumeOnce, true);
          document.addEventListener('touchend', resumeOnce, true);
          document.addEventListener('keydown', resumeOnce, true);
        }
      });
    }
  }

  function fetchAndLoadSongs(playerCfg) {
    var sig = [
      playerCfg.api || '',
      playerCfg.server || 'netease',
      playerCfg.type || 'playlist',
      playerCfg.id || '7452421335',
      Array.isArray(playerCfg.customSongs) ? playerCfg.customSongs.length : 0
    ].join('|');

    if (state.inFlightSig === sig || (state.configSig === sig && state.songs.length > 0)) {
      return;
    }
    if (state.fetchAbort) {
      try { state.fetchAbort.abort(); } catch (e) {}
      state.fetchAbort = null;
    }
    state.inFlightSig = sig;
    state.configSig = sig;

    var url = '/api/music?v=' + encodeURIComponent(sig);
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    state.fetchAbort = controller;

    fetch(url, controller ? { cache: 'no-store', signal: controller.signal } : { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (list) {
        if (state.inFlightSig === sig) state.inFlightSig = '';
        if (!state.enabled || state.configSig !== sig) return;
        if (!Array.isArray(list) || list.length === 0) {
          var titleEl = (state.dom && state.dom.title) || document.getElementById('wmr-title');
          if (titleEl) titleEl.textContent = '暂无可播放歌曲';
          return;
        }
        state.songs = list.filter(function (s) { return s && (s.url || s.name || s.title); });
        state.plDirty = true;
        state.lrcCache = Object.create(null);
        if (!state.songs.length) return;
        var titleBadge = (state.dom && state.dom.plTitle) || document.getElementById('wmr-pl-title');
        if (titleBadge) {
          titleBadge.textContent = state.styleMode === 'capsule'
            ? '播放列表（' + state.songs.length + ' 首）'
            : '我的音乐 (' + state.songs.length + ')';
        }
        if (state.styleMode === 'classic' && !state.docked && state.playlistOpen) renderPlaylist();
        var validIndices = [];
        for (var k = 0; k < state.songs.length; k++) {
          if (safeUrl(state.songs[k].url)) validIndices.push(k);
        }
        var startIdx = 0;
        if (validIndices.length > 0) {
          var modeKey = (PLAY_MODES[state.playModeIndex] || PLAY_MODES[0]).key;
          startIdx = modeKey === 'random'
            ? validIndices[Math.floor(Math.random() * validIndices.length)]
            : validIndices[0];
        }
        loadTrack(startIdx, false, false);
        if (playerCfg.autoplay === true) {
          tryAutoplay();
        }
      })
      .catch(function (err) {
        if (state.inFlightSig === sig) state.inFlightSig = '';
        if (err && err.name === 'AbortError') return;
      });
  }

  function initMobileMusicBar(playerCfg) {
    var cfg = playerCfg || window.__WUMING_PLAYER__ || {};
    if (cfg.enabled !== true) {
      destroyRainbowPlayer();
      return;
    }

    var nextStyle = cfg.style === 'capsule' ? 'capsule' : 'classic';
    var styleChanged = state.styleMode !== nextStyle;
    var isFirstMount = !state.dockInitialized;

    state.enabled = true;
    state.styleMode = nextStyle;
    state.dockEnabled = cfg.dock !== false;
    if (isFirstMount) {
      state.pinned = false;
      state.docked = true;
    }

    var cfgMode = (cfg.mode === 'random' || cfg.mode === 'single') ? cfg.mode : 'order';
    var savedVol = null;
    try {
      var rawVol = localStorage.getItem(VOLUME_STORAGE_KEY);
      if (rawVol !== null && rawVol !== '') savedVol = parseFloat(rawVol);
      var rawLrc = localStorage.getItem(LRC_ENABLE_STORAGE_KEY);
      if (rawLrc === '0') state.lrcBarEnabled = false;
      var prevCfgMode = localStorage.getItem(LAST_CFG_MODE_KEY);
      if (prevCfgMode !== null && prevCfgMode !== cfgMode) {
        localStorage.removeItem(MODE_STORAGE_KEY);
      }
      localStorage.setItem(LAST_CFG_MODE_KEY, cfgMode);
      var savedMode = localStorage.getItem(MODE_STORAGE_KEY);
      state.playModeIndex = resolveModeIndex(savedMode || cfgMode);
    } catch (e) {
      state.playModeIndex = resolveModeIndex(cfgMode);
    }
    if (savedVol !== null && Number.isFinite(savedVol)) {
      state.volume = Math.min(1, Math.max(0, savedVol));
    } else if (typeof cfg.volume === 'number' && Number.isFinite(cfg.volume)) {
      state.volume = Math.min(1, Math.max(0, cfg.volume));
    }

    ensureLegacyHidden();
    ensureDOM();
    exposeGlobalControls();

    var volEl = (state.dom && state.dom.vol) || document.getElementById('wmr-vol');
    if (volEl) volEl.value = String(state.volume);
    if (state.audio) state.audio.volume = state.volume;

    updatePinUI();
    updateModeUI();
    updateLrcToggleUI();
    if (isFirstMount) {
      state.dockInitialized = true;
      setDocked(true);
    } else if (styleChanged) {
      setDocked(state.docked);
      if (state.songs.length) {
        syncTrackMetaToUI();
        if (state.styleMode === 'classic' && !state.docked && state.playlistOpen) renderPlaylist();
      }
    }
    fetchAndLoadSongs(cfg);
  }

  function syncPlayerRuntime(playerCfg) {
    initMobileMusicBar(playerCfg);
  }

  function destroyRainbowPlayer() {
    state.enabled = false;
    state.autoplayPending = false;
    state.dockInitialized = false;
    state.modalOpen = false;
    state.inFlightSig = '';
    if (state.fetchAbort) {
      try { state.fetchAbort.abort(); } catch (e) {}
      state.fetchAbort = null;
    }
    clearTimeout(state.hoverTimer);
    clearTimeout(state.idleTimer);
    clearTimeout(state.errorTimer);
    clearTimeout(state.toastTimer);
    if (state.keydownHandler) {
      window.removeEventListener('keydown', state.keydownHandler);
      state.keydownHandler = null;
    }
    if (state.resizeHandler) {
      window.removeEventListener('resize', state.resizeHandler);
      state.resizeHandler = null;
    }
    if (state.autoplayUnlockCleanup) {
      state.autoplayUnlockCleanup();
      state.autoplayUnlockCleanup = null;
    }
    if (state.audio) {
      try { state.audio.pause(); } catch (e) {}
    }
    removePlayerDOMNodes();
  }

  H.initMobileMusicBar = initMobileMusicBar;
  H.syncPlayerRuntime = syncPlayerRuntime;
  H.destroyRainbowPlayer = destroyRainbowPlayer;
})();
