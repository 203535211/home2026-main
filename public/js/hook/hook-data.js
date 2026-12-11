// 站长挂钩 · 数据模块：拉取 /api/nav 并把站长配置分发到各模块与全局变量
(function () {
  var H = window.__WUMING_HOOK__;
  if (!H) return;

  // 6. Dynamic Data Fetch & Coordination
  function initDynamicData() {
    fetch('/api/nav')
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (!data || !data.data) return;
        const d = data.data;
        window.__WUMING_DATA__ = d;

        // Dynamic Web Title (<title> in browser tab)
        const targetTitle = d.webTitle || (d.settings && d.settings.siteTitle);
        if (targetTitle && typeof targetTitle === 'string' && targetTitle.trim()) {
          document.title = targetTitle.trim();
          try {
            localStorage.setItem('wuming_web_title', targetTitle.trim());
          } catch (e) {}
        }

        // Dynamic Favicon
        const targetFavicon = d.favicon || (d.settings && d.settings.favicon);
        if (targetFavicon && typeof targetFavicon === 'string' && targetFavicon.trim()) {
          const favHref = targetFavicon.trim();
          try {
            localStorage.setItem('wuming_custom_favicon', favHref);
          } catch (e) {}
          H.updateSiteFavicon(favHref);
        }

        // Loading Screen (开屏加载动画遮罩) Toggle
        const enableLoading = (d.enableLoadingScreen !== undefined)
          ? d.enableLoadingScreen
          : (d.settings && d.settings.enableLoadingScreen !== undefined)
            ? d.settings.enableLoadingScreen
            : true;

        try {
          localStorage.setItem('wuming_loading_screen_enabled', enableLoading ? '1' : '0');
        } catch (e) {}

        if (enableLoading === false) {
          H.applyDisableLoadingScreen();
        } else {
          document.documentElement.classList.remove('disable-loading-screen');
        }

        // Global Wallpaper (全站壁纸外观系统)
        if (d.wallpaper) {
          window.__WUMING_WALLPAPER__ = d.wallpaper;
          try {
            localStorage.setItem('wuming_cached_wallpaper', JSON.stringify(d.wallpaper));
          } catch (e) {}
          if (typeof window.__WUMING_UPDATE_WALLPAPER__ === 'function') {
            window.__WUMING_UPDATE_WALLPAPER__(d.wallpaper);
          }
        }

        // Player configuration (Default disabled unless explicitly enabled)
        if (d.player) {
          window.__WUMING_PLAYER__ = d.player;
          try {
            localStorage.setItem('wuming_cached_player', JSON.stringify(d.player));
          } catch (e) {}
          if (d.player.enabled !== true) {
            document.documentElement.classList.remove('wuming-music-docked');
            let playerStyle = document.getElementById('wuming-player-hidden-style');
            if (!playerStyle) {
              playerStyle = document.createElement('style');
              playerStyle.id = 'wuming-player-hidden-style';
              document.head.appendChild(playerStyle);
            }
            playerStyle.textContent = `
              .music, #music-player, .aplayer, .music-menu, .music-open, [class*="aplayer"], [class*="Music"], #wuming-mobile-music, #wuming-rainbow-player, #wuming-rainbow-playlist, #wuming-rainbow-lrc, #wuming-rainbow-toast {
                display: none !important;
                visibility: hidden !important;
                pointer-events: none !important;
              }
            `;
            if (typeof H.destroyRainbowPlayer === 'function') {
              H.destroyRainbowPlayer();
            }
            const mBar = document.getElementById('wuming-mobile-music');
            if (mBar) mBar.remove();
            document.querySelectorAll('audio').forEach(function (audio) {
              if (!audio.paused) {
                try { audio.pause(); } catch (e) {}
              }
            });
          } else {
            // Player is ENABLED -> Apply dock only when configured, sync volume/autoplay, init rainbow player
            document.documentElement.classList.toggle('wuming-music-docked', d.player.dock === true);
            const hStyle = document.getElementById('wuming-player-hidden-style');
            if (hStyle) hStyle.remove();
            const h0ms = document.getElementById('wuming-player-hidden-0ms');
            if (h0ms) h0ms.remove();
            H.initMobileMusicBar(d.player);
          }
        }

        // Announcement
        if (d.announcement) {
          try {
            localStorage.setItem('wuming_cached_announcement', JSON.stringify(d.announcement));
          } catch (e) {}
          H.renderMobileAnnouncement(d.announcement);
        }

        // Motto & Domain Logo
        if (d.motto) {
          window.__WUMING_MOTTO__ = d.motto;
          try {
            localStorage.setItem('wuming_cached_motto', JSON.stringify(d.motto));
          } catch (e) {}
          if (typeof window.__WUMING_UPDATE_MOTTO__ === 'function') {
            window.__WUMING_UPDATE_MOTTO__(d.motto);
          }

          function syncMottoDOM() {
            // Update motto text in cards
            let synced = false;
            const descCard = document.querySelector('.description.cards .content .text');
            if (descCard) {
              const ps = descCard.querySelectorAll('p');
              if (ps.length >= 2) {
                if (d.motto.hello && !ps[0].textContent.includes('Oops') && !ps[0].textContent.includes('哎呀')) {
                  ps[0].textContent = d.motto.hello;
                }
                if (d.motto.text && !ps[1].textContent.includes('关闭') && !ps[1].textContent.includes('哎呀')) {
                  ps[1].textContent = d.motto.text;
                }
                synced = true;
              }
            }
            H.syncAllLogos(d.motto.siteTitle);
            return synced;
          }

          let mottoStable = syncMottoDOM() ? 1 : 0;
          let count = 0;
          const timer = setInterval(function () {
            if (syncMottoDOM()) mottoStable++;
            else mottoStable = 0;
            count++;
            if (mottoStable >= 4 || count >= 24) clearInterval(timer);
          }, 250);
        }

        // Footer Copyright Info
        const footerCfg = d.footer || (d.settings && d.settings.footer);
        if (footerCfg && typeof footerCfg === 'object') {
          window.__WUMING_FOOTER__ = footerCfg;
          try {
            localStorage.setItem('wuming_cached_footer', JSON.stringify(footerCfg));
          } catch (e) {}
          H.syncFooterDOM(footerCfg);
          let footerStable = document.querySelector('#footer .power') ? 1 : 0;
          let fCount = 0;
          const fTimer = setInterval(function () {
            H.syncFooterDOM(footerCfg);
            if (document.querySelector('#footer .power')) footerStable++;
            else footerStable = 0;
            fCount++;
            if (footerStable >= 4 || fCount >= 20) clearInterval(fTimer);
          }, 250);
        }

        // 6-Grid Links
        if (Array.isArray(d.links) && d.links.length > 0) {
          window.__WUMING_LINKS__ = d.links;
          try {
            localStorage.setItem('wuming_cached_links', JSON.stringify(d.links));
          } catch (e) {}
          if (typeof window.__WUMING_UPDATE_LINKS__ === 'function') {
            window.__WUMING_UPDATE_LINKS__(d.links);
          }
        }

        // Social Links
        if (Array.isArray(d.socials) && d.socials.length > 0) {
          window.__WUMING_SOCIALS__ = d.socials;
          try {
            localStorage.setItem('wuming_cached_socials', JSON.stringify(d.socials));
          } catch (e) {}
          if (typeof window.__WUMING_UPDATE_SOCIALS__ === 'function') {
            window.__WUMING_UPDATE_SOCIALS__(d.socials);
          }
        }

        // Custom Code Injection (CSS & JS)
        if (d.customCss !== undefined) {
          H.applyCustomCss(d.customCss);
          try {
            localStorage.setItem('wuming_custom_css', d.customCss);
          } catch (e) {}
        }
        if (d.customJs !== undefined) {
          H.applyCustomJs(d.customJs);
          try {
            localStorage.setItem('wuming_custom_js', d.customJs);
          } catch (e) {}
        }
      })
      .catch(function () {});
  }

  H.initDynamicData = initDynamicData;
})();
