// 站长挂钩 · 右键菜单模块：极客风自定义右键菜单
(function () {
  var H = window.__WUMING_HOOK__;
  if (!H) return;

  // 9. Exquisite Geek Right-Click Menu
  function initGeekContextMenu() {
    if (window.location.pathname.startsWith('/admin')) return;

    // Toast utility
    function showMenuToast(msg) {
      const t = document.createElement('div');
      t.style.cssText = `
        position: fixed;
        top: 24px;
        left: 50%;
        transform: translateX(-50%) translateY(-10px);
        padding: 8px 16px;
        border-radius: 20px;
        background: rgba(15, 23, 42, 0.88);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(255, 255, 255, 0.2);
        color: #ffffff;
        font-size: 13px;
        font-weight: 500;
        z-index: 10000000;
        box-shadow: 0 8px 24px rgba(0,0,0,0.4);
        opacity: 0;
        transition: all 0.25s ease;
        pointer-events: none;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      `;
      t.textContent = msg;
      document.body.appendChild(t);
      requestAnimationFrame(function () {
        t.style.opacity = '1';
        t.style.transform = 'translateX(-50%) translateY(0)';
      });
      setTimeout(function () {
        t.style.opacity = '0';
        t.style.transform = 'translateX(-50%) translateY(-10px)';
        setTimeout(function () {
          t.remove();
        }, 300);
      }, 2000);
    }

    let menuEl = null;

    function hideMenu() {
      if (menuEl) {
        menuEl.style.opacity = '0';
        menuEl.style.transform = 'scale(0.95)';
        setTimeout(function () {
          if (menuEl) {
            menuEl.remove();
            menuEl = null;
          }
        }, 150);
      }
    }

    window.addEventListener('click', hideMenu);
    window.addEventListener('wheel', hideMenu);
    window.addEventListener('resize', hideMenu);
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') hideMenu();
    });

    window.addEventListener(
      'contextmenu',
      function (e) {
        if (window.location.pathname.startsWith('/admin')) return;
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();

        if (menuEl) menuEl.remove();

        menuEl = document.createElement('div');
        menuEl.id = 'wuming-geek-menu';
        menuEl.style.cssText = `
          position: fixed;
          z-index: 9999999;
          min-width: 175px;
          background: rgba(15, 23, 42, 0.88);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: 16px;
          box-shadow: 0 16px 40px rgba(0, 0, 0, 0.45);
          padding: 6px;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          color: #f8fafc;
          user-select: none;
          opacity: 0;
          transform: scale(0.95);
          transition: opacity 0.18s ease, transform 0.18s ease;
        `;

        const menuItems = [
          {
            icon: '🖼️',
            label: '换一张壁纸',
            action: function () {
              const bgImg = document.querySelector('.cover .bg') || document.querySelector('.cover img');
              let wp = window.__WUMING_WALLPAPER__;
              if (!wp) {
                try {
                  const cached = localStorage.getItem('wuming_cached_wallpaper');
                  if (cached) wp = JSON.parse(cached);
                } catch (e) {}
              }
              if (!wp) {
                try {
                  const storeData = localStorage.getItem('data');
                  if (storeData) {
                    const parsed = JSON.parse(storeData);
                    if (parsed && parsed.coverType) {
                      wp = { type: parsed.coverType };
                    }
                  }
                } catch (e) {}
              }
              const wpType = (wp && wp.type) ? String(wp.type).toLowerCase() : 'default';
              const timeStamp = Date.now();

              if (wpType === 'views' || wpType === '2') {
                if (bgImg) bgImg.src = `https://api-img.52wa.top/api?id=fengjing&_t=${timeStamp}`;
                showMenuToast('已刷新一张自然风景壁纸 ✨');
              } else if (wpType === 'bing' || wpType === '1') {
                if (bgImg) bgImg.src = `https://bing.biturl.top/?resolution=1920&format=image&index=0&mkt=zh-CN&_t=${timeStamp}`;
                showMenuToast('已刷新今日必应壁纸 ✨');
              } else if (wpType === 'acg' || wpType === '3') {
                if (bgImg) bgImg.src = `https://api-img.52wa.top/api?id=ACG&_t=${timeStamp}`;
                showMenuToast('已刷新一张动漫精选壁纸 ✨');
              } else if (wpType === 'custom' && wp.customUrl) {
                const safeCustomUrl = H.safeHref ? H.safeHref(wp.customUrl) : wp.customUrl;
                if (bgImg && safeCustomUrl) {
                  if (/^(https?:\/\/|\/)/i.test(safeCustomUrl)) {
                    const hashIdx = safeCustomUrl.indexOf('#');
                    const base = hashIdx >= 0 ? safeCustomUrl.slice(0, hashIdx) : safeCustomUrl;
                    const hash = hashIdx >= 0 ? safeCustomUrl.slice(hashIdx) : '';
                    bgImg.src = base + (base.includes('?') ? '&' : '?') + `_t=${timeStamp}` + hash;
                  } else {
                    bgImg.src = safeCustomUrl;
                  }
                }
                showMenuToast('已重新加载自定义壁纸 ✨');
              } else {
                const isMobileWp = window.matchMedia('(max-width: 768px)').matches;
                const nextIdx = Math.floor(Math.random() * (isMobileWp ? 73 : 11)) + 1;
                if (bgImg) bgImg.src = isMobileWp ? `/images/mobile/background${nextIdx}.webp` : `/images/background${nextIdx}.webp`;
                showMenuToast(`已切换至壁纸 #${nextIdx}`);
              }
            }
          },
          {
            icon: '👁️',
            label: '壁纸纯享模式',
            action: function () {
              const main = document.getElementById('main');
              if (main) {
                const isHidden = main.style.display === 'none';
                main.style.display = isHidden ? '' : 'none';
                showMenuToast(isHidden ? '已退出壁纸纯享模式' : '已开启壁纸纯享模式');
              }
            }
          },
          {
            icon: '🎵',
            label: '播放 / 暂停音乐',
            action: function () {
              const rainbowAudio = document.getElementById('wuming-rainbow-audio');
              const audio = rainbowAudio || document.querySelector('audio');
              if (typeof window.$musicPlayToggle === 'function' && rainbowAudio) {
                try {
                  const willPlay = rainbowAudio.paused;
                  window.$musicPlayToggle();
                  showMenuToast(willPlay ? '背景音乐已播放' : '背景音乐已暂停');
                  return;
                } catch (e) {}
              }
              if (audio) {
                if (audio.paused) {
                  audio.play().then(function () {
                    showMenuToast('背景音乐已播放');
                  }).catch(function () {
                    showMenuToast('浏览器拦截了播放，请点击页面后再试');
                  });
                } else {
                  audio.pause();
                  showMenuToast('背景音乐已暂停');
                }
              } else {
                showMenuToast('音乐播放器未启用或歌单加载中');
              }
            }
          },
          { divider: true },
          {
            icon: '📋',
            label: '复制本站网址',
            action: function () {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(window.location.href).then(function () {
                  showMenuToast('站点链接已复制到剪贴板！');
                }).catch(function () {
                  showMenuToast('复制失败，请手动复制地址栏链接');
                });
              } else {
                showMenuToast('当前环境不支持自动复制，请手动复制');
              }
            }
          },
          {
            icon: '⚙️',
            label: '站长后台管理',
            action: function () {
              window.location.href = '/admin/';
            }
          },
          {
            icon: '🔄',
            label: '刷新网页',
            action: function () {
              window.location.reload();
            }
          }
        ];

        menuItems.forEach(function (item) {
          if (item.divider) {
            const div = document.createElement('div');
            div.style.cssText = 'height: 1px; background: rgba(255, 255, 255, 0.12); margin: 4px 6px;';
            menuEl.appendChild(div);
            return;
          }

          const row = document.createElement('div');
          row.style.cssText = `
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 7px 12px;
            border-radius: 10px;
            font-size: 12.5px;
            font-weight: 500;
            color: rgba(255, 255, 255, 0.9);
            cursor: pointer;
            transition: all 0.15s ease;
          `;
          row.innerHTML = `<span style="font-size:14px;line-height:1;">${item.icon}</span><span>${item.label}</span>`;
          row.onmouseenter = function () {
            row.style.background = 'rgba(99, 102, 241, 0.65)';
            row.style.color = '#ffffff';
            row.style.transform = 'translateX(2px)';
          };
          row.onmouseleave = function () {
            row.style.background = 'transparent';
            row.style.color = 'rgba(255, 255, 255, 0.9)';
            row.style.transform = 'translateX(0)';
          };
          row.onclick = function (ev) {
            ev.stopPropagation();
            hideMenu();
            item.action();
          };
          menuEl.appendChild(row);
        });

        document.body.appendChild(menuEl);

        const menuWidth = menuEl.offsetWidth || 180;
        const menuHeight = menuEl.offsetHeight || 230;
        let posX = e.clientX;
        let posY = e.clientY;

        if (posX + menuWidth > window.innerWidth - 10) {
          posX = window.innerWidth - menuWidth - 10;
        }
        if (posY + menuHeight > window.innerHeight - 10) {
          posY = window.innerHeight - menuHeight - 10;
        }

        menuEl.style.left = `${Math.max(10, posX)}px`;
        menuEl.style.top = `${Math.max(10, posY)}px`;

        requestAnimationFrame(function () {
          if (menuEl) {
            menuEl.style.opacity = '1';
            menuEl.style.transform = 'scale(1)';
          }
        });
      },
      true
    );
  }

  H.initGeekContextMenu = initGeekContextMenu;
})();
