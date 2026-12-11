/**
 * network-ping.js - 实时访问延迟与边缘节点健康度监控 (Option 3: 动静结合交互式)
 * 纯原生 JS 实现，零外部依赖，极速轻量，支持全局多实例及主题自适应
 */

(function (window, document) {
  'use strict';

  // 常见 Cloudflare 边缘机房代码与友好城市对照表
  const COLO_MAP = {
    TPE: '台北',
    KHH: '高雄',
    HKG: '香港',
    MFM: '澳门',
    NRT: '东京(成田)',
    HND: '东京(羽田)',
    KIX: '大阪',
    ICN: '首尔',
    SIN: '新加坡',
    BKK: '曼谷',
    KUL: '吉隆坡',
    SJC: '圣何塞(美西)',
    LAX: '洛杉矶(美西)',
    SFO: '旧金山',
    SEA: '西雅图',
    ORD: '芝加哥',
    DFW: '达拉斯',
    JFK: '纽约(美东)',
    IAD: '阿什本(美东)',
    FRA: '法兰克福(德国)',
    LHR: '伦敦(英国)',
    CDG: '巴黎(法国)',
    AMS: '阿姆斯特丹',
    SYD: '悉尼',
    MEL: '墨尔本',
    LOCAL: '本地开发节点',
    DEV: '本地环境'
  };

  class NetworkPingManager {
    constructor() {
      this.lastResult = null;
      this.isMeasuring = false;
      this.timer = null;
      this.instances = new Set();
      this.boundDocClick = this.handleDocumentClick.bind(this);
      this.boundVisibility = this.handleVisibilityChange.bind(this);

      document.addEventListener('click', this.boundDocClick);
      document.addEventListener('visibilitychange', this.boundVisibility);
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') this.closeAllPopovers();
      });
    }

    // 格式化机房显示
    formatColo(colo) {
      if (!colo) return '边缘网络';
      const clean = colo.toUpperCase().trim();
      const city = COLO_MAP[clean];
      return city ? `${clean} · ${city}` : clean;
    }

    // 测量 RTT 往返时延
    async measure() {
      if (this.isMeasuring) return this.lastResult;
      this.isMeasuring = true;
      this.notifyMeasuring();

      const startTime = performance.now();
      try {
        const res = await fetch(`/ping?_t=${Date.now()}`, {
          cache: 'no-store',
          headers: { 'Pragma': 'no-cache' }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rtt = Math.max(1, Math.round(performance.now() - startTime));
        let data = {};
        try {
          data = await res.json();
        } catch (e) {}

        const colo = (data && data.colo) || 'EDGE';
        const protocol = (data && data.httpProtocol) || 'HTTP/2';
        const country = (data && data.country) || 'CN';

        let level = 'fast'; // fast (<180ms 极佳/绿灯), medium (180~320ms 良好/黄灯), slow (>320ms 拥堵/红灯)
        let statusText = '极佳';
        if (rtt > 320) {
          level = 'slow';
          statusText = '拥堵';
        } else if (rtt > 180) {
          level = 'medium';
          statusText = '良好';
        } else {
          level = 'fast';
          statusText = '极佳';
        }

        this.lastResult = {
          rtt,
          colo,
          coloName: this.formatColo(colo),
          protocol,
          country,
          level,
          statusText,
          updatedAt: new Date(),
          ok: true
        };
      } catch (err) {
        const rtt = Math.max(1, Math.round(performance.now() - startTime));
        this.lastResult = {
          rtt: rtt > 0 ? rtt : '--',
          colo: '离线',
          coloName: '网络中断',
          protocol: 'Unknown',
          country: '--',
          level: 'slow',
          statusText: '异常',
          updatedAt: new Date(),
          ok: false
        };
      } finally {
        this.isMeasuring = false;
        this.notifyAll();
      }

      return this.lastResult;
    }

    notifyMeasuring() {
      this.instances.forEach(inst => inst.renderMeasuring());
    }

    notifyAll() {
      if (!this.lastResult) return;
      this.instances.forEach(inst => inst.render(this.lastResult));
    }

    handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        this.measure();
        this.startHeartbeat();
      } else {
        this.stopHeartbeat();
      }
    }

    startHeartbeat() {
      this.stopHeartbeat();
      // 45 秒静默检测一次
      this.timer = setInterval(() => {
        if (document.visibilityState === 'visible') {
          this.measure();
        }
      }, 45000);
    }

    stopHeartbeat() {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    }

    handleDocumentClick(e) {
      this.instances.forEach(inst => {
        if (inst.wrapper && !inst.wrapper.contains(e.target)) {
          inst.closePopover();
        }
      });
    }

    closeAllPopovers() {
      this.instances.forEach(inst => inst.closePopover());
    }

    /**
     * 在目标元素中挂载延迟探测组件
     * @param {Object} options 
     */
    mount(options = {}) {
      const {
        target,
        align = 'center', // 'left' | 'center' | 'right'
        placement = 'top', // 'top' | 'bottom'
        compact = false,
        className = ''
      } = options;

      let container = null;
      if (typeof target === 'string') {
        container = document.querySelector(target);
      } else if (target instanceof HTMLElement) {
        container = target;
      }

      if (!container) {
        // 如果 DOM 还在加载中，排队等 DOMContentLoaded 触发后自动重试
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', () => {
            this.mount(options);
          }, { once: true });
        }
        return null;
      }

      // 防止重复挂载在同一个容器
      if (container.querySelector('.edge-ping-wrapper')) {
        return null;
      }

      const instance = new PingUIInstance(this, container, { align, placement, compact, className });
      this.instances.add(instance);

      // 若已有缓存结果立即渲染
      if (this.lastResult) {
        instance.render(this.lastResult);
      } else {
        instance.renderMeasuring();
        this.measure();
      }

      this.startHeartbeat();
      return instance;
    }

    /**
     * 自动扫描并挂载所有带 data-edge-ping 属性或特定 ID 的槽位
     */
    autoScan() {
      // 1. 扫描带有 data-edge-ping 的元素
      const autoNodes = document.querySelectorAll('[data-edge-ping]');
      autoNodes.forEach(node => {
        if (!node.querySelector('.edge-ping-wrapper')) {
          const align = node.getAttribute('data-align') || 'center';
          const placement = node.getAttribute('data-placement') || 'top';
          const compact = node.hasAttribute('data-compact');
          this.mount({ target: node, align, placement, compact });
        }
      });

      // 2. 常见约定预设槽位自动挂载（若未显式调用）
      const footerSlot = document.getElementById('footerEdgePingSlot');
      if (footerSlot && !footerSlot.querySelector('.edge-ping-wrapper')) {
        this.mount({ target: footerSlot, align: 'center', placement: 'top' });
      }

      const playerSlot = document.getElementById('playerEdgePingSlot');
      if (playerSlot && !playerSlot.querySelector('.edge-ping-wrapper')) {
        this.mount({ target: playerSlot, align: 'right', placement: 'top', compact: true });
      }

      const loginSlot = document.getElementById('loginEdgePingSlot');
      if (loginSlot && !loginSlot.querySelector('.edge-ping-wrapper')) {
        this.mount({ target: loginSlot, align: 'center', placement: 'top' });
      }
    }
  }

  // 单个挂载的 UI 实例
  class PingUIInstance {
    constructor(manager, container, config) {
      this.manager = manager;
      this.container = container;
      this.config = config;
      this.isOpen = false;
      this.wrapper = null;
      this.initDOM();
    }

    initDOM() {
      this.wrapper = document.createElement('div');
      this.wrapper.className = `edge-ping-wrapper ${this.config.className || ''}`.trim();
      this.wrapper.setAttribute('data-align', this.config.align);
      this.wrapper.setAttribute('data-placement', this.config.placement);

      this.wrapper.innerHTML = `
        <button type="button" class="edge-ping-badge" title="点击查看网络与边缘节点健康详情">
          <span class="edge-ping-dot status-loading"></span>
          <span class="edge-ping-text">测速中...</span>
        </button>
        <div class="edge-ping-popover">
          <div class="edge-ping-header">
            <div class="edge-ping-title">
              <i class="fa-solid fa-bolt text-amber-400" style="font-size:11px;"></i>
              <span>边缘网络健康度</span>
            </div>
            <button type="button" class="edge-ping-close" title="关闭">&times;</button>
          </div>
          <div class="edge-ping-grid">
            <div class="edge-ping-item">
              <div class="edge-ping-label">
                <i class="fa-solid fa-stopwatch" style="font-size:9px;"></i>往返时延 (RTT)
              </div>
              <div class="edge-ping-val">
                <span class="val-rtt">-- ms</span>
                <span class="edge-ping-status-tag tag-fast val-tag">--</span>
              </div>
            </div>
            <div class="edge-ping-item">
              <div class="edge-ping-label">
                <i class="fa-solid fa-network-wired" style="font-size:9px;"></i>传输协议
              </div>
              <div class="edge-ping-val val-proto">HTTP/2</div>
            </div>
            <div class="edge-ping-item full-width">
              <div class="edge-ping-label">
                <i class="fa-solid fa-server" style="font-size:9px;"></i>Cloudflare 接入节点
              </div>
              <div class="edge-ping-val val-colo">正在探测...</div>
            </div>
          </div>
          <div class="edge-ping-actions">
            <span class="val-time">刚刚检测</span>
            <button type="button" class="edge-ping-refresh-btn">
              <i class="fa-solid fa-arrows-rotate"></i>
              <span>重新测速</span>
            </button>
          </div>
        </div>
      `;

      this.container.appendChild(this.wrapper);

      // 事件绑定
      const badge = this.wrapper.querySelector('.edge-ping-badge');
      const closeBtn = this.wrapper.querySelector('.edge-ping-close');
      const refreshBtn = this.wrapper.querySelector('.edge-ping-refresh-btn');

      badge.addEventListener('click', (e) => {
        e.stopPropagation();
        this.togglePopover();
      });

      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.closePopover();
      });

      refreshBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const icon = refreshBtn.querySelector('i');
        refreshBtn.disabled = true;
        if (icon) icon.classList.add('spinning');
        await this.manager.measure();
        if (icon) icon.classList.remove('spinning');
        refreshBtn.disabled = false;
      });
    }

    renderMeasuring() {
      if (!this.wrapper) return;
      const dot = this.wrapper.querySelector('.edge-ping-dot');
      const text = this.wrapper.querySelector('.edge-ping-text');
      const refreshBtn = this.wrapper.querySelector('.edge-ping-refresh-btn');

      if (dot) dot.className = 'edge-ping-dot status-loading';
      if (text && !this.manager.lastResult) text.textContent = '测速中...';
      if (refreshBtn) {
        const icon = refreshBtn.querySelector('i');
        if (icon) icon.classList.add('spinning');
      }
    }

    render(data) {
      if (!this.wrapper || !data) return;

      const dot = this.wrapper.querySelector('.edge-ping-dot');
      const text = this.wrapper.querySelector('.edge-ping-text');
      const valRtt = this.wrapper.querySelector('.val-rtt');
      const valTag = this.wrapper.querySelector('.val-tag');
      const valProto = this.wrapper.querySelector('.val-proto');
      const valColo = this.wrapper.querySelector('.val-colo');
      const valTime = this.wrapper.querySelector('.val-time');
      const refreshBtn = this.wrapper.querySelector('.edge-ping-refresh-btn');

      if (dot) {
        dot.className = `edge-ping-dot status-${data.level}`;
      }

      if (text) {
        text.textContent = '';
        const rttSpan = document.createElement('span');
        rttSpan.className = 'edge-ping-rtt';
        rttSpan.textContent = this.config.compact ? `${data.rtt}ms` : `${data.rtt} ms`;
        text.appendChild(rttSpan);
        if (!this.config.compact) {
          text.appendChild(document.createTextNode(' '));
          const coloSpan = document.createElement('span');
          coloSpan.className = 'edge-ping-colo';
          coloSpan.textContent = `(${data.colo})`;
          text.appendChild(coloSpan);
        }
      }

      if (valRtt) valRtt.textContent = `${data.rtt} ms`;
      if (valTag) {
        valTag.className = `edge-ping-status-tag tag-${data.level} val-tag`;
        valTag.textContent = data.statusText;
      }
      if (valProto) valProto.textContent = data.protocol || 'HTTP/2';
      if (valColo) valColo.textContent = data.coloName;
      if (valTime) valTime.textContent = '刚刚更新';

      if (refreshBtn) {
        const icon = refreshBtn.querySelector('i');
        if (icon) icon.classList.remove('spinning');
        refreshBtn.disabled = false;
      }
    }

    togglePopover() {
      if (this.isOpen) {
        this.closePopover();
      } else {
        this.openPopover();
      }
    }

    openPopover() {
      this.manager.closeAllPopovers();
      const pop = this.wrapper.querySelector('.edge-ping-popover');
      if (pop) {
        pop.classList.add('is-open');
        this.isOpen = true;
        if (window.innerWidth > 640) {
          requestAnimationFrame(() => {
            const rect = pop.getBoundingClientRect();
            if (rect.left < 12) {
              const offset = 12 - rect.left;
              pop.style.transform = `translateX(${offset}px) translateY(0)`;
            } else if (rect.right > window.innerWidth - 12) {
              const offset = (window.innerWidth - 12) - rect.right;
              pop.style.transform = `translateX(${offset}px) translateY(0)`;
            }
          });
        }
      }
    }

    closePopover() {
      const pop = this.wrapper.querySelector('.edge-ping-popover');
      if (pop) {
        pop.classList.remove('is-open');
        this.isOpen = false;
        pop.style.transform = '';
      }
    }

    destroy() {
      this.manager.instances.delete(this);
      if (this.wrapper && this.wrapper.parentNode) {
        this.wrapper.parentNode.removeChild(this.wrapper);
      }
    }
  }

  // 挂载全局对象并自动扫描
  const manager = new NetworkPingManager();
  window.NetworkPing = manager;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      manager.autoScan();
    });
  } else {
    // 延迟 50ms 确保动态生成的 DOM 就绪
    setTimeout(() => {
      manager.autoScan();
    }, 50);
  }

})(window, document);
