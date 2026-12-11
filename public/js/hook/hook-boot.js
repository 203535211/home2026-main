// 站长挂钩 · 启动模块：本地缓存引导、自定义代码预热与初始化调度（必须最后加载）
(function () {
  var H = window.__WUMING_HOOK__;
  if (!H) return;

  // Instant local cache bootstrap
  try {
    const cachedFav = localStorage.getItem('wuming_custom_favicon');
    if (cachedFav) {
      H.updateSiteFavicon(cachedFav);
    }
    const loadingPref = localStorage.getItem('wuming_loading_screen_enabled');
    if (loadingPref === '0') {
      H.applyDisableLoadingScreen();
    }
    const cachedTitle = localStorage.getItem('wuming_web_title');
    if (cachedTitle && cachedTitle.trim()) {
      document.title = cachedTitle.trim();
    }
    const cachedAnnounce = localStorage.getItem('wuming_cached_announcement');
    if (cachedAnnounce) {
      try {
        H.renderMobileAnnouncement(JSON.parse(cachedAnnounce));
      } catch (e) {}
    }
    const cachedMotto = localStorage.getItem('wuming_cached_motto');
    if (cachedMotto) {
      try {
        const parsedMotto = JSON.parse(cachedMotto);
        if (parsedMotto && parsedMotto.siteTitle) {
          H.syncAllLogos(parsedMotto.siteTitle);
        }
      } catch (e) {}
    }
    const cachedFooter = localStorage.getItem('wuming_cached_footer');
    if (cachedFooter) {
      try {
        const parsedFooter = JSON.parse(cachedFooter);
        if (parsedFooter && typeof parsedFooter === 'object') {
          window.__WUMING_FOOTER__ = parsedFooter;
          H.syncFooterDOM(parsedFooter);
        }
      } catch (e) {}
    }
  } catch (e) {}

  // 0ms startup preheat for custom CSS & JS
  try {
    const cachedCss = localStorage.getItem('wuming_custom_css');
    if (cachedCss) H.applyCustomCss(cachedCss);
    const cachedJs = localStorage.getItem('wuming_custom_js');
    if (cachedJs) {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
          H.applyCustomJs(cachedJs);
        });
      } else {
        H.applyCustomJs(cachedJs);
      }
    }
  } catch (e) {}

  function initBootHooks() {
    H.initSecretAdminTriggers();
    H.initDesktop12CardsStyle();
    H.initGeekContextMenu();
    if (window.__WUMING_PLAYER__ && window.__WUMING_PLAYER__.enabled === true && typeof H.initMobileMusicBar === 'function') {
      H.initMobileMusicBar(window.__WUMING_PLAYER__);
    }
    H.initDynamicData();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBootHooks);
  } else {
    initBootHooks();
  }
})();
