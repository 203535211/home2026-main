// XSS 防护：账号名来自服务端环境配置，拼入 innerHTML 前必须转义
function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
}

export class ListMode {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.data = [];
    }
    setData(data) { this.data = data; this.render(); }
    show() { this.container.classList.remove('hidden'); this.render(); }
    hide() { this.container.classList.add('hidden'); }
    render() {
        if (!this.container || this.container.classList.contains('hidden')) return;
        this.container.innerHTML = '';
        this.data.forEach(acc => {
            const pct = Number(acc.quotaPercent) || 0;
            const barWidth = Math.min(100, Math.max(0, pct));
            const card = document.createElement('div');
            card.className = 'card';
            card.innerHTML = `
                <div class="account-name">${escapeHtml(acc.name)}</div>
                ${acc.error ? `<div class="stat-item"><span class="stat-label">状态</span><span class="stat-value">${escapeHtml(acc.error)}</span></div>` : `
                <div class="stat-item"><span class="stat-label">⚡ WORKERS 请求</span><span class="stat-value">${(acc.workersRequests||0).toLocaleString()}</span></div>
                <div class="stat-item"><span class="stat-label">📄 PAGES 请求</span><span class="stat-value">${(acc.pagesRequests||0).toLocaleString()}</span></div>
                <div class="progress-section">
                    <div class="progress-header"><span>📊 日配额使用率</span><span>${pct}%</span></div>
                    <div class="progress-bar"><div class="progress-fill" style="width: ${barWidth}%"></div></div>
                    <div class="progress-footer"><span>已用: ${(acc.totalRequests||0).toLocaleString()}</span><span>剩余: ${(acc.remainingQuota||0).toLocaleString()}</span></div>
                </div>`}`;
            this.container.appendChild(card);
        });
    }
}
