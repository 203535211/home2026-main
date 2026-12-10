// 站长挂钩 · 核心模块：幂等守卫、共享命名空间与基础工具
// 由原 public/admin-hook.js 按职责拆分而来。本文件必须最先加载：
// 它创建 window.__WUMING_HOOK__ 命名空间，其余 hook 模块都挂在它上面。
(function () {
  // 幂等守卫：重复引入时直接返回，避免监听/定时器重复注册
  if (window.__WUMING_HOOK_LOADED__) return;
  window.__WUMING_HOOK_LOADED__ = true;

  // 共享命名空间：跨模块调用一律走 H.xxx，不新造隐式全局变量
  var H = window.__WUMING_HOOK__ = window.__WUMING_HOOK__ || {};

  // Suppress legacy weather error toasts / rejections if any
  window.addEventListener('unhandledrejection', function (event) {
    if (event && event.reason && (String(event.reason).includes('地区查询失败') || String(event.reason).includes('天气信息获取失败'))) {
      event.preventDefault();
    }
  });

  // 0. Force Immediate Clock & Title Font Preload into Memory
  if ('fonts' in document) {
    try {
      document.fonts.load('1em UnidreamLED');
      document.fonts.load('1em Pacifico-Regular');
    } catch (e) {}
  }

  // Favicon dynamic updater
  function updateSiteFavicon(href) {
    if (!href) return;
    const selectors = ["link[rel*='icon']", "link[rel='apple-touch-icon']", "link[rel='bookmark']", "link[rel='apple-touch-icon-precomposed']"];
    let links = document.querySelectorAll(selectors.join(','));
    if (!links || links.length === 0) {
      const link = document.createElement('link');
      link.rel = 'icon';
      link.href = href;
      document.head.appendChild(link);
    } else {
      links.forEach(function (el) {
        el.href = href;
      });
    }
  }

  // Loading Screen (开屏加载动画) Instant Switcher
  function applyDisableLoadingScreen() {
    document.documentElement.classList.add('instant-entry');
    document.documentElement.classList.add('disable-loading-screen');
    const loader = document.getElementById('loader-wrapper');
    if (loader) {
      loader.classList.add('loaded');
      loader.style.display = 'none';
      loader.style.visibility = 'hidden';
    }
    try {
      sessionStorage.setItem('wuming_loaded', '1');
    } catch (e) {}
  }

  // XSS 防护工具：KV 数据拼入 innerHTML 前必须转义；URL 只允许 http/https 与相对路径
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m];
    });
  }
  function safeUrl(value) {
    var url = String(value == null ? '' : value).trim();
    if (!url) return '#';
    if (/^https?:\/\//i.test(url)) return escapeHtml(url);
    if (/^mailto:[^\s<>"']+$/i.test(url)) return escapeHtml(url);
    if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return '#';
    if (url.indexOf('//') === 0) return '#';
    return escapeHtml(url);
  }
  function safeHref(value) {
    var url = String(value == null ? '' : value).trim();
    if (!url) return '';
    if (/^https?:\/\//i.test(url)) return url;
    if (/^mailto:[^\s<>"']+$/i.test(url)) return url;
    if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return '';
    if (url.indexOf('//') === 0) return '';
    return url;
  }

  H.updateSiteFavicon = updateSiteFavicon;
  H.applyDisableLoadingScreen = applyDisableLoadingScreen;
  H.escapeHtml = escapeHtml;
  H.safeUrl = safeUrl;
  H.safeHref = safeHref;
})();
