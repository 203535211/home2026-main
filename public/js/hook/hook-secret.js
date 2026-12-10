// 站长挂钩 · 秘密入口模块：快捷键与页脚/Logo 三击进入站长后台
(function () {
  var H = window.__WUMING_HOOK__;
  if (!H) return;

  // 1. Secret Admin Access: Shortcut Ctrl+Shift+A (or Cmd+Shift+A) & Triple-click on footer/logo
  function initSecretAdminTriggers() {
    window.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        window.location.href = '/admin/';
      }
    });

    let secretClicks = 0;
    let secretTimer = null;
    document.addEventListener('click', function (e) {
      const target = e.target;
      if (!target) return;
      const isTarget = target.closest('footer, .footer, .power, .logo, #logo, .site-title, [class*="footer"], [class*="copyright"]');
      if (isTarget) {
        secretClicks++;
        clearTimeout(secretTimer);
        secretTimer = setTimeout(function () {
          secretClicks = 0;
        }, 1200);
        if (secretClicks >= 3) {
          secretClicks = 0;
          window.location.href = '/admin/';
        }
      }
    });

    const oldBtn = document.getElementById('wuming-admin-float');
    if (oldBtn) oldBtn.remove();
  }

  H.initSecretAdminTriggers = initSecretAdminTriggers;
})();
