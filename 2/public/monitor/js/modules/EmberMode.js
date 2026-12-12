// XSS 防护：账号名来自服务端环境配置，拼入 innerHTML 前必须转义
function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
}

export class EmberMode {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.grid = document.getElementById('emberGrid');
        this.data = [];
    }
    setData(data) { this.data = data; this.render(); }
    show() { this.container.classList.remove('hidden'); this.render(); }
    hide() { this.container.classList.add('hidden'); }
    render() {
        if (!this.container || this.container.classList.contains('hidden')) return;
        this.grid.innerHTML = '';
        this.data.forEach(acc => {
            const pct = Number(acc.quotaPercent) || 0;
            const barWidth = Math.min(100, Math.max(0, pct));
            const card = document.createElement('div');
            card.className = 'ember-card';
            card.innerHTML = `
                <h3>${escapeHtml(acc.name)}</h3>
                <div class="ember-row"><span class="ember-label">Workers 请求</span><span class="ember-value">${(acc.workersRequests||0).toLocaleString()}</span></div>
                <div class="ember-row"><span class="ember-label">Pages 请求</span><span class="ember-value">${(acc.pagesRequests||0).toLocaleString()}</span></div>
                <div class="ember-row"><span class="ember-label">日配额使用率</span><span class="ember-value">${pct}%</span></div>
                <div class="ember-progress"><div class="ember-progress-bar" style="width: ${barWidth}%"></div></div>
                <div class="ember-row" style="margin-top:10px; font-size:0.8rem; opacity:0.7;">
                    <span>已用: ${(acc.totalRequests||0).toLocaleString()}</span>
                    <span>剩余: ${(acc.remainingQuota||0).toLocaleString()}</span>
                </div>`;
            this.grid.appendChild(card);
        });
    }
}
