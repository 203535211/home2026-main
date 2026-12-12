// 站长挂钩 · 秘密入口模块：快捷键进入站长后台（已移除页脚/域名点击触发跳转）
(function () {
  var H = window.__WUMING_HOOK__;
  if (!H) return;

  // 1. Secret Admin Access: Shortcut Ctrl+Shift+A (or Cmd+Shift+A)
  function initSecretAdminTriggers() {
    window.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        window.location.href = '/admin/';
      }
    });

    const oldBtn = document.getElementById('wuming-admin-float');
    if (oldBtn) oldBtn.remove();
  }

  H.initSecretAdminTriggers = initSecretAdminTriggers;
})();
