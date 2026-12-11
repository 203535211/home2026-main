// 站长挂钩 · 自定义代码模块：站长在后台填写的自定义 CSS / JS 注入
(function () {
  var H = window.__WUMING_HOOK__;
  if (!H) return;

  // 8. Custom Code Injection (CSS & JS)
  var lastAppliedJs = null;

  function applyCustomCss(css) {
    if (typeof css !== 'string') return;
    let style = document.getElementById('wuming-custom-css');
    if (!style) {
      style = document.createElement('style');
      style.id = 'wuming-custom-css';
      document.head.appendChild(style);
    }
    style.textContent = css;
  }

  function applyCustomJs(js) {
    if (!js || typeof js !== 'string' || !js.trim()) return;
    if (lastAppliedJs === js) return;
    lastAppliedJs = js;
    let oldScript = document.getElementById('wuming-custom-js');
    if (oldScript) oldScript.remove();
    const script = document.createElement('script');
    script.id = 'wuming-custom-js';
    script.textContent = js;
    document.body.appendChild(script);
  }

  H.applyCustomCss = applyCustomCss;
  H.applyCustomJs = applyCustomJs;
})();
