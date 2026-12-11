// 站长挂钩 · 公告模块：全站公告横幅渲染（内容来自 /api/nav 或本地缓存）
(function () {
  var H = window.__WUMING_HOOK__;
  if (!H) return;

  // 5. Dynamic Announcement with Slim Height & Glassmorphism Transparent Design
  function renderMobileAnnouncement(announce) {
    let dismissed = false;
    try {
      dismissed = !!sessionStorage.getItem('wuming_announcement_dismissed');
    } catch (e) {}
    const existing = document.getElementById('wuming-announcement-banner');
    if (!announce || !announce.enabled || !announce.text || dismissed) {
      if (existing) existing.remove();
      if (document.body) document.body.classList.remove('has-top-announcement');
      return;
    }
    if (existing) existing.remove();

    const safeLink = announce.link ? H.safeHref(announce.link) : '';

    const banner = document.createElement('div');
    banner.id = 'wuming-announcement-banner';
    banner.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 999999;
      height: 32px;
      min-height: 32px;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      background: rgba(10, 15, 30, 0.32);
      backdrop-filter: blur(18px) saturate(180%);
      -webkit-backdrop-filter: blur(18px) saturate(180%);
      border-bottom: 1px solid rgba(255, 255, 255, 0.12);
      color: #f8fafc;
      padding: 0 12px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    `;

    banner.innerHTML = `
      <div style="width:100%;max-width:1100px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:8px;height:100%;">
        <div style="display:flex;align-items:center;gap:7px;flex:1;min-width:0;overflow:hidden;white-space:nowrap;">
          <span style="display:inline-flex;align-items:center;padding:1px 5px;border-radius:4px;background:rgba(99,102,241,0.28);border:1px solid rgba(165,180,252,0.25);color:#c7d2fe;font-size:10.5px;font-weight:600;flex-shrink:0;line-height:1.2;">公告</span>
          <span style="font-size:11.5px;font-weight:500;line-height:1;color:rgba(255,255,255,0.95);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;text-shadow:0 1px 2px rgba(0,0,0,0.45);">${H.escapeHtml(announce.text)}</span>
          ${safeLink ? `<a href="${H.escapeHtml(safeLink)}" style="color:#a5b4fc;text-decoration:none;font-weight:600;font-size:11px;white-space:nowrap;flex-shrink:0;border-bottom:1px dashed rgba(165,180,252,0.6);text-shadow:0 1px 2px rgba(0,0,0,0.45);" target="_blank" rel="noopener noreferrer">查看详情 &rarr;</a>` : ''}
        </div>
        <button id="wuming-close-announce" style="background:none;border:none;color:rgba(255,255,255,0.6);font-size:16px;cursor:pointer;padding:0 4px;line-height:1;border-radius:4px;flex-shrink:0;outline:none;transition:color 0.2s;" onmouseenter="this.style.color='#fff'" onmouseleave="this.style.color='rgba(255,255,255,0.6)'" title="关闭公告">&times;</button>
      </div>
    `;

    document.body.classList.add('has-top-announcement');
    document.body.appendChild(banner);
    document.getElementById('wuming-close-announce').onclick = function () {
      banner.remove();
      document.body.classList.remove('has-top-announcement');
      try {
        sessionStorage.setItem('wuming_announcement_dismissed', 'true');
      } catch (e) {}
    };
  }

  H.renderMobileAnnouncement = renderMobileAnnouncement;
})();
