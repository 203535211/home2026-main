// XSS 防护：账号名来自服务端环境配置，拼入 innerHTML 前必须转义
function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
}

export class ThreeDMode {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.track = document.getElementById('carouselTrack');
        this.indicators = document.getElementById('threeDIndicators');
        this.data = [];
        this.carouselIdx = 0;
        this.startX = 0;
        this.isMoving = false;
        this.initTouchEvents();
    }
    setData(data) { this.data = data; this.render(); }
    show() { 
        this.container.classList.remove('hidden'); 
        this.isActive = true;
        this.render(); 
    }
    hide() { 
        this.container.classList.add('hidden'); 
        this.isActive = false;
    }
    
    initTouchEvents() {
        this.container.addEventListener('touchstart', e => {
            this.startX = e.touches[0].clientX;
            this.isMoving = true;
        }, { passive: true });

        this.container.addEventListener('touchmove', e => {
            if (!this.isMoving) return;
            const diff = this.startX - e.touches[0].clientX;
            if (Math.abs(diff) > 50) {
                if (diff > 0) this.next();
                else this.prev();
                this.isMoving = false;
            }
        }, { passive: true });

        this.container.addEventListener('touchend', () => {
            this.isMoving = false;
        });
    }

    next() {
        if (this.data.length === 0) return;
        this.carouselIdx = (this.carouselIdx + 1) % this.data.length;
        this.updateView();
    }

    prev() {
        if (this.data.length === 0) return;
        this.carouselIdx = (this.carouselIdx - 1 + this.data.length) % this.data.length;
        this.updateView();
    }

    render() {
        if (!this.container || this.container.classList.contains('hidden')) return;
        this.track.innerHTML = '';
        this.indicators.innerHTML = '';
        this.data.forEach((acc, i) => {
            const pct = Number(acc.quotaPercent) || 0;
            const barWidth = Math.min(100, Math.max(0, pct));
            const slide = document.createElement('div');
            slide.className = `carousel-slide ${i === this.carouselIdx ? 'active' : ''}`;
            slide.innerHTML = `
                <div class="card">
                    <div class="account-name">${escapeHtml(acc.name)}</div>
                    <div class="stat-item"><span class="stat-label">⚡ WORKERS 请求</span><span class="stat-value">${(acc.workersRequests||0).toLocaleString()}</span></div>
                    <div class="stat-item"><span class="stat-label">📄 PAGES 请求</span><span class="stat-value">${(acc.pagesRequests||0).toLocaleString()}</span></div>
                    <div class="progress-section">
                        <div class="progress-header"><span>📊 日配额使用率</span><span>${pct}%</span></div>
                        <div class="progress-bar"><div class="progress-fill" style="width: ${barWidth}%"></div></div>
                        <div class="progress-footer"><span>已用: ${(acc.totalRequests||0).toLocaleString()}</span><span>剩余: ${(acc.remainingQuota||0).toLocaleString()}</span></div>
                    </div>
                    <div class="card-timer"><div class="card-timer-label">距离下次重置</div><div class="card-timer-val timer-sync">00:00:00</div></div>
                </div>`;
            this.track.appendChild(slide);
            const dot = document.createElement('div');
            dot.className = `indicator ${i === this.carouselIdx ? 'active' : ''}`;
            dot.onclick = (e) => { e.stopPropagation(); this.carouselIdx = i; this.updateView(); };
            this.indicators.appendChild(dot);
        });
        this.updateView();
    }

    updateView() {
        const slides = this.track.querySelectorAll('.carousel-slide');
        if (slides.length === 0) return;
        slides.forEach((s, i) => {
            s.className = 'carousel-slide';
            if (i === this.carouselIdx) s.classList.add('active');
            else if (i === (this.carouselIdx - 1 + slides.length) % slides.length) s.classList.add('prev');
            else if (i === (this.carouselIdx + 1) % slides.length) s.classList.add('next');
        });
        const dots = this.indicators.querySelectorAll('.indicator');
        dots.forEach((d, i) => d.classList.toggle('active', i === this.carouselIdx));
    }
}
