// XSS 防护：账号名来自服务端环境配置，拼入 innerHTML 前必须转义
function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
}

export class PlasmaMode {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.canvas = document.getElementById('plasmaCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.bubbleContainer = document.getElementById('plasmaContainer');
        this.data = [];
        this.bubbles = [];
        this.frame = 0;
        this.initInteractions();
    }
    setData(data) { this.data = data; this.initBubbles(); }
    show() { this.container.classList.remove('hidden'); this.initBubbles(); }
    hide() { this.container.classList.add('hidden'); }
    initBubbles() {
        if (!this.canvas) return;
        this.canvas.width = window.innerWidth; this.canvas.height = window.innerHeight;
        this.bubbles = this.data.map((acc, i) => {
            const pct = Number(acc.quotaPercent) || 0;
            const radius = 60 + ((Number(acc.dailyQuota) || 100000) / 100000) * 20;
            return { id: i, name: acc.name, percent: pct, x: Math.random() * (this.canvas.width - radius * 2) + radius, y: Math.random() * (this.canvas.height - radius * 2) + radius, vx: (Math.random() - 0.5) * 1, vy: (Math.random() - 0.5) * 1, radius: radius, color: this.getPlasmaColor(pct) };
        });
        this.renderBubbles();
    }
    getPlasmaColor(percent) {
        if (percent < 10) return 'rgba(0, 255, 200, 0.6)';
        if (percent < 30) return 'rgba(0, 150, 255, 0.6)';
        if (percent < 60) return 'rgba(168, 85, 247, 0.6)';
        return 'rgba(255, 68, 68, 0.6)';
    }
    renderBubbles() {
        this.bubbleContainer.innerHTML = '';
        this.bubbles.forEach(b => {
            const el = document.createElement('div');
            el.className = `plasma-bubble ${b.percent > 60 ? 'bubble-unstable' : ''}`;
            el.id = `bubble-${b.id}`; el.style.width = el.style.height = `${b.radius * 2}px`;
            el.style.background = b.color; el.style.boxShadow = `0 0 30px ${b.color.replace('0.6', '0.3')}`;
            el.innerHTML = `<div class="bubble-name">${escapeHtml(b.name)}</div><div class="bubble-percent">${b.percent}%</div>`;
            this.bubbleContainer.appendChild(el);
        });
    }
    update() {
        if (!this.canvas || this.container.classList.contains('hidden')) return;
        this.frame++;
        const { canvas, ctx } = this;
        const time = this.frame * 0.01;
        const gradient = ctx.createRadialGradient(canvas.width/2 + Math.sin(time)*100, canvas.height/2 + Math.cos(time*0.8)*100, 0, canvas.width/2, canvas.height/2, canvas.width);
        gradient.addColorStop(0, '#001a33'); gradient.addColorStop(0.5, '#0d001a'); gradient.addColorStop(1, '#000');
        ctx.fillStyle = gradient; ctx.fillRect(0, 0, canvas.width, canvas.height);
        this.bubbles.forEach(b => {
            b.x += b.vx; b.y += b.vy;
            if (b.x - b.radius < 0 || b.x + b.radius > canvas.width) b.vx *= -1;
            if (b.y - b.radius < 0 || b.y + b.radius > canvas.height - 60) b.vy *= -1;
            const el = document.getElementById(`bubble-${b.id}`);
            if (el) el.style.transform = `translate3d(${b.x - b.radius}px, ${b.y - b.radius}px, 0)`;
        });
    }
    initInteractions() {
        this.bubbleContainer.addEventListener('click', (e) => {
            if (this.container.classList.contains('hidden')) return;
            const ripple = document.createElement('div');
            ripple.className = 'ripple';
            ripple.style.left = `${e.clientX - 25}px`;
            ripple.style.top = `${e.clientY - 25}px`;
            ripple.style.width = '50px'; ripple.style.height = '50px';
            this.bubbleContainer.appendChild(ripple);
            setTimeout(() => ripple.remove(), 800);
            this.bubbles.forEach(b => {
                const dx = b.x - e.clientX, dy = b.y - e.clientY;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 200) {
                    const force = (200 - dist) / 20;
                    const angle = Math.atan2(dy, dx);
                    b.vx += Math.cos(angle) * force; b.vy += Math.sin(angle) * force;
                }
            });
        });
    }
}
