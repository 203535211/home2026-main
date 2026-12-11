// XSS 防护：账号名来自服务端环境配置，拼入 innerHTML 前必须转义
function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
}

export class ACGMode {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.grid = document.getElementById('phantomContainer');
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
            card.className = 'phantom-card';
            card.innerHTML = `
                <div class="phantom-card-inner">
                    <div class="phantom-acc-name">${escapeHtml(acc.name)}</div>
                    <div class="phantom-stat-row"><span class="phantom-label">Workers 请求</span><span class="phantom-value">${(acc.workersRequests||0).toLocaleString()}</span></div>
                    <div class="phantom-stat-row"><span class="phantom-label">Pages 请求</span><span class="phantom-value">${(acc.pagesRequests||0).toLocaleString()}</span></div>
                    <div class="phantom-progress-section">
                        <div class="phantom-progress-info"><span>日配额使用率</span><span>${pct}%</span></div>
                        <div class="phantom-bar-bg"><div class="phantom-bar-fill" style="width: ${barWidth}%"></div></div>
                    </div>
                    <div class="phantom-footer-stats"><span>已用: ${(acc.totalRequests||0).toLocaleString()}</span><span>剩余: ${(acc.remainingQuota||0).toLocaleString()}</span></div>
                </div>`;
            this.grid.appendChild(card);
        });
    }
}
