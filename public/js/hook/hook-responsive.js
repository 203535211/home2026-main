// 站长挂钩 · 自适应模块：Logo 标题宽度自适应、Logo/页脚内容同步、桌面模式识别
(function () {
  var H = window.__WUMING_HOOK__;
  if (!H) return;

  // 4. Synchronize All Domain Logos & Auto-Fit Mobile Logo Title Width
  function fitMobileLogoTitle() {
    const logoEl = document.querySelector('.message .logo');
    if (!logoEl) return;
    const imgEl = logoEl.querySelector('.logo-img');
    const nameEl = logoEl.querySelector('.name');
    const bgEl = logoEl.querySelector('.name .bg');
    const smEl = logoEl.querySelector('.name .sm');
    if (!imgEl || !nameEl || !bgEl || !smEl) return;

    const isMobile = window.innerWidth <= 720;
    const baseBgPx = isMobile ? 72 : 80; // 4.5rem on mobile, 5rem on desktop
    const baseSmPx = 32; // 2rem

    // Reset to base font size to measure natural text width
    bgEl.style.setProperty('font-size', baseBgPx + 'px', 'important');
    smEl.style.setProperty('font-size', baseSmPx + 'px', 'important');

    // Use the motto card (.message .description) or locked logo container width as the unstretched reference width
    const descEl = document.querySelector('.message .description');
    const descRect = descEl ? descEl.getBoundingClientRect() : null;
    const logoRect = logoEl.getBoundingClientRect();
    const imgRect = imgEl.getBoundingClientRect();

    const targetRowWidth = (descRect && descRect.width > 120) ? descRect.width : logoRect.width;
    if (!targetRowWidth || !imgRect.width) return;

    // Account for any CSS transform scale on #main during entry animation
    const mainScale = (imgEl.offsetWidth > 0) ? (imgRect.width / imgEl.offsetWidth) : 1;
    const padLeft = (isMobile ? 14 : 22) * mainScale;
    const safetyRight = (isMobile ? 8 : 10) * mainScale;
    const gapWidth = 6 * mainScale;

    const availableWidth = targetRowWidth - imgRect.width - padLeft - safetyRight;
    const bgWidth = bgEl.getBoundingClientRect().width;
    const smWidth = smEl.getBoundingClientRect().width;
    const currentTotalWidth = bgWidth + smWidth + gapWidth;

    if (availableWidth > 50 && currentTotalWidth > 10) {
      let ratio = availableWidth / currentTotalWidth;
      if (isMobile) {
        // On mobile: both shrink long domains AND stretch normal domains to fill the row up to the card's right edge
        ratio = Math.max(0.32, Math.min(1.25, ratio));
        const finalBgPx = Math.round(baseBgPx * ratio * 10) / 10;
        const finalSmPx = Math.round(baseSmPx * ratio * 10) / 10;
        bgEl.style.setProperty('font-size', finalBgPx + 'px', 'important');
        smEl.style.setProperty('font-size', finalSmPx + 'px', 'important');
      } else {
        // On desktop: only auto-shrink if domain exceeds the 460px container so it never truncates with ...
        if (ratio < 0.98) {
          ratio = Math.max(0.35, ratio);
          const finalBgPx = Math.round(baseBgPx * ratio * 10) / 10;
          const finalSmPx = Math.round(baseSmPx * ratio * 10) / 10;
          bgEl.style.setProperty('font-size', finalBgPx + 'px', 'important');
          smEl.style.setProperty('font-size', finalSmPx + 'px', 'important');
          nameEl.style.setProperty('overflow', 'visible', 'important');
          nameEl.style.setProperty('text-overflow', 'clip', 'important');
        } else {
          bgEl.style.removeProperty('font-size');
          smEl.style.removeProperty('font-size');
        }
      }
    }
  }

  if ('fonts' in document && document.fonts.ready) {
    document.fonts.ready.then(function () {
      fitMobileLogoTitle();
      setTimeout(fitMobileLogoTitle, 120);
    }).catch(function () {});
  }
  // 自适应触发方式（替代原 setInterval(fitMobileLogoTitle, 800) 常驻轮询，行为等价）：
  // 1) 入场动画与首屏挂载期布局仍在变化，先立即执行一次，再以原 800ms 节奏预热 10 次（约 8 秒）；
  // 2) 之后 Logo 文案/子节点的变化由 MutationObserver 即时触发重算；
  // 3) 窗口尺寸变化走上面的 resize 监听，字体就绪走上面的 fonts.ready 回调。
  fitMobileLogoTitle();
  var fitWarmupCount = 0;
  var fitWarmupTimer = setInterval(function () {
    fitMobileLogoTitle();
    fitWarmupCount++;
    if (fitWarmupCount >= 10) clearInterval(fitWarmupTimer);
  }, 800);
  if ('MutationObserver' in window && document.body) {
    var fitScheduled = false;
    function scheduleLogoFit() {
      if (fitScheduled) return;
      fitScheduled = true;
      requestAnimationFrame(function () {
        fitScheduled = false;
        fitMobileLogoTitle();
      });
    }
    function mutationTouchesLogo(mutation) {
      var target = mutation.target;
      var el = target && target.nodeType === 3 ? target.parentElement : target;
      if (el && el.closest && el.closest('.message .logo')) return true;
      var added = mutation.addedNodes || [];
      for (var i = 0; i < added.length; i++) {
        var node = added[i];
        if (node.nodeType !== 1) continue;
        if ((node.matches && node.matches('.message .logo')) ||
            (node.querySelector && node.querySelector('.message .logo'))) return true;
      }
      return false;
    }
    var logoObserver = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        if (mutationTouchesLogo(mutations[i])) {
          scheduleLogoFit();
          return;
        }
      }
    });
    logoObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function syncAllLogos(siteTitle) {
    if (!siteTitle) return;
    const parts = siteTitle.replace(/^(https?:\/\/)/, '').split('.');
    const p1 = parts[0] || '';
    const p2 = parts.length > 1 ? '.' + parts.slice(1).join('.') : '';

    // Update both .message .logo and .right .logo and modals
    const logos = document.querySelectorAll('.logo');
    logos.forEach(function (logo) {
      const sp1 = logo.querySelector('.bg');
      const sp2 = logo.querySelector('.sm');
      if (sp1 && p1) sp1.textContent = p1;
      if (sp2 && p2) sp2.textContent = p2;
    });

    if (typeof window.__WUMING_UPDATE_SITE_TITLE__ === 'function') {
      window.__WUMING_UPDATE_SITE_TITLE__(siteTitle);
    }
    fitMobileLogoTitle();
  }

  // 4.1 Synchronize Footer Copyright Info
  function syncFooterDOM(footer) {
    if (!footer || typeof footer !== 'object') return;
    if (typeof window.__WUMING_UPDATE_FOOTER__ === 'function') {
      window.__WUMING_UPDATE_FOOTER__(footer);
    }
    const powerEl = document.querySelector('#footer .power');
    if (powerEl) {
      const startEl = powerEl.querySelector('.site-start');
      const currYear = new Date().getFullYear();
      const sYear = (footer.startYear || '2012').trim();
      if (startEl) {
        if (String(sYear) && String(sYear) !== String(currYear)) {
          startEl.textContent = `${sYear} - `;
          startEl.style.display = '';
        } else {
          startEl.textContent = '';
          startEl.style.display = 'none';
        }
      }
      const links = powerEl.querySelectorAll('a');
      const authorLink = links.length > 1 ? links[links.length - 1] : links[0];
      if (authorLink) {
        if (footer.author !== undefined) {
          authorLink.textContent = footer.author;
        }
        if (footer.url !== undefined) {
          if (footer.url && footer.url.trim()) {
            authorLink.href = H.safeHref(footer.url) || '#';
            authorLink.style.pointerEvents = 'auto';
          } else {
            authorLink.removeAttribute('href');
            authorLink.style.pointerEvents = 'none';
          }
        }
      }
    }
  }

  // Desktop Mode Detection (Screen Width > 720 OR Desktop User-Agent string)
  function isDesktopMode() {
    if (typeof window === 'undefined') return false;
    if (window.innerWidth > 720) return true;
    try {
      const ua = (navigator.userAgent || '').toLowerCase();
      const isMobileDevice = /android|iphone|ipod|mobile|blackberry|iemobile|mqqbrowser|juc|fennec|wosbrowser|browserng|webos|symbian/i.test(ua);
      const isDesktopPlatform = /windows nt|macintosh|mac os x.*intel|x11.*linux x86_64/i.test(ua);
      if (isDesktopPlatform && !isMobileDevice) {
        return true;
      }
    } catch (e) {}
    return false;
  }
  window.__WUMING_IS_DESKTOP__ = isDesktopMode;

  function syncDesktopClass() {
    if (isDesktopMode()) {
      document.documentElement.classList.add('wuming-desktop-mode');
    } else {
      document.documentElement.classList.remove('wuming-desktop-mode');
    }
  }
  syncDesktopClass();
  var resizeRafId = 0;
  window.addEventListener('resize', function () {
    if (resizeRafId) return;
    resizeRafId = requestAnimationFrame(function () {
      resizeRafId = 0;
      syncDesktopClass();
      fitMobileLogoTitle();
    });
  }, { passive: true });

  // 7. Desktop 12-Card Adaptive Layout CSS (Disabled - front-end strictly preserves standard 6 cards)
  function initDesktop12CardsStyle() {
    const oldStyle = document.getElementById('wuming-desktop-12cards-style');
    if (oldStyle && oldStyle.parentNode) {
      oldStyle.parentNode.removeChild(oldStyle);
    }
  }

  H.fitMobileLogoTitle = fitMobileLogoTitle;
  H.syncAllLogos = syncAllLogos;
  H.syncFooterDOM = syncFooterDOM;
  H.initDesktop12CardsStyle = initDesktop12CardsStyle;
})();
