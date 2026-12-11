    // Default Fallback Navigation Data
    const DEFAULT_DATA = {
      links: [
        { icon: "LaptopCode", name: "网络面板", link: "https://net.52wa.top/" },
        { icon: "Cloud", name: "无名网盘", link: "https://wp.52wa.top/" },
        { icon: "CompactDisc", name: "音乐", link: "https://music.52wa.top/" },
        { icon: "Tv", name: "云朵TV", link: "https://tv.52wa.top/" },
        { icon: "Book", name: "爱云图床", link: "https://tg.52wa.top/" },
        { icon: "Blog", name: "API", link: "https://api.52wa.top/" },
        { icon: "Fire", name: "Komari", link: "https://tz.52wa.top/" },
        { icon: "Vimeo", name: "在线抠图", link: "/koutu.html" },
        { icon: "CreativeCommonsShare", name: "在线笔记", link: "https://zxbj.52wa.top/" },
        { icon: "DAndD", name: "青龙面板", link: "https://jd.52wa.top/" },
        { icon: "Bitcoin", name: "比特币", link: "https://www.52wa.top/" },
        { icon: "Grav", name: "太空主题", link: "https://www.52wa.top/" }
      ],
      socials: [
        { name: "Github", icon: "/images/icon/github.png", tip: "去 Github 看看", url: "https://github.com/" },
        { name: "BiliBili", icon: "/images/icon/bilibili.png", tip: "(゜-゜)つロ 干杯 ~", url: "https://space.bilibili.com/" },
        { name: "QQ", icon: "/images/icon/qq.png", tip: "有什么事吗", url: "https://res.abeim.cn/api/qq/?qq=203535211" },
        { name: "Email", icon: "/images/icon/email.png", tip: "来封 Email ~", url: "mailto:admin@52wa.top" },
        { name: "Twitter", icon: "/images/icon/twitter.png", tip: "你懂的 ~", url: "https://twitter.com/" },
        { name: "Telegram", icon: "/images/icon/telegram.png", tip: "你懂的 ~", url: "https://t.me/" }
      ],
      motto: {
        hello: 'Hello World !',
        text: '一个建立于 21 世纪的小站，存活于互联网的边缘',
        siteTitle: '52wa.top'
      },
      footer: {
        startYear: '2012',
        author: '爱云网络科技',
        url: 'https://beian.miit.gov.cn'
      },
      player: {
        enabled: false,
        dock: true,
        api: 'https://api.injahow.cn/meting/api',
        server: 'netease',
        type: 'playlist',
        id: '7452421335',
        volume: 0.7,
        autoplay: false
      },
      announcement: {
        enabled: true,
        text: '无名小站已支持 Cloudflare KV 边缘实时后台管理与 9 款专属工具服务！',
        link: '/Apple-ID/'
      },
      settings: {
        siteTitle: '无名导航',
        siteSubtitle: '极客效率导航与实用工具集'
      },
      categories: [
        { id: 'wuming', title: '52wa 专属服务', englishTitle: 'Exclusive Services' },
        { id: 'tools', title: '效率实用工具', englishTitle: 'Utility Tools' }
      ],
      sites: [
        { id: 's1', title: 'Apple ID 共享系统', url: '/Apple-ID/', category: 'wuming', description: '美区免费共享苹果账号多源聚合', isPinned: true },
        { id: 's2', title: 'Cloudflare 额度探针', url: '/monitor/', category: 'wuming', description: '多账号 Workers/Pages 配额实时监控', isPinned: true }
      ]
    };

    // XSS 防护工具：凡是来自 KV / 接口 / 环境的数据，拼入 innerHTML 前必须转义
    function escapeHtml(value) {
      return String(value == null ? '' : value).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
    }
    // URL 字段专用：只允许 http/https 与相对路径，javascript:/data: 等危险协议一律替换为 #
    function safeUrl(value) {
      const url = String(value == null ? '' : value).trim();
      if (!url) return '#';
      if (/^https?:\/\//i.test(url)) return escapeHtml(url);
      if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return '#';
      if (url.startsWith('//')) return '#';
      return escapeHtml(url);
    }

    // State Store
    let currentData = JSON.parse(JSON.stringify(DEFAULT_DATA));
    let authToken = localStorage.getItem('wuming_admin_token') || sessionStorage.getItem('wuming_admin_token') || '';
    let kvBound = false;

    // Toast Alert Function (Adaptive Dual Theme & Glassmorphism)
    function showToast(msg, type = 'info') {
      const container = document.getElementById('toast-container');
      const toast = document.createElement('div');
      
      // 智能净化：自动过滤消息开头的 ✅/✔/☑️ 等 Emoji，防止与左侧内置状态图标重复产生双对勾
      const cleanMsg = typeof msg === 'string' ? msg.replace(/^[✅✔☑️\s]+/, '') : msg;

      const config = {
        success: {
          icon: '<i class="fa-solid fa-circle-check text-emerald-500 text-sm"></i>',
          border: 'border-emerald-200 dark:border-emerald-500/40',
          badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
        },
        error: {
          icon: '<i class="fa-solid fa-circle-xmark text-rose-500 text-sm"></i>',
          border: 'border-rose-200 dark:border-rose-500/40',
          badge: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
        },
        warning: {
          icon: '<i class="fa-solid fa-triangle-exclamation text-amber-500 text-sm"></i>',
          border: 'border-amber-200 dark:border-amber-500/40',
          badge: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
        },
        info: {
          icon: '<i class="fa-solid fa-circle-info text-indigo-500 text-sm"></i>',
          border: 'border-slate-200 dark:border-slate-700',
          badge: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
        }
      };

      const c = config[type] || config.info;

      toast.className = `px-4 py-2.5 rounded-2xl shadow-xl shadow-slate-900/10 dark:shadow-black/50 text-xs font-medium border ${c.border} bg-white/95 dark:bg-slate-900/95 backdrop-blur-md text-slate-800 dark:text-white flex items-center gap-2.5 pointer-events-auto transition-all transform duration-300 opacity-0 translate-y-3`;
      toast.innerHTML = `
        <span class="shrink-0 flex items-center">${c.icon}</span>
        <span class="leading-snug">${escapeHtml(cleanMsg)}</span>
      `;
      container.appendChild(toast);

      requestAnimationFrame(() => {
        toast.classList.remove('opacity-0', 'translate-y-3');
      });

      setTimeout(() => {
        toast.classList.add('opacity-0', '-translate-y-2');
        setTimeout(() => toast.remove(), 320);
      }, 2800);
    }

    // Theme Management (Light / Dark - Dual Sync with api-tv2 style)
    function applyTheme(theme, notify = false) {
      const root = document.documentElement;
      root.setAttribute('data-theme', theme);
      if (theme === 'light') {
        root.classList.remove('dark');
      } else {
        root.classList.add('dark');
      }
      localStorage.setItem('admin_theme', theme);
      localStorage.setItem('wuming_admin_theme', theme);
      updateThemeToggleUI(theme);
      if (notify) {
        showToast(theme === 'light' ? '已切换至极简浅白主题' : '已切换至暗夜流光主题', 'success', 1500);
      }
    }

    let _themeToggleLock = false;
    function toggleTheme(e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      if (_themeToggleLock) return;
      _themeToggleLock = true;
      setTimeout(() => { _themeToggleLock = false; }, 80);
      const current = document.documentElement.classList.contains('dark') ? 'dark' : (localStorage.getItem('admin_theme') || 'light');
      const next = current === 'light' ? 'dark' : 'light';
      applyTheme(next, true);
    }
    window.toggleTheme = toggleTheme;

    function updateThemeToggleUI(theme) {
      const isLight = theme === 'light';
      const btn = document.getElementById('adminThemeToggleBtn');
      if (btn) {
        btn.setAttribute('title', isLight ? '切换为暗夜模式' : '切换为浅白模式');
        btn.innerHTML = isLight
          ? `<i class="fa-solid fa-moon text-xs text-indigo-400"></i><span class="hide-on-mobile">暗色</span>`
          : `<i class="fa-solid fa-sun text-xs text-amber-400"></i><span class="hide-on-mobile">浅色</span>`;
      }
      const oldBtn = document.getElementById('theme-toggle-btn');
      if (oldBtn) {
        const label = document.getElementById('theme-label');
        if (label) label.textContent = isLight ? '日间模式' : '夜间模式';
      }

      // 同步登录工作台的主题切换按钮
      const loginIcon = document.querySelector('.login-theme-icon');
      const loginText = document.querySelector('.login-theme-text');
      if (loginIcon && loginText) {
        if (isLight) {
          loginIcon.className = 'fa-solid fa-moon text-indigo-400 text-xs login-theme-icon';
          loginText.textContent = '暗色';
        } else {
          loginIcon.className = 'fa-solid fa-sun text-amber-400 text-xs login-theme-icon';
          loginText.textContent = '浅色';
        }
      }
    }

    function initTheme() {
      const savedTheme = localStorage.getItem('admin_theme') || localStorage.getItem('wuming_admin_theme') || 'dark';
      applyTheme(savedTheme, false);
    }

    document.querySelectorAll('.theme-toggle-btn, #theme-toggle-btn, #loginThemeToggleBtn').forEach(btn => {
      btn.addEventListener('click', toggleTheme);
    });

    initTheme();

    // 快捷填充开发默认密码
    window.fillDefaultPassword = function() {
      const input = document.getElementById('admin-password-input');
      if (input) {
        input.value = '';
        input.focus();
        showToast('没有默认密码，请输入你在环境变量 ADMIN_PASSWORD 中配置的密码', 'info');
      }
    };

    // Toggle Password Visibility (Eye Icon)
    const togglePwdBtn = document.getElementById('toggle-pwd-btn');
    if (togglePwdBtn) {
      togglePwdBtn.addEventListener('click', function() {
        const input = document.getElementById('admin-password-input');
        const icon = document.getElementById('toggle-pwd-icon');
        if (!input) return;
        if (input.type === 'password') {
          input.type = 'text';
          if (icon) icon.className = 'fa-regular fa-eye-slash text-emerald-500';
          this.setAttribute('title', '隐藏密码');
        } else {
          input.type = 'password';
          if (icon) icon.className = 'fa-regular fa-eye text-slate-400';
          this.setAttribute('title', '显示密码');
        }
      });
    }

    // Initialize saved username into login input & sidebar footer
    const savedAdminUsername = localStorage.getItem('wuming_admin_username') || 'admin';
    const userInputEl = document.getElementById('admin-username-input');
    if (userInputEl) userInputEl.value = savedAdminUsername;
    const footerNameEl = document.getElementById('adminFooterName');
    if (footerNameEl && savedAdminUsername) {
      footerNameEl.textContent = savedAdminUsername;
    }

    // Login Form Submission
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        const userInput = document.getElementById('admin-username-input');
        const username = (userInput ? userInput.value.trim() : '') || 'admin';
        const pwdInput = document.getElementById('admin-password-input');
        const pwd = pwdInput ? pwdInput.value.trim() : '';
        const remember = document.getElementById('remember-me')?.checked ?? false;
        const btn = document.getElementById('login-btn');

        if (!username) {
          showToast('请输入管理员账号', 'warning');
          if (userInput) userInput.focus();
          return;
        }

        if (!pwd) {
          showToast('请输入管理员密码', 'warning');
          if (pwdInput) pwdInput.focus();
          return;
        }

        if (btn) {
          btn.disabled = true;
          btn.innerHTML = `<svg class="w-4 h-4 animate-spin inline-block mr-1.5" viewBox="0 0 24 24" fill="none"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg><span>正在安全验证...</span>`;
        }

        try {
          const res = await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password: pwd })
          });
          const data = await res.json();

          if (data.success && data.token) {
            authToken = data.token;
            localStorage.setItem('wuming_admin_username', username);
            const fName = document.getElementById('adminFooterName');
            if (fName) fName.textContent = username;
            if (remember) {
              localStorage.setItem('wuming_admin_token', authToken);
              sessionStorage.removeItem('wuming_admin_token');
            } else {
              // 默认只存会话级 storage，浏览器关闭即失效，降低 token 被窃风险
              sessionStorage.setItem('wuming_admin_token', authToken);
              localStorage.removeItem('wuming_admin_token');
            }
            document.documentElement.classList.add('has-auth-token');
            showToast('验证通过！欢迎进入站长控制台', 'success');
            initAdminApp();
            if (typeof data.kvBound !== 'undefined' && typeof updateKvBadge === 'function') {
              updateKvBadge(data.kvBound, 'cloudflare_kv', data);
            }
          } else {
            showToast(data.message || '管理密码不正确，请重新输入', 'error');
            if (pwdInput) pwdInput.select();
          }
        } catch (err) {
          showToast('网络验证异常: ' + err.message, 'error');
        } finally {
          if (btn) {
            btn.disabled = false;
            btn.innerHTML = `<span>进入管理控制台</span><i class="fa-solid fa-arrow-right-to-bracket text-xs"></i>`;
          }
        }
      });
    }

    // Logout
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('wuming_admin_token');
        sessionStorage.removeItem('wuming_admin_token');
        document.documentElement.classList.remove('has-auth-token');
        authToken = '';
        location.reload();
      });
    }

    // Tab Navigation & Mobile Drawer Switcher
    const TAB_TITLES = {
      overview: '控制中心概览',
      links: '网站列表管理',
      socials: '标语社交图标',
      motto: '时钟个性寄语',
      player: '背景音乐播放',
      wallpaper: '全站壁纸外观',
      announcement: '顶部动态广播',
      settings: '全站基础设置',
      inject: '全局代码注入',
      backup: '数据备份迁移'
    };

    const sidebar = document.getElementById('adminSidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    const mobileBtn = document.getElementById('mobileMenuToggle');

    function openMobileSidebar() {
      if (sidebar) sidebar.classList.add('mobile-open');
      if (backdrop) backdrop.classList.add('show');
      document.body.style.overflow = 'hidden';
    }

    function closeMobileSidebar() {
      if (sidebar) sidebar.classList.remove('mobile-open');
      if (backdrop) backdrop.classList.remove('show');
      document.body.style.overflow = '';
    }

    if (mobileBtn) {
      mobileBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (sidebar && sidebar.classList.contains('mobile-open')) {
          closeMobileSidebar();
        } else {
          openMobileSidebar();
        }
      });
    }

    if (backdrop) {
      backdrop.addEventListener('click', closeMobileSidebar);
    }

    document.addEventListener('click', (e) => {
      if (sidebar && sidebar.classList.contains('mobile-open') && !sidebar.contains(e.target) && e.target !== mobileBtn) {
        closeMobileSidebar();
      }
    });

    function switchTab(target, updateHash = true) {
      if (!target) target = 'overview';
      // 1. Update active state in sidebar nav & tabs
      document.querySelectorAll('.sidebar-nav .nav-link, .tab-btn').forEach(b => {
        const tab = b.dataset.tab || b.getAttribute('data-tab');
        if (tab === target) {
          b.classList.add('active');
        } else {
          b.classList.remove('active');
        }
      });

      // 2. Switch tab panes
      document.querySelectorAll('.tab-pane').forEach(pane => {
        if (pane.id === `tab-${target}`) {
          pane.classList.remove('hidden');
        } else {
          pane.classList.add('hidden');
        }
      });

      // Remove head pre-lock style once DOM classes are synced
      const prelockStyle = document.getElementById('init-tab-prelock');
      if (prelockStyle) prelockStyle.remove();

      // 3. Update topbar title
      const titleEl = document.getElementById('pageTitleText');
      if (titleEl) {
        titleEl.textContent = TAB_TITLES[target] || '控制中心概览';
      }

      // 4. Persist active tab & update address bar hash without page reload
      try {
        sessionStorage.setItem('wuming_admin_active_tab', target);
      } catch (_) {}
      if (updateHash) {
        try {
          if (history.replaceState) {
            history.replaceState(null, '', `#${target}`);
          } else {
            window.location.hash = target;
          }
        } catch (_) {}
      }

      // 5. Special hook: If entering backup tab, auto render snapshots
      if (target === 'backup' && typeof renderSnapshotsInBackupTab === 'function') {
        renderSnapshotsInBackupTab();
      }

      // 6. Close mobile drawer on item selection
      closeMobileSidebar();
    }
    window.switchTab = switchTab;

    // Listen to hashchange for direct URL navigation / browser forward & back
    window.addEventListener('hashchange', function() {
      const h = (window.location.hash || '').replace('#', '').trim();
      if (h && TAB_TITLES[h]) {
        switchTab(h, false);
      }
    });

    // Check initial hash / pre-locked tab on admin startup
    function checkInitialHashTab() {
      const h = (window.location.hash || '').replace('#', '').trim();
      const target = (h && TAB_TITLES[h]) ? h : (window.__INIT_ACTIVE_TAB__ || 'overview');
      if (target && TAB_TITLES[target]) {
        switchTab(target, true);
      }
    }

    // Attach click events to sidebar links
    document.querySelectorAll('.sidebar-nav .nav-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const tab = link.getAttribute('data-tab');
        if (tab) switchTab(tab);
      });
    });

    // Mount Network Ping Slots
    function mountPingSlots() {
      if (!window.NetworkPing) return;
      const sidebarSlot = document.getElementById('sidebarEdgePingSlot');
      if (sidebarSlot && !sidebarSlot.hasChildNodes()) {
        window.NetworkPing.mount({
          target: sidebarSlot,
          align: 'left',
          placement: 'top',
          compact: true
        });
      }
      const mainSlot = document.getElementById('adminMainEdgePingSlot');
      if (mainSlot && !mainSlot.hasChildNodes()) {
        window.NetworkPing.mount({
          target: mainSlot,
          align: 'right',
          placement: 'top'
        });
      }
    }

    // Refresh button
    const refreshBtn = document.getElementById('actionRefreshPage');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        showToast('正在重新加载最新数据...', 'info', 1000);
        loadNavData();
      });
    }

    // Bind all logout actions
    document.querySelectorAll('.action-logout').forEach(btn => {
      btn.addEventListener('click', () => {
        localStorage.removeItem('wuming_admin_token');
        sessionStorage.removeItem('wuming_admin_token');
        authToken = '';
        location.reload();
      });
    });

    // Global Nav Diagnostics State
    let latestNavDiagnostic = null;

    // Load Data from /api/nav
    async function loadNavData() {
      try {
        const res = await fetch('/api/nav');
        const json = await res.json();
        kvBound = Boolean(json.kvBound);
        updateKvBadge(kvBound, json.source, json);

        if (json.data && json.data.categories && json.data.sites) {
          currentData = json.data;
          if (!currentData.motto) {
            currentData.motto = JSON.parse(JSON.stringify(DEFAULT_DATA.motto));
          }
          if (!currentData.player) {
            currentData.player = JSON.parse(JSON.stringify(DEFAULT_DATA.player));
          }
          renderAll();
        }
      } catch (err) {
        showToast('读取边缘数据失败，已使用本地默认数据: ' + err.message, 'warning');
      }
    }

    function updateKvBadge(isBound, source, rawData = {}) {
      latestNavDiagnostic = rawData;
      const badge = document.getElementById('stat-kv-badge');
      const statusText = document.getElementById('stat-kv-status');
      const desc = document.getElementById('stat-kv-desc');
      const helpLink = document.getElementById('kv-help-link');
      const topbarStatus = document.getElementById('topbarKvStatusText');

      const isDev = source === 'local_dev' || source === 'local_dev_saved' || rawData.isDevServer;
      const bindingName = rawData.bindingName || 'NAV_DATA';

      if (isBound) {
        if (badge) {
          badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800/50';
          badge.textContent = '已连接';
        }
        if (statusText) statusText.textContent = 'Cloudflare KV';
        if (desc) desc.textContent = '全球边缘节点实时同步';
        if (helpLink) helpLink.classList.add('hidden');
        if (topbarStatus) topbarStatus.textContent = `Cloudflare KV 已连接 (${bindingName})`;
      } else if (isDev) {
        if (badge) {
          badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400 border border-blue-300 dark:border-blue-800/50';
          badge.textContent = '本地模式';
        }
        if (statusText) statusText.textContent = '本地开发存储';
        if (desc) desc.textContent = '本地修改即刻实时生效';
        if (helpLink) helpLink.classList.remove('hidden');
        if (topbarStatus) topbarStatus.textContent = '本地开发环境就绪';
      } else {
        if (badge) {
          badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400 border border-amber-300 dark:border-amber-800/50 animate-pulse';
          badge.textContent = '未绑定';
        }
        if (statusText) statusText.textContent = '未绑定命名空间';
        if (desc) desc.textContent = '需在 Pages 绑定并重部署';
        if (helpLink) helpLink.classList.remove('hidden');
        if (topbarStatus) topbarStatus.textContent = '待绑定 Cloudflare KV';
      }

      // 同步刷新模态弹窗中的数据展示
      renderKvDiagInfo();
    }

    // KV 诊断与排查指南模态弹窗
    function openKvDiagModal() {
      const modal = document.getElementById('kv-diag-modal');
      if (modal) {
        renderKvDiagInfo();
        modal.classList.remove('hidden');
      }
    }

    function closeKvDiagModal() {
      const modal = document.getElementById('kv-diag-modal');
      if (modal) modal.classList.add('hidden');
    }

    async function refreshKvDiag() {
      showToast('正在重新探测 Cloudflare 边缘环境...', 'info');
      await loadNavData();
      renderKvDiagInfo();
      showToast('边缘环境探测已更新', 'success');
    }

    function renderKvDiagInfo() {
      const diagBadge = document.getElementById('diag-status-badge');
      const diagBinding = document.getElementById('diag-binding-name');
      const diagEnvKeys = document.getElementById('diag-env-keys');
      const diagHint = document.getElementById('diag-hint-card');

      if (!latestNavDiagnostic) {
        if (diagBadge) diagBadge.textContent = '检测中...';
        return;
      }

      const isBound = Boolean(latestNavDiagnostic.kvBound);
      const bindingName = latestNavDiagnostic.bindingName || '无';
      const envKeys = latestNavDiagnostic.envKeys || [];

      if (diagBadge) {
        if (isBound) {
          diagBadge.className = 'font-bold px-2 py-0.5 rounded-full text-[10px] bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800';
          diagBadge.textContent = '🟢 已成功连接 KV';
        } else {
          diagBadge.className = 'font-bold px-2 py-0.5 rounded-full text-[10px] bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400 border border-amber-300 dark:border-amber-800';
          diagBadge.textContent = '⚠️ 未检测到有效 KV 实例';
        }
      }

      if (diagBinding) {
        diagBinding.textContent = bindingName;
        diagBinding.className = isBound ? 'font-mono font-bold text-emerald-500' : 'font-mono font-bold text-slate-400';
      }

      if (diagEnvKeys) {
        if (envKeys.length > 0) {
          diagEnvKeys.innerHTML = envKeys.map(k => `<span class="inline-block px-1.5 py-0.5 m-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[10px] text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700">${escapeHtml(k)}</span>`).join('');
        } else {
          diagEnvKeys.innerHTML = '<span class="text-rose-500 font-medium">当前 Pages 函数环境中未检测到任何绑定的环境变量或 KV 实例！<br>说明您在添加绑定后，尚未在 Pages「部署」页面点击「重新部署 (Redeploy)」。</span>';
        }
      }

      if (diagHint) {
        if (isBound) {
          diagHint.className = 'p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs';
          diagHint.innerHTML = `<strong>太棒了！</strong> 边缘函数已成功识别到 KV 实例 <code>${escapeHtml(bindingName)}</code>，所有增删改查操作都会直接持久化到 Cloudflare 全球网络。`;
        } else {
          diagHint.className = 'p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs';
          diagHint.innerHTML = `<strong>诊断建议：</strong> 如果您已经在 Cloudflare 控制台添加了 KV 绑定，请务必前往 <strong>Pages -> 部署 (Deployments)</strong>，找到最新一次部署点击 <strong>重新部署 (Redeploy)</strong>，否则新配置不会加载！`;
        }
      }
    }

    // MOTTO & HOME CARD MANAGEMENT
    const MOTTO_QUOTES_POOL = [
      { hello: "Hello World !", text: "一个建立于 21 世纪的小站，存活于互联网的边缘" },
      { hello: "Stay Hungry, Stay Foolish.", text: "代码即艺术，在数字旷野中寻找属于自己的秩序与自由。" },
      { hello: "你好，陌生旅人", text: "生活明朗，万物可爱。愿你历经千帆，归来仍是少年。" },
      { hello: "To The Stars !", text: "山高路远，看世界，也找自己。存活于互联网的浪漫边缘。" },
      { hello: "心之所向，素履以往", text: "生如逆旅，一苇以航。即使单枪匹马，也能勇敢向前。" },
      { hello: "热爱漫无边际", text: "在喧嚣与浮躁的时代里，葆有一颗纯粹且专注的心。" },
      { hello: "风物长宜放眼量", text: "不驰于空想，不骛于虚声，一步一个脚印踏向远方。" },
      { hello: "晨曦破晓，追光而遇", text: "每一个不曾起舞的日子，都是对生命的辜负。" },
      { hello: "数字游民，云端漫步", text: "屏幕连接世界，灵感跨越山海，用技术雕刻时光。" },
      { hello: "满地都是六便士", text: "他却抬头看见了月亮。愿你在现实的土壤里开出理想的花。" },
      { hello: "行你所行，爱你所爱", text: "听从你心，无问西东。愿你历经人间冷暖，依然心向光明。" },
      { hello: "Stay Curious, Keep Hacking", text: "世界很大，未知很奇妙，保持探索是极客永远的特权。" },
      { hello: "落霞与孤鹜齐飞", text: "秋水共长天一色。在浩瀚网海中，为您留下一片静谧港湾。" },
      { hello: "凡是过往，皆为序章", text: "愿你所有的努力都不被辜负，所有的坚持都有回响。" },
      { hello: "山海自有归期", text: "风雨自有相逢，意难平终将和解，万事尽可期待。" },
      { hello: "静水流深，沧笙踏歌", text: "如微风拂过山岗，如月光洒向深谷，恬淡安宁。" },
      { hello: "自由与浪漫永不落幕", text: "做自己生活的主角，不被定义，勇敢奔赴热爱。" },
      { hello: "万物皆有裂痕", text: "那是光照进来的地方。拥抱不完美，方得大从容。" },
      { hello: "Keep Calm and Carry On", text: "沉淀浮躁，专注当下，所有的美好都会如期而至。" },
      { hello: "星河璀璨，步履不停", text: "跨越比特与字节的银河，为你点亮一盏温暖的夜灯。" }
    ];

    // GLOBAL SETTINGS MANAGEMENT (全站基础设置 - 数据与运维)
    function updateFaviconPreview(val) {
      const img = document.getElementById('favicon-preview-img');
      if (img) {
        const clean = (val || '').trim();
        img.src = clean || '/images/icon/favicon.ico';
      }
    }

    function resetFaviconToDefault() {
      const input = document.getElementById('global-site-favicon');
      if (input) {
        input.value = '';
        updateFaviconPreview('/images/icon/favicon.ico');
        toast('已恢复为默认站标 /images/icon/favicon.ico', 'info');
      }
    }

    function updateLoadingSwitchBadge(checked) {
      const badge = document.getElementById('loading-switch-badge');
      if (badge) {
        if (checked) {
          badge.textContent = '已开启';
          badge.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50';
        } else {
          badge.textContent = '已禁用 (秒开展台)';
          badge.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50';
        }
      }
    }

    function updateFooterPreview() {
      const y = (document.getElementById('global-footer-year')?.value || '').trim() || '2012';
      const a = (document.getElementById('global-footer-author')?.value || '').trim() || '爱云网络科技';
      const currYear = new Date().getFullYear();
      const yearPart = (String(y) !== String(currYear)) ? `${y} - ${currYear}` : `${currYear}`;
      const text = `© ${yearPart} Powered by ${a}`;
      const el = document.getElementById('preview-footer-display');
      if (el) el.textContent = text;
      const loginFooterEl = document.getElementById('login-footer-copyright');
      if (loginFooterEl) loginFooterEl.textContent = text;
    }

    function renderSettings() {
      const webTitle = currentData.webTitle || (currentData.settings && currentData.settings.siteTitle) || '无名の导航站-新一代的安全导航';
      const subtitle = (currentData.settings && currentData.settings.siteSubtitle) || '现代极客极简网址门户，基于 Cloudflare 边缘计算全球加速';
      const favicon = currentData.favicon || (currentData.settings && currentData.settings.favicon) || '/images/icon/favicon.ico';
      const enableLoading = (currentData.enableLoadingScreen !== undefined) 
        ? currentData.enableLoadingScreen 
        : (currentData.settings && currentData.settings.enableLoadingScreen !== undefined) 
          ? currentData.settings.enableLoadingScreen 
          : true;
      const footer = currentData.footer || (currentData.settings && currentData.settings.footer) || DEFAULT_DATA.footer;
      
      const titleInput = document.getElementById('global-web-title');
      const subInput = document.getElementById('global-site-subtitle');
      const favInput = document.getElementById('global-site-favicon');
      const loadSwitch = document.getElementById('global-loading-switch');
      const footerYearInput = document.getElementById('global-footer-year');
      const footerAuthorInput = document.getElementById('global-footer-author');
      const footerUrlInput = document.getElementById('global-footer-url');

      if (titleInput) titleInput.value = webTitle;
      if (subInput) subInput.value = subtitle;
      if (favInput) favInput.value = (favicon === '/images/icon/favicon.ico' ? '' : favicon);
      updateFaviconPreview(favicon);

      if (loadSwitch) {
        loadSwitch.checked = Boolean(enableLoading);
        updateLoadingSwitchBadge(loadSwitch.checked);
      }

      if (footerYearInput) footerYearInput.value = (footer && footer.startYear) || '2012';
      if (footerAuthorInput) footerAuthorInput.value = (footer && footer.author !== undefined) ? footer.author : '爱云网络科技';
      if (footerUrlInput) footerUrlInput.value = (footer && footer.url !== undefined) ? footer.url : 'https://beian.miit.gov.cn';
      updateFooterPreview();
    }

    document.getElementById('global-settings-form').addEventListener('submit', async function(e) {
      e.preventDefault();
      const webTitleVal = (document.getElementById('global-web-title')?.value || '').trim() || '无名の导航站-新一代的安全导航';
      const subtitleVal = (document.getElementById('global-site-subtitle')?.value || '').trim();
      const faviconVal = (document.getElementById('global-site-favicon')?.value || '').trim() || '/images/icon/favicon.ico';
      const enableLoadingVal = Boolean(document.getElementById('global-loading-switch')?.checked);
      const footerYearVal = (document.getElementById('global-footer-year')?.value || '').trim() || '2012';
      const footerAuthorVal = (document.getElementById('global-footer-author')?.value || '').trim() || '爱云网络科技';
      const footerUrlVal = (document.getElementById('global-footer-url')?.value || '').trim() || 'https://beian.miit.gov.cn';

      const footerObj = {
        startYear: footerYearVal,
        author: footerAuthorVal,
        url: footerUrlVal
      };

      currentData.webTitle = webTitleVal;
      currentData.favicon = faviconVal;
      currentData.enableLoadingScreen = enableLoadingVal;
      currentData.footer = footerObj;

      currentData.settings = currentData.settings || {};
      currentData.settings.siteTitle = webTitleVal;
      currentData.settings.siteSubtitle = subtitleVal;
      currentData.settings.favicon = faviconVal;
      currentData.settings.enableLoadingScreen = enableLoadingVal;
      currentData.settings.footer = footerObj;

      renderSettings();
      await saveAllToKv('保存成功');
    });

    function renderMotto() {
      const m = currentData.motto || DEFAULT_DATA.motto;

      document.getElementById('motto-site-title').value = m.siteTitle || '52wa.top';
      document.getElementById('motto-hello').value = m.hello || 'Hello World !';
      document.getElementById('motto-text').value = m.text || '一个建立于 21 世纪的小站，存活于互联网的边缘';

      // Update Quick Status in Overview
      document.getElementById('stat-motto-title').textContent = m.hello || 'Hello World !';
      document.getElementById('stat-motto-desc').textContent = m.text || '一个建立于 21 世纪的小站...';

      updateMottoPreview();
    }

    function updateMottoPreview() {
      const siteTitle = document.getElementById('motto-site-title').value.trim() || '52wa.top';
      const hello = document.getElementById('motto-hello').value.trim() || 'Hello World !';
      const text = document.getElementById('motto-text').value.trim() || '一个建立于 21 世纪的小站，存活于互联网的边缘';

      const parts = siteTitle.replace(/^(https?:\/\/)/, '').split('.');
      document.getElementById('preview-motto-site-main').textContent = parts[0] || siteTitle;
      document.getElementById('preview-motto-site-sub').textContent = parts.length > 1 ? '.' + parts.slice(1).join('.') : '';

      document.getElementById('preview-motto-hello').textContent = hello;
      document.getElementById('preview-motto-text').textContent = text;
    }

    function updateLiveClock() {
      const el = document.getElementById('preview-live-clock');
      if (el) {
        const d = new Date();
        el.textContent = d.toLocaleTimeString('zh-CN', { hour12: false });
      }
    }
    updateLiveClock();
    setInterval(updateLiveClock, 1000);

    ['motto-site-title', 'motto-hello', 'motto-text'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', updateMottoPreview);
    });

    // 随机寄语：严格保留当前填写的站点域名（不修改域名），仅随机更换主标题与寄语正文
    window.randomMottoQuote = function() {
      const currentHello = (document.getElementById('motto-hello').value || '').trim();
      const filtered = MOTTO_QUOTES_POOL.filter(q => q.hello !== currentHello);
      const chosen = filtered[Math.floor(Math.random() * filtered.length)] || MOTTO_QUOTES_POOL[0];

      // 绝不修改 motto-site-title（保留用户已有域名）
      document.getElementById('motto-hello').value = chosen.hello;
      document.getElementById('motto-text').value = chosen.text;
      updateMottoPreview();
      showToast('已随机生成精选寄语（已保留您的域名）', 'info');
    };

    // 模板预设：载入模板专属完整配置（不需要保留域名）
    window.applyMottoPreset = function(preset) {
      const presets = {
        default: {
          siteTitle: '52wa.top',
          hello: 'Hello World !',
          text: '一个建立于 21 世纪的小站，存活于互联网的边缘'
        },
        geek: {
          siteTitle: 'geek.dev',
          hello: 'Stay Hungry, Stay Foolish.',
          text: '代码即艺术，在数字旷野中寻找属于自己的秩序与自由。'
        },
        warm: {
          siteTitle: '52wa.top',
          hello: '你好，陌生旅人',
          text: '生活明朗，万物可爱。愿你历经千帆，归来仍是少年。'
        },
        future: {
          siteTitle: 'star.top',
          hello: 'To The Stars !',
          text: '山高路远，看世界，也找自己。存活于互联网的浪漫边缘。'
        }
      };

      const sel = presets[preset] || presets.default;
      // 模板直接载入专属预设域名
      document.getElementById('motto-site-title').value = sel.siteTitle;
      document.getElementById('motto-hello').value = sel.hello;
      document.getElementById('motto-text').value = sel.text;
      updateMottoPreview();
      showToast('已载入寄语模板配置', 'info');
    };

    document.getElementById('motto-form').addEventListener('submit', async function(e) {
      e.preventDefault();
      currentData.motto = {
        siteTitle: document.getElementById('motto-site-title').value.trim() || '52wa.top',
        hello: document.getElementById('motto-hello').value.trim() || 'Hello World !',
        text: document.getElementById('motto-text').value.trim() || '一个建立于 21 世纪的小站，存活于互联网的边缘'
      };

      renderMotto();
      await saveAllToKv('保存成功');
    });

    // MUSIC PLAYER CONFIGURATION
    function renderPlayer() {
      const p = currentData.player || DEFAULT_DATA.player;
      document.getElementById('player-enabled').checked = Boolean(p.enabled);
      const dockEl = document.getElementById('player-dock');
      if (dockEl) dockEl.checked = p.dock !== false;
      document.getElementById('player-api').value = p.api || 'https://api.injahow.cn/meting/api';
      document.getElementById('player-server').value = p.server || 'netease';
      document.getElementById('player-type').value = p.type || 'playlist';
      document.getElementById('player-id').value = p.id || '7452421335';
      const vol = Math.round((p.volume !== undefined ? p.volume : 0.7) * 100);
      document.getElementById('player-volume').value = vol;
      document.getElementById('player-volume-label').textContent = vol + '%';
      document.getElementById('player-autoplay').checked = Boolean(p.autoplay);

      // Update Overview card
      const serverNames = {
        netease: '网易云音乐',
        tencent: 'QQ 音乐',
        kugou: '酷狗音乐',
        kuwo: '酷我音乐',
        baidu: '百度音乐'
      };
      const typeNames = {
        playlist: '歌单',
        song: '单曲',
        album: '专辑',
        artist: '歌手'
      };

      const statBadge = document.getElementById('stat-player-badge');
      if (statBadge) {
        if (p.enabled !== false) {
          statBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800/50';
          statBadge.textContent = '已开启';
        } else {
          statBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-400 border border-slate-300 dark:border-slate-700';
          statBadge.textContent = '已停用';
        }
      }
      const statTitle = document.getElementById('stat-player-title');
      if (statTitle) {
        statTitle.textContent = (serverNames[p.server] || p.server) + ' · ' + (typeNames[p.type] || p.type);
      }
      const statDesc = document.getElementById('stat-player-desc');
      if (statDesc) {
        statDesc.textContent = 'ID: ' + (p.id || '未设置');
      }
    }

    document.getElementById('player-volume').addEventListener('input', function() {
      document.getElementById('player-volume-label').textContent = this.value + '%';
    });

    window.setPlayerApiPreset = function(apiUrl) {
      document.getElementById('player-api').value = apiUrl;
      showToast('已载入接口地址：' + apiUrl, 'info');
    };

    window.applySongPreset = function(preset) {
      const presets = {
        piano: { server: 'netease', type: 'playlist', id: '7452421335', name: '经典治愈钢琴' },
        pop: { server: 'netease', type: 'playlist', id: '3778678', name: '华语经典流行' },
        focus: { server: 'netease', type: 'playlist', id: '2829883282', name: '极客专注白噪音' },
        acg: { server: 'netease', type: 'playlist', id: '19723756', name: 'ACG 动漫二次元精选' }
      };
      const p = presets[preset];
      if (!p) return;
      document.getElementById('player-server').value = p.server;
      document.getElementById('player-type').value = p.type;
      document.getElementById('player-id').value = p.id;
      showToast('已载入【' + p.name + '】歌单配置，可点击“测试连通性与预览”', 'info');
    };

    window.testPlayerApi = async function() {
      const api = document.getElementById('player-api').value.trim() || 'https://api.injahow.cn/meting/api';
      const server = document.getElementById('player-server').value;
      const type = document.getElementById('player-type').value;
      const id = document.getElementById('player-id').value.trim();

      if (!id) {
        showToast('请先输入歌单或歌曲 ID', 'error');
        return;
      }

      const btn = document.getElementById('btn-test-player');
      const box = document.getElementById('player-test-container');
      const statusText = document.getElementById('player-test-status-text');
      const statusDot = document.getElementById('player-test-status-dot');
      const countEl = document.getElementById('player-test-count');
      const listEl = document.getElementById('player-test-list');

      btn.disabled = true;
      btn.innerHTML = `<svg class="w-4 h-4 animate-spin text-amber-500" viewBox="0 0 24 24" fill="none"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg><span>正在解析...</span>`;
      box.classList.remove('hidden');
      statusDot.className = 'w-2 h-2 rounded-full bg-amber-500 animate-ping';
      statusText.textContent = '正在请求解析音乐数据...';
      countEl.textContent = '请稍候...';
      listEl.innerHTML = '';

      try {
        const queryUrl = `/api/music?server=${encodeURIComponent(server)}&type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}&api=${encodeURIComponent(api)}`;
        const res = await fetch(queryUrl);
        const songs = await res.json();

        if (Array.isArray(songs) && songs.length > 0) {
          statusDot.className = 'w-2 h-2 rounded-full bg-emerald-500';
          statusText.textContent = '解析成功！接口连通正常';
          countEl.textContent = `共返回 ${songs.length} 首歌曲`;

          const previewList = songs.slice(0, 6);
          listEl.innerHTML = previewList.map((s, idx) => `
            <div class="flex items-center gap-2.5 p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <img src="${safeUrl(s.cover || '/images/icon/logo.png')}" alt="cover" class="w-9 h-9 rounded object-cover shrink-0 bg-slate-200 dark:bg-slate-800" onerror="this.src='/images/icon/logo.png'">
              <div class="overflow-hidden min-w-0 flex-1">
                <div class="font-medium text-slate-900 dark:text-white truncate">${idx + 1}. ${escapeHtml(s.name || '未知歌名')}</div>
                <div class="text-[11px] text-slate-500 dark:text-slate-400 truncate">${escapeHtml(s.artist || '未知艺术家')}</div>
              </div>
            </div>
          `).join('');

          showToast(`🎉 成功解析出 ${songs.length} 首曲目！连通性正常`, 'success');
        } else {
          throw new Error('未获取到有效歌曲数据');
        }
      } catch (err) {
        statusDot.className = 'w-2 h-2 rounded-full bg-rose-500';
        statusText.textContent = '外部解析异常: ' + err.message;
        countEl.textContent = '已触发内置轻音乐容灾';
        listEl.innerHTML = `
          <div class="col-span-full p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-lg text-xs text-rose-700 dark:text-rose-300">
            <strong>容灾提示：</strong> 目标外部源暂未响应。本站已配置服务端与全局容灾代理，前台播放器将无缝降级播放精选轻音乐，绝不出现 Failed to fetch 报错。建议检查 ID 或更换备用解析源重试。
          </div>
        `;
        showToast('⚠️ 解析返回异常，请核对 ID 或更换解析源', 'warning');
      } finally {
        btn.disabled = false;
        btn.innerHTML = `<svg class="w-4 h-4 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg><span>⚡ 测试连通性与预览</span>`;
      }
    };

    // Player Form Submit -> Instant Save to KV
    document.getElementById('player-form').addEventListener('submit', async function(e) {
      e.preventDefault();
      currentData.player = {
        enabled: document.getElementById('player-enabled').checked,
        dock: document.getElementById('player-dock') ? document.getElementById('player-dock').checked : true,
        api: document.getElementById('player-api').value.trim() || 'https://api.injahow.cn/meting/api',
        server: document.getElementById('player-server').value,
        type: document.getElementById('player-type').value,
        id: document.getElementById('player-id').value.trim() || '7452421335',
        volume: Number(document.getElementById('player-volume').value) / 100,
        autoplay: document.getElementById('player-autoplay').checked
      };
      renderPlayer();
      await saveAllToKv('保存成功');
    });

    // WALLPAPER MANAGEMENT (全站壁纸外观管理)
    let selectedWallpaperType = 'default';

    const WP_PREVIEWS = {
      default: '/images/background1.webp',
      bing: 'https://api.dujin.org/bing/1920.php',
      views: 'https://api-img.52wa.top/api?id=fengjing',
      acg: 'https://api-img.52wa.top/api?id=ACG'
    };

    const WP_BADGES = {
      default: { text: '默认随机壁纸', desc: '内置 11 张高清艺术质感壁纸，每次访问随机轮播' },
      bing: { text: '微软必应每日美图', desc: '每天同步微软 Bing 官方超清风光摄影大片' },
      views: { text: '自然风景随机壁纸', desc: '52wa.top 专属自然风景摄影大片，每次访问随机呈现' },
      acg: { text: '二次元 ACG 插画', desc: '52wa.top 专属高画质二次元动漫插画，每次访问随机呈现' },
      custom: { text: '自定义站长壁纸外链', desc: '使用站长专属填写的 4K 超清外链壁纸' }
    };

    function selectWallpaperSource(type) {
      selectedWallpaperType = type || 'default';

      // 1. 高亮选中的卡片
      document.querySelectorAll('#wallpaper-type-grid .wp-source-card').forEach(card => {
        const cardType = card.getAttribute('data-type');
        const dot = card.querySelector('.wp-check-dot');
        if (cardType === selectedWallpaperType) {
          card.classList.add('border-cyan-500', 'bg-cyan-50/70', 'dark:bg-cyan-950/40', 'ring-1', 'ring-cyan-500');
          card.classList.remove('border-slate-200', 'dark:border-slate-800', 'bg-slate-50/60', 'dark:bg-slate-950/40');
          if (dot) {
            dot.className = 'wp-check-dot w-4 h-4 rounded-full bg-cyan-500 text-[10px] text-white flex items-center justify-center';
            dot.innerHTML = '<i class="fa-solid fa-check"></i>';
          }
        } else {
          card.classList.remove('border-cyan-500', 'bg-cyan-50/70', 'dark:bg-cyan-950/40', 'ring-1', 'ring-cyan-500');
          card.classList.add('border-slate-200', 'dark:border-slate-800', 'bg-slate-50/60', 'dark:bg-slate-950/40');
          if (dot) {
            dot.className = 'wp-check-dot w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700 flex items-center justify-center text-[10px] text-white';
            dot.innerHTML = '';
          }
        }
      });

      // 2. 自定义输入框展示状态
      const customWrap = document.getElementById('wp-custom-input-wrap');
      if (customWrap) {
        if (selectedWallpaperType === 'custom') {
          customWrap.classList.remove('opacity-60');
          customWrap.classList.add('ring-2', 'ring-cyan-500/30');
        } else {
          customWrap.classList.remove('ring-2', 'ring-cyan-500/30');
        }
      }

      // 3. 更新预览图和大图打开链接
      updateWallpaperLivePreview();
    }
    window.selectWallpaperSource = selectWallpaperSource;

    function onCustomWallpaperInput(val) {
      if (selectedWallpaperType === 'custom') {
        updateWallpaperLivePreview();
      }
    }
    window.onCustomWallpaperInput = onCustomWallpaperInput;

    function updateWallpaperLivePreview() {
      const img = document.getElementById('wp-preview-img');
      const link = document.getElementById('wp-preview-open-link');
      const badgeText = document.getElementById('wp-preview-badge-text');
      const subText = document.getElementById('wp-preview-subtext');
      const customInput = document.getElementById('wallpaper-custom-url');

      let targetUrl = '/images/background1.webp';
      if (selectedWallpaperType === 'custom') {
        targetUrl = (customInput?.value || '').trim() || '/images/background1.webp';
      } else if (WP_PREVIEWS[selectedWallpaperType]) {
        targetUrl = WP_PREVIEWS[selectedWallpaperType];
      }

      if (img) img.src = targetUrl;
      if (link) link.href = targetUrl;

      const info = WP_BADGES[selectedWallpaperType] || WP_BADGES.default;
      if (badgeText) badgeText.textContent = info.text;
      if (subText) subText.textContent = info.desc;
    }

    function renderWallpaper() {
      const wp = currentData.wallpaper || { type: 'default', customUrl: '' };
      selectedWallpaperType = wp.type || 'default';
      const customInput = document.getElementById('wallpaper-custom-url');
      if (customInput) customInput.value = wp.customUrl || '';

      selectWallpaperSource(selectedWallpaperType);
    }

    document.getElementById('wallpaper-form')?.addEventListener('submit', async function(e) {
      e.preventDefault();
      const customUrl = (document.getElementById('wallpaper-custom-url')?.value || '').trim();
      currentData.wallpaper = {
        type: selectedWallpaperType,
        customUrl: customUrl
      };

      renderWallpaper();
      await saveAllToKv('保存成功');
    });

    // Render Announcement Form & Preview
    function renderAnnouncement() {
      const a = currentData.announcement || {};
      document.getElementById('announce-enable').checked = Boolean(a.enabled);
      document.getElementById('announce-text').value = a.text || '';
      document.getElementById('announce-link').value = a.link || '';

      document.getElementById('preview-announce-text').textContent = a.text || '（暂无公告内容）';
      document.getElementById('preview-announce-link').style.display = a.link ? 'inline' : 'none';
    }

    document.getElementById('announce-text').addEventListener('input', function() {
      document.getElementById('preview-announce-text').textContent = this.value || '（暂无公告内容）';
    });
    document.getElementById('announce-link').addEventListener('input', function() {
      document.getElementById('preview-announce-link').style.display = this.value ? 'inline' : 'none';
    });

    document.getElementById('announcement-form').addEventListener('submit', async function(e) {
      e.preventDefault();
      currentData.announcement = {
        enabled: document.getElementById('announce-enable').checked,
        text: document.getElementById('announce-text').value.trim(),
        link: document.getElementById('announce-link').value.trim()
      };
      renderAnnouncement();
      await saveAllToKv('保存成功');
    });

    // ==========================================
    // 6-GRID SITES LIST (网站列表管理 - 6宫格)
    // ==========================================
    const ICON_PRESETS = [
      { name: 'LaptopCode', label: '网络面板', emoji: '💻' },
      { name: 'Cloud', label: '无名网盘', emoji: '☁️' },
      { name: 'CompactDisc', label: '音乐唱片', emoji: '💿' },
      { name: 'Tv', label: '云朵TV', emoji: '📺' },
      { name: 'Book', label: '爱云图床', emoji: '📖' },
      { name: 'Blog', label: 'API/博客', emoji: '📝' },
      { name: 'Fire', label: 'Komari/热点', emoji: '🔥' },
      { name: 'Vimeo', label: '在线抠图', emoji: '✂️' },
      { name: 'CreativeCommonsShare', label: '在线笔记', emoji: '📄' },
      { name: 'DAndD', label: '青龙面板', emoji: '🐲' },
      { name: 'Bitcoin', label: '比特币', emoji: '🪙' },
      { name: 'Grav', label: '太空主题', emoji: '🪐' },
      { name: 'Compass', label: '指南针/导航', emoji: '🧭' },
      { name: 'BattleNet', label: '战网娱乐', emoji: '🎮' },
      { name: 'Qq', label: 'QQ服务', emoji: '🐧' },
      { name: 'Apple', label: '苹果/账号', emoji: '🍎' },
      { name: 'AppStore', label: '应用商店', emoji: '📦' }
    ];

    function getCardEmoji(iconName) {
      const match = ICON_PRESETS.find(p => p.name.toLowerCase() === (iconName || '').toLowerCase());
      return match ? match.emoji : '🔗';
    }

    function initIconPicker() {
      const grid = document.getElementById('icon-picker-grid');
      if (!grid) return;
      grid.innerHTML = ICON_PRESETS.map(p => `
        <button 
          type="button" 
          onclick="selectIconPreset('${p.name}', '${p.emoji}')"
          class="py-1.5 px-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 hover:bg-indigo-50 dark:hover:bg-indigo-950 border border-slate-200/90 dark:border-slate-700/80 hover:border-indigo-500 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 group active:scale-95"
          title="${p.label} (${p.name})"
        >
          <span class="text-base group-hover:scale-110 transition-transform leading-none">${p.emoji}</span>
          <span class="text-[9.5px] font-medium text-slate-600 dark:text-slate-400 truncate w-full px-0.5 leading-tight">${p.label}</span>
        </button>
      `).join('');
    }

    window.selectIconPreset = function(name, emoji) {
      document.getElementById('link-form-icon').value = name;
      document.getElementById('selected-icon-preview').textContent = emoji;
    };

    document.getElementById('link-form-icon').addEventListener('input', function() {
      document.getElementById('selected-icon-preview').textContent = getCardEmoji(this.value);
    });

    let currentPreviewPage = 1;

    function getAdminPreviewPageSize() {
      return (typeof window !== 'undefined' && window.innerWidth >= 768) ? 12 : 6;
    }

    window.changePreviewPage = function(delta) {
      const links = currentData.links || [];
      const pageSize = getAdminPreviewPageSize();
      const totalPages = Math.ceil(links.length / pageSize) || 1;
      const targetPage = currentPreviewPage + delta;
      if (targetPage < 1 || targetPage > totalPages) return;
      currentPreviewPage = targetPage;

      const grid = document.getElementById('preview-grid-cards');
      if (grid) {
        grid.style.opacity = '0.35';
        grid.style.transform = delta > 0 ? 'translateX(8px)' : 'translateX(-8px)';
        setTimeout(() => {
          renderLinks();
          if (grid) {
            grid.style.opacity = '1';
            grid.style.transform = 'translateX(0)';
          }
        }, 100);
      } else {
        renderLinks();
      }
    };

    window.setPreviewPage = function(p) {
      const links = currentData.links || [];
      const pageSize = getAdminPreviewPageSize();
      const totalPages = Math.ceil(links.length / pageSize) || 1;
      if (p < 1 || p > totalPages || p === currentPreviewPage) return;
      currentPreviewPage = p;

      const grid = document.getElementById('preview-grid-cards');
      if (grid) {
        grid.style.opacity = '0.35';
        grid.style.transform = 'scale(0.98)';
        setTimeout(() => {
          renderLinks();
          if (grid) {
            grid.style.opacity = '1';
            grid.style.transform = 'scale(1)';
          }
        }, 100);
      } else {
        renderLinks();
      }
    };

    function initPreviewSwipe() {
      const box = document.getElementById('preview-mobile-box');
      if (!box || box.__hasSwipeListener) return;
      box.__hasSwipeListener = true;

      let startX = 0;
      let startY = 0;
      let currentX = 0;
      let currentY = 0;
      let isTouching = false;

      box.addEventListener('touchstart', function(e) {
        if (!e.touches || e.touches.length === 0) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        currentX = startX;
        currentY = startY;
        isTouching = true;
      }, { passive: true });

      box.addEventListener('touchmove', function(e) {
        if (!isTouching || !e.touches || e.touches.length === 0) return;
        currentX = e.touches[0].clientX;
        currentY = e.touches[0].clientY;
      }, { passive: true });

      box.addEventListener('touchend', function(e) {
        if (!isTouching) return;
        isTouching = false;
        const diffX = currentX - startX;
        const diffY = currentY - startY;

        // Trigger swipe if horizontal movement is > 30px and dominates vertical movement
        if (Math.abs(diffX) > 30 && Math.abs(diffX) > Math.abs(diffY) * 1.1) {
          if (diffX < 0) {
            changePreviewPage(1); // Swipe left -> Next page
          } else {
            changePreviewPage(-1); // Swipe right -> Previous page
          }
        }
      }, { passive: true });

      // Support mouse drag swipe on desktop preview as well
      let isMouseDown = false;
      let mouseStartX = 0;
      let mouseCurrentX = 0;
      box.addEventListener('mousedown', function(e) {
        if (e.button !== 0) return;
        isMouseDown = true;
        mouseStartX = e.clientX;
        mouseCurrentX = mouseStartX;
      });
      window.addEventListener('mousemove', function(e) {
        if (!isMouseDown) return;
        mouseCurrentX = e.clientX;
      });
      window.addEventListener('mouseup', function(e) {
        if (!isMouseDown) return;
        isMouseDown = false;
        const diffX = mouseCurrentX - mouseStartX;
        if (Math.abs(diffX) > 40) {
          if (diffX < 0) changePreviewPage(1);
          else changePreviewPage(-1);
        }
      });
    }

    // Auto-adapt preview when browser resizes between mobile and desktop
    let resizeTimer = null;
    window.addEventListener('resize', function() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const linksTab = document.getElementById('tab-links');
        if (linksTab && !linksTab.classList.contains('hidden')) {
          renderLinks();
        }
      }, 150);
    });

    function renderLinks() {
      const links = currentData.links || [];
      document.getElementById('stat-total-links').textContent = links.length;

      // 1. Adaptive Grid Live Preview: 6 on mobile, 12 on desktop
      const pageSize = getAdminPreviewPageSize();
      const isDesktop = (pageSize === 12);
      const totalPages = Math.ceil(links.length / pageSize) || 1;
      if (currentPreviewPage > totalPages) currentPreviewPage = totalPages;
      if (currentPreviewPage < 1) currentPreviewPage = 1;

      // Update Device Badge
      const deviceBadge = document.getElementById('preview-device-badge');
      if (deviceBadge) {
        deviceBadge.innerHTML = isDesktop 
          ? '<i class="fa-solid fa-desktop mr-1 text-indigo-500"></i>电脑端 (12 宫格)' 
          : '<i class="fa-solid fa-mobile-screen mr-1 text-emerald-500"></i>手机端 (6 宫格)';
      }

      const startIndex = (currentPreviewPage - 1) * pageSize;
      const previewCards = links.slice(startIndex, startIndex + pageSize);
      const previewGrid = document.getElementById('preview-grid-cards');
      const pageTag = document.getElementById('preview-links-page-tag');
      const pageNumEl = document.getElementById('preview-links-page-num');
      const prevBtn = document.getElementById('btn-prev-preview');
      const nextBtn = document.getElementById('btn-next-preview');
      const dotsEl = document.getElementById('preview-page-dots');
      
      if (pageTag) pageTag.textContent = `共 ${links.length} 个 · ${totalPages} 页`;
      if (pageNumEl) pageNumEl.textContent = `第 ${currentPreviewPage} / ${totalPages} 页`;
      if (prevBtn) prevBtn.disabled = (currentPreviewPage <= 1);
      if (nextBtn) nextBtn.disabled = (currentPreviewPage >= totalPages);

      // Render Pagination Dots
      if (dotsEl) {
        let dotsHtml = '';
        for (let p = 1; p <= totalPages; p++) {
          const isActive = (p === currentPreviewPage);
          dotsHtml += `
            <button type="button" onclick="setPreviewPage(${p})" class="h-1.5 rounded-full transition-all duration-200 cursor-pointer ${isActive ? 'w-5 bg-indigo-600 dark:bg-indigo-400' : 'w-1.5 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400'}" title="切换至第 ${p} 页"></button>
          `;
        }
        dotsEl.innerHTML = dotsHtml;
      }

      previewGrid.innerHTML = previewCards.map((c, i) => `
        <div class="group flex flex-col items-center justify-center p-2.5 rounded-2xl bg-white/80 hover:bg-white dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200/80 dark:border-white/10 shadow-2xs hover:shadow-xs transition-all duration-200 text-center select-none">
          <div class="w-10 h-10 rounded-xl bg-gradient-to-b from-indigo-50/70 to-indigo-100/40 dark:from-white/10 dark:to-white/5 border border-indigo-100/60 dark:border-white/10 flex items-center justify-center text-xl shadow-2xs mb-1.5 transition-transform group-hover:scale-105">
            ${getCardEmoji(c.icon)}
          </div>
          <div class="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate w-full px-1 tracking-tight">${escapeHtml(c.name)}</div>
        </div>
      `).join('');

      // If fewer than pageSize in preview, pad with empty placeholders
      if (previewCards.length < pageSize) {
        for (let j = previewCards.length; j < pageSize; j++) {
          previewGrid.innerHTML += `
            <div class="flex flex-col items-center justify-center p-2.5 rounded-2xl border border-dashed border-slate-300/80 dark:border-white/10 text-slate-400 dark:text-slate-600 text-center opacity-60">
              <span class="w-10 h-10 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-base mb-1.5 text-slate-300 dark:text-slate-600">+</span>
              <span class="text-[11px] font-medium">待添加</span>
            </div>
          `;
        }
      }

      // Initialize touch swipe listener
      initPreviewSwipe();

      // 2. Render Mobile Touch Cards (Ultra-compact, sleek, high-end)
      const mobList = document.getElementById('links-mobile-list');
      if (mobList) {
        if (links.length === 0) {
          mobList.innerHTML = '<div class="p-6 text-center text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/60 rounded-xl text-xs">暂无网站卡片，请点击上方“添加应用卡片”创建</div>';
        } else {
          mobList.innerHTML = links.map((c, i) => {
            const pageNum = Math.floor(i / 6) + 1;
            const cellNum = (i % 6) + 1;
            const displayUrl = (c.link || '').replace(/^https?:\/\//, '');
            return `
              <div class="group px-3.5 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs hover:shadow-xs transition-all flex items-center justify-between gap-3">
                <div class="flex items-center gap-2.5 min-w-0 flex-1">
                  <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-50 to-slate-100 dark:from-slate-800 dark:to-indigo-950/40 border border-indigo-100/80 dark:border-white/10 flex items-center justify-center text-lg shrink-0 shadow-2xs">
                    ${getCardEmoji(c.icon)}
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5 mb-1.5">
                      <span class="font-bold text-slate-800 dark:text-slate-100 text-xs sm:text-sm truncate leading-snug">${escapeHtml(c.name)}</span>
                      <span class="text-[9px] font-mono font-medium px-1.5 py-0.2 rounded-md bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/40 shrink-0">P${pageNum}-${cellNum}</span>
                    </div>
                    <a href="${safeUrl(c.link)}" target="_blank" class="text-[11px] text-slate-400 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 font-mono truncate flex items-center gap-1 transition-colors leading-normal" title="${escapeHtml(c.link)}">
                      <i class="fa-solid fa-link text-[9px] text-slate-400 shrink-0"></i>
                      <span class="truncate max-w-[170px] xs:max-w-[210px]">${escapeHtml(displayUrl)}</span>
                    </a>
                  </div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <div class="flex items-center bg-slate-100 dark:bg-slate-800/90 rounded-lg p-0.5 border border-slate-200/70 dark:border-slate-700/60">
                    <button onclick="moveLink(${i}, -1)" ${i === 0 ? 'disabled' : ''} class="w-6 h-6 rounded-md hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-20 flex items-center justify-center text-[10px] transition-all cursor-pointer shadow-2xs" title="上移">
                      <i class="fa-solid fa-arrow-up"></i>
                    </button>
                    <button onclick="moveLink(${i}, 1)" ${i === links.length - 1 ? 'disabled' : ''} class="w-6 h-6 rounded-md hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-20 flex items-center justify-center text-[10px] transition-all cursor-pointer shadow-2xs" title="下移">
                      <i class="fa-solid fa-arrow-down"></i>
                    </button>
                  </div>
                  <button onclick="openEditLink(${i})" class="w-7 h-7 rounded-lg bg-indigo-50 hover:bg-indigo-100 active:scale-95 dark:bg-indigo-950/80 dark:hover:bg-indigo-900 text-indigo-600 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/50 flex items-center justify-center text-xs transition-all cursor-pointer" title="编辑卡片">
                    <i class="fa-solid fa-pen text-[10px]"></i>
                  </button>
                  <button onclick="deleteLink(${i})" class="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 active:scale-95 dark:bg-rose-950/80 dark:hover:bg-rose-900 text-rose-600 dark:text-rose-300 border border-rose-200/60 dark:border-rose-800/50 flex items-center justify-center text-xs transition-all cursor-pointer" title="删除卡片">
                    <i class="fa-solid fa-trash-can text-[10px]"></i>
                  </button>
                </div>
              </div>
            `;
          }).join('');
        }
      }

      // 3. Render Desktop Table Rows
      const tbody = document.getElementById('links-table-body');
      if (links.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="p-8 text-center text-slate-400 dark:text-slate-500">暂无网站列表卡片，请点击上方“添加应用卡片”创建</td></tr>';
        return;
      }

      tbody.innerHTML = links.map((c, i) => {
        const pageNum = Math.floor(i / 6) + 1;
        const cellNum = (i % 6) + 1;
        return `
          <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
            <td class="p-3 text-center whitespace-nowrap">
              <div class="inline-flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5 border border-slate-200/70 dark:border-slate-700/60">
                <button onclick="moveLink(${i}, -1)" ${i === 0 ? 'disabled' : ''} class="w-6 h-6 rounded hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-20 flex items-center justify-center text-[10px] transition-all cursor-pointer" title="上移">
                  <i class="fa-solid fa-arrow-up"></i>
                </button>
                <button onclick="moveLink(${i}, 1)" ${i === links.length - 1 ? 'disabled' : ''} class="w-6 h-6 rounded hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-20 flex items-center justify-center text-[10px] transition-all cursor-pointer" title="下移">
                  <i class="fa-solid fa-arrow-down"></i>
                </button>
              </div>
            </td>
            <td class="p-3 whitespace-nowrap">
              <div class="flex items-center gap-2.5">
                <div class="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-50 to-slate-100 dark:from-slate-800 dark:to-indigo-950/40 border border-indigo-100 dark:border-white/10 flex items-center justify-center text-base shrink-0 shadow-2xs">
                  ${getCardEmoji(c.icon)}
                </div>
                <div>
                  <div class="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">${escapeHtml(c.name)}</div>
                  <div class="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                    <span class="w-1.5 h-1.5 rounded-full bg-indigo-500/70"></span>
                    <span>${escapeHtml(c.icon)}</span>
                  </div>
                </div>
              </div>
            </td>
            <td class="p-3">
              <a href="${safeUrl(c.link)}" target="_blank" class="text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 hover:underline max-w-[220px] truncate block font-mono text-[11px] flex items-center gap-1">
                <i class="fa-solid fa-arrow-up-right-from-square text-[9px] opacity-70"></i>
                <span class="truncate">${escapeHtml(c.link)}</span>
              </a>
            </td>
            <td class="p-3 text-center whitespace-nowrap">
              <span class="px-2 py-0.5 rounded-md text-[10px] font-mono font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/50 dark:border-indigo-800/40">
                P${pageNum} · 格 ${cellNum}
              </span>
            </td>
            <td class="p-3 text-right whitespace-nowrap">
              <div class="inline-flex items-center gap-1.5">
                <button onclick="openEditLink(${i})" class="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs font-semibold cursor-pointer transition-all flex items-center gap-1">
                  <i class="fa-solid fa-pen text-[10px]"></i>
                  <span>编辑</span>
                </button>
                <button onclick="deleteLink(${i})" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950 dark:hover:bg-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold cursor-pointer transition-all flex items-center gap-1">
                  <i class="fa-solid fa-trash-can text-[10px]"></i>
                  <span>删除</span>
                </button>
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }

    window.openEditLink = function(idx) {
      const card = currentData.links[idx];
      if (!card) return;
      document.getElementById('link-modal-title').textContent = '编辑网站列表卡片';
      document.getElementById('link-form-index').value = idx;
      document.getElementById('link-form-name').value = card.name;
      document.getElementById('link-form-url').value = card.link;
      document.getElementById('link-form-icon').value = card.icon;
      document.getElementById('selected-icon-preview').textContent = getCardEmoji(card.icon);
      initIconPicker();
      document.getElementById('link-modal').classList.remove('hidden');
    };

    window.deleteLink = async function(idx) {
      const card = currentData.links[idx];
      if (!confirm(`确定要删除网站卡片 “${card ? card.name : ''}” 吗？`)) return;
      currentData.links.splice(idx, 1);
      renderLinks();
      await saveAllToKv('删除成功');
    };

    window.moveLink = async function(idx, dir) {
      const target = idx + dir;
      if (target < 0 || target >= currentData.links.length) return;
      const temp = currentData.links[idx];
      currentData.links[idx] = currentData.links[target];
      currentData.links[target] = temp;
      renderLinks();
      await saveAllToKv('排序已更新');
    };

    document.getElementById('open-add-link-btn').addEventListener('click', function() {
      document.getElementById('link-modal-title').textContent = '添加网站列表卡片';
      document.getElementById('link-form-index').value = '';
      document.getElementById('link-form-name').value = '';
      document.getElementById('link-form-url').value = '';
      document.getElementById('link-form-icon').value = 'LaptopCode';
      document.getElementById('selected-icon-preview').textContent = '💻';
      initIconPicker();
      document.getElementById('link-modal').classList.remove('hidden');
    });

    document.getElementById('link-modal-cancel').addEventListener('click', function() {
      document.getElementById('link-modal').classList.add('hidden');
    });

    document.getElementById('link-form').addEventListener('submit', async function(e) {
      e.preventDefault();
      const idxStr = document.getElementById('link-form-index').value;
      const name = document.getElementById('link-form-name').value.trim();
      const link = document.getElementById('link-form-url').value.trim();
      const icon = document.getElementById('link-form-icon').value.trim() || 'LaptopCode';

      if (!currentData.links) currentData.links = [];

      if (idxStr !== '') {
        const idx = Number(idxStr);
        currentData.links[idx] = { icon, name, link };
      } else {
        currentData.links.push({ icon, name, link });
      }

      document.getElementById('link-modal').classList.add('hidden');
      renderLinks();
      await saveAllToKv('保存成功');
    });

    // ==========================================
    // SOCIAL ICONS MANAGEMENT (标语下方社交图标)
    // ==========================================
    const SOCIAL_PRESETS = {
      Github: { name: 'Github', icon: '/images/icon/github.png', tip: '去 Github 看看', url: 'https://github.com/' },
      BiliBili: { name: 'BiliBili', icon: '/images/icon/bilibili.png', tip: '(゜-゜)つロ 干杯 ~', url: 'https://space.bilibili.com/' },
      QQ: { name: 'QQ', icon: '/images/icon/qq.png', tip: '有什么事吗', url: 'https://res.abeim.cn/api/qq/?qq=203535211' },
      Email: { name: 'Email', icon: '/images/icon/email.png', tip: '来封 Email ~', url: 'mailto:admin@52wa.top' },
      Twitter: { name: 'Twitter', icon: '/images/icon/twitter.png', tip: '你懂的 ~', url: 'https://twitter.com/' },
      Telegram: { name: 'Telegram', icon: '/images/icon/telegram.png', tip: '你懂的 ~', url: 'https://t.me/' },
      WeChat: { name: 'WeChat', icon: '/images/icon/wechat.png', tip: '微信扫码联系', url: '#' }
    };

    window.applySocialPreset = function(presetName) {
      const p = SOCIAL_PRESETS[presetName];
      if (!p) return;
      document.getElementById('social-form-name').value = p.name;
      document.getElementById('social-form-icon').value = p.icon;
      document.getElementById('social-form-tip').value = p.tip;
      document.getElementById('social-form-url').value = p.url;
      document.getElementById('social-form-icon-preview').src = p.icon;
      showToast(`已套用 ${p.name} 模板`, 'info');
    };

    document.getElementById('social-form-icon').addEventListener('input', function() {
      document.getElementById('social-form-icon-preview').src = this.value || '/images/icon/logo.png';
    });

    function renderSocials() {
      const socials = currentData.socials || [];
      document.getElementById('stat-total-socials').textContent = socials.length;

      // 1. Render Preview Row (High-Contrast Glass Dock)
      const rowEl = document.getElementById('preview-socials-row');
      const tipBox = document.getElementById('preview-socials-tip');

      rowEl.innerHTML = socials.map((s, idx) => `
        <a 
          href="${safeUrl(s.url)}" 
          target="_blank" 
          data-social-tip="${escapeHtml(s.tip || s.name || '')}"
          class="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 border border-white/20 p-2 flex items-center justify-center hover:scale-110 transition-all shadow-md group cursor-pointer"
          title="${escapeHtml(s.tip || s.name)}"
        >
          <img src="${safeUrl(s.icon)}" alt="${escapeHtml(s.name)}" class="w-full h-full object-contain filter drop-shadow" onerror="this.src='/images/icon/logo.png'">
        </a>
      `).join('');

      // 社交悬停提示：改用事件委托 + data 属性传值，避免把 KV 数据拼进内联事件代码（防 JS 字符串逃逸）
      rowEl.querySelectorAll('[data-social-tip]').forEach(a => {
        a.addEventListener('click', e => { e.preventDefault(); previewHoverSocialTip(a.getAttribute('data-social-tip')); });
        a.addEventListener('mouseenter', () => previewHoverSocialTip(a.getAttribute('data-social-tip')));
        a.addEventListener('mouseleave', () => previewHoverSocialTip('通过这里联系我吧'));
      });

      // 2. Render Mobile Touch Cards
      const mobList = document.getElementById('socials-mobile-list');
      if (mobList) {
        if (socials.length === 0) {
          mobList.innerHTML = '<div class="p-6 text-center text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/60 rounded-xl text-xs">暂无社交图标，请点击上方“新增社交图标”创建</div>';
        } else {
          mobList.innerHTML = socials.map((s, i) => `
            <div class="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col gap-2.5">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                  <div class="w-10 h-10 rounded-full flex items-center justify-center shrink-0 border border-slate-700/80 shadow-xs" style="background-color: #0f172a !important;">
                    <img src="${safeUrl(s.icon)}" alt="${escapeHtml(s.name)}" class="w-5 h-5 object-contain filter drop-shadow" onerror="this.src='/images/icon/logo.png'">
                  </div>
                  <div class="min-w-0">
                    <div class="font-bold text-slate-900 dark:text-white text-xs sm:text-sm truncate flex items-center gap-1.5 flex-wrap">
                      <span>${escapeHtml(s.name)}</span>
                      <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/50 whitespace-nowrap">${escapeHtml(s.tip || s.name)}</span>
                    </div>
                    <div class="text-[10px] text-slate-400 dark:text-slate-500 font-mono truncate">${escapeHtml(s.icon)}</div>
                  </div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button onclick="moveSocial(${i}, -1)" ${i === 0 ? 'disabled' : ''} class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-20 flex items-center justify-center text-xs transition-all cursor-pointer" title="上移">▲</button>
                  <button onclick="moveSocial(${i}, 1)" ${i === socials.length - 1 ? 'disabled' : ''} class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-20 flex items-center justify-center text-xs transition-all cursor-pointer" title="下移">▼</button>
                  <button onclick="openEditSocial(${i})" class="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs font-semibold ml-1 cursor-pointer transition-all">编辑</button>
                  <button onclick="deleteSocial(${i})" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950 dark:hover:bg-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold cursor-pointer transition-all">删除</button>
                </div>
              </div>
              <a href="${safeUrl(s.url)}" target="_blank" class="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 hover:underline truncate flex items-center gap-1 bg-slate-50 dark:bg-slate-950/60 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800">
                <i class="fa-solid fa-arrow-up-right-from-square text-[10px] text-slate-400"></i>
                <span class="truncate">${escapeHtml(s.url)}</span>
              </a>
            </div>
          `).join('');
        }
      }

      // 3. Render Desktop Table
      const tbody = document.getElementById('socials-table-body');
      if (socials.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="p-8 text-center text-slate-400 dark:text-slate-500">暂无社交图标，请点击上方“新增社交图标”创建</td></tr>';
        return;
      }

      tbody.innerHTML = socials.map((s, i) => `
        <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
          <td class="p-3 text-center whitespace-nowrap">
            <div class="flex items-center justify-center gap-1">
              <button onclick="moveSocial(${i}, -1)" ${i === 0 ? 'disabled' : ''} class="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-20 cursor-pointer" title="上移">▲</button>
              <button onclick="moveSocial(${i}, 1)" ${i === socials.length - 1 ? 'disabled' : ''} class="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-20 cursor-pointer" title="下移">▼</button>
            </div>
          </td>
          <td class="p-3 whitespace-nowrap">
            <div class="flex items-center gap-2.5">
              <div class="w-8 h-8 rounded-full flex items-center justify-center shrink-0 border border-slate-700/80 shadow-xs" style="background-color: #0f172a !important;">
                <img src="${safeUrl(s.icon)}" alt="${escapeHtml(s.name)}" class="w-4 h-4 object-contain filter drop-shadow" onerror="this.src='/images/icon/logo.png'">
              </div>
              <div>
                <span class="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">${escapeHtml(s.name)}</span>
                <div class="text-[10px] text-slate-400 dark:text-slate-500 font-mono truncate max-w-[150px]">${escapeHtml(s.icon)}</div>
              </div>
            </div>
          </td>
          <td class="p-3 whitespace-nowrap">
            <span class="px-2 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-medium text-xs border border-indigo-200 dark:border-indigo-800/50 whitespace-nowrap">
              ${escapeHtml(s.tip || s.name)}
            </span>
          </td>
          <td class="p-3">
            <a href="${safeUrl(s.url)}" target="_blank" class="text-indigo-600 dark:text-indigo-400 hover:underline max-w-[200px] truncate block font-mono text-[11px]">${escapeHtml(s.url)}</a>
          </td>
          <td class="p-3 text-right whitespace-nowrap">
            <button onclick="openEditSocial(${i})" class="text-indigo-600 dark:text-indigo-400 hover:underline mr-2 text-xs font-medium cursor-pointer">编辑</button>
            <button onclick="deleteSocial(${i})" class="text-rose-500 hover:underline text-xs font-medium cursor-pointer">删除</button>
          </td>
        </tr>
      `).join('');
    }

    window.previewHoverSocialTip = function(tip) {
      const tipBox = document.getElementById('preview-socials-tip');
      if (tipBox) tipBox.textContent = tip;
    };

    window.openEditSocial = function(idx) {
      const s = currentData.socials[idx];
      if (!s) return;
      document.getElementById('social-modal-title').textContent = '编辑社交图标';
      document.getElementById('social-form-index').value = idx;
      document.getElementById('social-form-name').value = s.name;
      document.getElementById('social-form-icon').value = s.icon;
      document.getElementById('social-form-tip').value = s.tip || '';
      document.getElementById('social-form-url').value = s.url;
      document.getElementById('social-form-icon-preview').src = s.icon;
      document.getElementById('social-modal').classList.remove('hidden');
    };

    window.deleteSocial = async function(idx) {
      const s = currentData.socials[idx];
      if (!confirm(`确定要删除社交图标 “${s ? s.name : ''}” 吗？`)) return;
      currentData.socials.splice(idx, 1);
      renderSocials();
      await saveAllToKv('删除成功');
    };

    window.moveSocial = async function(idx, dir) {
      const target = idx + dir;
      if (target < 0 || target >= currentData.socials.length) return;
      const temp = currentData.socials[idx];
      currentData.socials[idx] = currentData.socials[target];
      currentData.socials[target] = temp;
      renderSocials();
      await saveAllToKv('排序已更新');
    };

    document.getElementById('open-add-social-btn').addEventListener('click', function() {
      document.getElementById('social-modal-title').textContent = '新增社交图标';
      document.getElementById('social-form-index').value = '';
      document.getElementById('social-form-name').value = '';
      document.getElementById('social-form-icon').value = '/images/icon/github.png';
      document.getElementById('social-form-tip').value = '';
      document.getElementById('social-form-url').value = '';
      document.getElementById('social-form-icon-preview').src = '/images/icon/github.png';
      document.getElementById('social-modal').classList.remove('hidden');
    });

    document.getElementById('social-modal-cancel').addEventListener('click', function() {
      document.getElementById('social-modal').classList.add('hidden');
    });

    document.getElementById('social-form').addEventListener('submit', async function(e) {
      e.preventDefault();
      const idxStr = document.getElementById('social-form-index').value;
      const name = document.getElementById('social-form-name').value.trim();
      const icon = document.getElementById('social-form-icon').value.trim() || '/images/icon/logo.png';
      const tip = document.getElementById('social-form-tip').value.trim() || name;
      const url = document.getElementById('social-form-url').value.trim();

      if (!currentData.socials) currentData.socials = [];

      if (idxStr !== '') {
        const idx = Number(idxStr);
        currentData.socials[idx] = { name, icon, tip, url };
      } else {
        currentData.socials.push({ name, icon, tip, url });
      }

      document.getElementById('social-modal').classList.add('hidden');
      renderSocials();
      await saveAllToKv('保存成功');
    });

    // Unified KV Auto-Save Engine (Instant Save, No secondary click)
    async function saveAllToKv(feedbackMsg = '保存成功') {
      const btn = document.getElementById('save-to-kv-btn');
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<svg class="w-3.5 h-3.5 animate-spin inline-block mr-1" viewBox="0 0 24 24" fill="none"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg><span>同步中...</span>`;
      }
      const topbarStatus = document.getElementById('topbarKvStatusText');
      if (topbarStatus) topbarStatus.textContent = '正在同步边缘 KV...';

      try {
        const res = await fetch('/api/nav', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
          },
          body: JSON.stringify(currentData)
        });
        const json = await res.json();
        if (json.success) {
          showToast(feedbackMsg, 'success');
          updateKvBadge(json.kvBound, json.source, json);
          if (topbarStatus) topbarStatus.textContent = json.kvBound ? `Cloudflare KV 已同步 (${json.bindingName || '实时'})` : '本地存储已保存';

          // 即时将完整配置写入本地缓存，确保切回前台 0ms 立即展现新设置
          try {
            if (currentData.settings) {
              if (currentData.settings.siteTitle) {
                localStorage.setItem('wuming_web_title', currentData.settings.siteTitle);
              }
              if (currentData.settings.favicon) {
                localStorage.setItem('wuming_custom_favicon', currentData.settings.favicon);
              }
              if (currentData.settings.enableLoadingScreen !== undefined) {
                localStorage.setItem('wuming_loading_screen_enabled', currentData.settings.enableLoadingScreen ? '1' : '0');
              }
            }
            if (currentData.webTitle) {
              localStorage.setItem('wuming_web_title', currentData.webTitle);
            }
            if (currentData.favicon) {
              localStorage.setItem('wuming_custom_favicon', currentData.favicon);
            }
            if (currentData.motto) {
              localStorage.setItem('wuming_cached_motto', JSON.stringify(currentData.motto));
            }
            if (currentData.footer) {
              localStorage.setItem('wuming_cached_footer', JSON.stringify(currentData.footer));
            }
            if (currentData.links) {
              localStorage.setItem('wuming_cached_links', JSON.stringify(currentData.links));
            }
            if (currentData.socials) {
              localStorage.setItem('wuming_cached_socials', JSON.stringify(currentData.socials));
            }
            if (currentData.wallpaper) {
              localStorage.setItem('wuming_cached_wallpaper', JSON.stringify(currentData.wallpaper));
            }
            if (currentData.player) {
              localStorage.setItem('wuming_cached_player', JSON.stringify(currentData.player));
            }
            if (currentData.announcement) {
              localStorage.setItem('wuming_cached_announcement', JSON.stringify(currentData.announcement));
            }
            if (currentData.customCss !== undefined) {
              localStorage.setItem('wuming_custom_css', currentData.customCss);
            }
            if (currentData.customJs !== undefined) {
              localStorage.setItem('wuming_custom_js', currentData.customJs);
            }
            recordSnapshot(feedbackMsg);
          } catch (e) {}

          return true;
        } else {
          showToast(json.message || '保存提示: ' + JSON.stringify(json), 'error');
          if (json.kvBound === false) {
            updateKvBadge(false, json.source, json);
          }
          if (topbarStatus) topbarStatus.textContent = '同步异常';
          return false;
        }
      } catch (err) {
        showToast('同步网络错误: ' + err.message, 'error');
        if (topbarStatus) topbarStatus.textContent = '网络异常';
        return false;
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = `
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/></svg>
            <span>保存</span>
          `;
        }
      }
    }

    // Manual Save to KV Button Trigger (if element exists)
    const manualSaveBtn = document.getElementById('save-to-kv-btn');
    if (manualSaveBtn) {
      manualSaveBtn.addEventListener('click', async function() {
        await saveAllToKv('保存成功');
      });
    }

    // Export Backup
    document.getElementById('export-backup-btn').addEventListener('click', function() {
      const blob = new Blob([JSON.stringify(currentData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wuming_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('已导出备份 JSON 文件', 'success');
    });

    // Import Backup
    document.getElementById('import-backup-input').addEventListener('change', function(e) {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function(evt) {
        try {
          const parsed = JSON.parse(evt.target.result);
          if (parsed && (parsed.links || parsed.sites)) {
            currentData = parsed;
            if (!currentData.links) currentData.links = JSON.parse(JSON.stringify(DEFAULT_DATA.links));
            if (!currentData.socials) currentData.socials = JSON.parse(JSON.stringify(DEFAULT_DATA.socials));
            if (!currentData.motto) currentData.motto = JSON.parse(JSON.stringify(DEFAULT_DATA.motto));
            if (!currentData.player) currentData.player = JSON.parse(JSON.stringify(DEFAULT_DATA.player));
            renderAll();
            saveAllToKv('导入成功');
          } else {
            showToast('备份格式不符合规范', 'error');
          }
        } catch (err) {
          showToast('JSON 解析失败: ' + err.message, 'error');
        }
      };
      reader.readAsText(file);
    });

    // Code Injection Functions
    function renderCodeInjection() {
      const cssEl = document.getElementById('inject-custom-css');
      const jsEl = document.getElementById('inject-custom-js');
      if (cssEl) cssEl.value = currentData.customCss || '';
      if (jsEl) jsEl.value = currentData.customJs || '';
    }

    window.saveCodeInjection = async function() {
      const css = document.getElementById('inject-custom-css')?.value ?? '';
      const js = document.getElementById('inject-custom-js')?.value ?? '';
      currentData.customCss = css;
      currentData.customJs = js;
      try {
        localStorage.setItem('wuming_custom_css', css);
        localStorage.setItem('wuming_custom_js', js);
      } catch (e) {}
      await saveAllToKv('保存成功');
    };

    // Historical Config Snapshots & 1-Click Rollback
    function recordSnapshot(actionTitle) {
      try {
        const raw = localStorage.getItem('wuming_config_snapshots');
        let list = raw ? JSON.parse(raw) : [];
        const now = new Date();
        const timeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
        const linksCount = (currentData.links && currentData.links.length) || 0;
        const socialsCount = (currentData.socials && currentData.socials.length) || 0;
        const wpType = (currentData.wallpaper && currentData.wallpaper.type) || '默认';
        const summary = `${actionTitle || '保存配置'} · 卡片:${linksCount}个 · 社交:${socialsCount}个 · 壁纸:${wpType}`;

        list.unshift({
          id: Date.now(),
          time: timeStr,
          summary: summary,
          data: JSON.parse(JSON.stringify(currentData))
        });
        if (list.length > 5) list = list.slice(0, 5);
        localStorage.setItem('wuming_config_snapshots', JSON.stringify(list));
        updateSnapshotsBadge();
      } catch (e) {}
    }

    function updateSnapshotsBadge() {
      try {
        const raw = localStorage.getItem('wuming_config_snapshots');
        const list = raw ? JSON.parse(raw) : [];
        const badge = document.getElementById('badge-snapshots-count');
        if (badge) badge.textContent = list.length;
      } catch (e) {}
    }

    function renderSnapshotsInBackupTab() {
      const listEl = document.getElementById('backup-snapshots-list');
      if (!listEl) return;
      let list = [];
      try {
        const raw = localStorage.getItem('wuming_config_snapshots');
        list = raw ? JSON.parse(raw) : [];
      } catch (e) {}

      if (list.length === 0) {
        listEl.innerHTML = `
          <div class="p-8 text-center bg-slate-50 dark:bg-slate-950/50 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
            <i class="fa-solid fa-clock-rotate-left text-2xl text-slate-400 mb-2"></i>
            <p class="text-xs text-slate-500 dark:text-slate-400">暂无历史快照，在后台每次点击保存配置后将自动记录最近 5 次版本。</p>
          </div>
        `;
        return;
      }

      listEl.innerHTML = list.map((item, idx) => `
        <div class="relative p-3.5 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all hover:border-indigo-400/50 pr-9 sm:pr-4">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-mono text-[11px] font-bold shrink-0">#${idx + 1}</span>
              <span class="text-xs font-bold text-slate-800 dark:text-slate-200">${escapeHtml(item.time)}</span>
              ${idx === 0 ? '<span class="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-semibold shrink-0">最新版本</span>' : ''}
            </div>
            <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-1 break-words">${escapeHtml(item.summary)}</div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" onclick="rollbackSnapshot(${Number(item.id) || 0})" class="w-full sm:w-auto px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0 active:scale-95 transition-all">
              <i class="fa-solid fa-rotate-left text-[11px]"></i>
              <span>回滚至此版本</span>
            </button>
          </div>
          <!-- Top-right delete 'x' button -->
          <button type="button" onclick="deleteSnapshot(${Number(item.id) || 0})" class="absolute top-2.5 right-2.5 w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-all cursor-pointer" title="删除此条快照">
            <i class="fa-solid fa-xmark text-xs"></i>
          </button>
        </div>
      `).join('');
    }
    window.renderSnapshotsInBackupTab = renderSnapshotsInBackupTab;

    window.deleteSnapshot = function(id) {
      if (!confirm('确定要删除此条历史配置快照吗？')) return;
      try {
        let list = JSON.parse(localStorage.getItem('wuming_config_snapshots') || '[]');
        list = list.filter(item => item.id !== id);
        localStorage.setItem('wuming_config_snapshots', JSON.stringify(list));
        updateSnapshotsBadge();
        renderSnapshotsInBackupTab();
        showToast('该条历史快照已删除', 'info');
      } catch (e) {}
    };

    window.createManualSnapshot = function() {
      recordSnapshot('手动快照归档');
      renderSnapshotsInBackupTab();
      showToast('已成功创建当前配置的即时快照！', 'success');
    };

    window.openSnapshotsModal = function() {
      switchTab('backup');
      const el = document.getElementById('backup-snapshots-list');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    window.closeSnapshotsModal = function() {
      document.getElementById('snapshots-modal')?.classList.add('hidden');
    };

    window.rollbackSnapshot = async function(id) {
      let list = [];
      try {
        const raw = localStorage.getItem('wuming_config_snapshots');
        list = raw ? JSON.parse(raw) : [];
      } catch (e) {}
      const target = list.find(s => s.id === id);
      if (!target || !target.data) return;

      if (!confirm(`确定要将网站配置回滚至 [${target.time}] 的快照版本吗？\n当前未保存的临时改动将被覆盖。`)) {
        return;
      }

      currentData = JSON.parse(JSON.stringify(target.data));
      closeSnapshotsModal();
      renderAll();
      renderSnapshotsInBackupTab();
      await saveAllToKv('回滚成功');
      showToast('回滚成功', 'success');
    };

    // Reset Default
    document.getElementById('reset-default-btn').addEventListener('click', async function() {
      if (!confirm('确定要恢复出厂默认数据吗？此操作不可逆！')) return;
      currentData = JSON.parse(JSON.stringify(DEFAULT_DATA));
      renderAll();
      await saveAllToKv('已恢复默认');
    });

    function renderAll() {
      renderSettings();
      renderMotto();
      renderPlayer();
      renderWallpaper();
      renderAnnouncement();
      renderLinks();
      renderSocials();
      renderCodeInjection();
      updateSnapshotsBadge();
      renderSnapshotsInBackupTab();

      // Update sidebar nav badges
      const bLinks = document.getElementById('sidebar-badge-links');
      if (bLinks && currentData.links) bLinks.textContent = currentData.links.length;
      const bSocials = document.getElementById('sidebar-badge-socials');
      if (bSocials && currentData.socials) bSocials.textContent = currentData.socials.length;
    }

    // Initialize Admin
    async function initAdminApp() {
      document.documentElement.classList.add('has-auth-token');
      const loginView = document.getElementById('login-view');
      if (loginView) loginView.classList.add('hidden');
      const adminApp = document.getElementById('admin-app');
      if (adminApp) adminApp.classList.remove('hidden');
      checkInitialHashTab();
      renderAll();
      loadNavData();
      mountPingSlots();
    }

    // Check existing auth token (静默校验，不阻断首屏直出)
    async function checkExistingAuth() {
      if (!authToken) {
        document.documentElement.classList.remove('has-auth-token');
        const loginView = document.getElementById('login-view');
        if (loginView) loginView.classList.remove('hidden');
        const adminApp = document.getElementById('admin-app');
        if (adminApp) adminApp.classList.add('hidden');
        loadNavData();
        mountPingSlots();
        return;
      }

      // 如果已有 authToken，首屏已经在 0ms 内瞬间直显后台，这里在后台静默发起边缘鉴权验证：
      try {
        const res = await fetch('/api/auth', {
          headers: { 'Authorization': `Bearer ${authToken}` }
        });
        const data = await res.json();
        if (data.authenticated) {
          if (typeof data.kvBound !== 'undefined' && typeof updateKvBadge === 'function') {
            updateKvBadge(data.kvBound, 'cloudflare_kv', data);
          }
        } else {
          // Token 失效（如站长修改了密码），平滑唤起登录窗口并提示
          localStorage.removeItem('wuming_admin_token');
          sessionStorage.removeItem('wuming_admin_token');
          document.documentElement.classList.remove('has-auth-token');
          authToken = '';
          const loginView = document.getElementById('login-view');
          if (loginView) loginView.classList.remove('hidden');
          const adminApp = document.getElementById('admin-app');
          if (adminApp) adminApp.classList.add('hidden');
          showToast('登录状态已过期或密码已修改，请重新登录', 'warning');
          mountPingSlots();
        }
      } catch (_) {
        // 网络抖动时不踢出用户，保障编辑体验
      }
    }

    // Boot (即刻渲染后台，杜绝等待异步网络响应引起的闪屏)
    if (authToken) {
      initAdminApp();
    }
    renderMotto();
    checkExistingAuth();
  
