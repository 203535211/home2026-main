export class ReactorMode {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.canvas = document.getElementById('reactorCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.data = [];
        this.frame = 0;
    }
    setData(data) { this.data = data; }
    show() { this.container.classList.remove('hidden'); }
    hide() { this.container.classList.add('hidden'); }
    update() {
        if (!this.container || this.container.classList.contains('hidden')) return;
        const { canvas, ctx } = this;
        canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight;
        const cx = canvas.width / 2, cy = canvas.height / 2;
        const baseRadius = Math.min(cx, cy) * 0.6;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        this.frame++;

        const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, baseRadius * 1.5);
        gradient.addColorStop(0, 'rgba(0, 255, 255, 0.05)'); gradient.addColorStop(1, 'transparent');
        ctx.fillStyle = gradient; ctx.fillRect(0, 0, canvas.width, canvas.height);

        for (let i = 0; i < 3; i++) {
            ctx.beginPath(); ctx.strokeStyle = i === 0 ? '#00ffff' : (i === 1 ? '#a855f7' : '#00ff88');
            ctx.lineWidth = 2; ctx.setLineDash([20, 30]); ctx.lineDashOffset = (i % 2 === 0 ? 1 : -1) * this.frame * (0.5 + i * 0.2);
            ctx.arc(cx, cy, baseRadius - i * 15, 0, Math.PI * 2); ctx.stroke();
        }

        ctx.beginPath(); ctx.fillStyle = `rgba(0, 255, 255, ${0.3 + Math.sin(this.frame * 0.05) * 0.1})`;
        ctx.arc(cx, cy, 30 + Math.sin(this.frame * 0.1) * 5, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 20; ctx.shadowColor = '#00ffff'; ctx.stroke(); ctx.shadowBlur = 0;

        if (this.data.length > 0) {
            this.data.forEach((acc, i) => {
                const angle = (this.frame * 0.01) + (i * (Math.PI * 2 / this.data.length));
                const orbitRadius = baseRadius + 40 + Math.sin(this.frame * 0.02 + i) * 10;
                const px = cx + Math.cos(angle) * orbitRadius, py = cy + Math.sin(angle) * orbitRadius;
                ctx.beginPath(); ctx.strokeStyle = 'rgba(0, 255, 255, 0.1)'; ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke();
                const pSize = 5 + (acc.quotaPercent || 0) / 10;
                ctx.beginPath(); ctx.fillStyle = acc.quotaPercent > 80 ? '#ff4444' : '#00ffff';
                ctx.arc(px, py, pSize, 0, Math.PI * 2); ctx.fill();
            });
            const activeAcc = this.data[Math.floor((this.frame / 100) % this.data.length)];
            document.getElementById('reactorName').innerText = activeAcc.name;
            document.getElementById('reactorStats').innerText = `USAGE: ${activeAcc.quotaPercent}% | REQ: ${(activeAcc.totalRequests||0).toLocaleString()}`;
        }
    }
}
