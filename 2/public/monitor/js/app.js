import { DataManager } from './modules/DataManager.js';
import { ModeManager } from './modules/ModeManager.js';
import { BackgroundParticles } from './modules/BackgroundParticles.js';
import { ListMode } from './modules/ListMode.js';
import { ThreeDMode } from './modules/ThreeDMode.js';
import { ReactorMode } from './modules/ReactorMode.js';
import { PlasmaMode } from './modules/PlasmaMode.js';
import { ACGMode } from './modules/ACGMode.js';
import { EmberMode } from './modules/EmberMode.js';

class App {
    constructor() {
        this.dataManager = new DataManager();
        this.modeManager = new ModeManager();
        this.fps = 0;
        this.frameCount = 0;
        this.lastFpsUpdate = performance.now();
        this.init();
    }

    async init() {
        this.modeManager.registerMode('background', new BackgroundParticles());
        this.modeManager.registerMode('list', new ListMode('listView'));
        this.modeManager.registerMode('3d', new ThreeDMode('threeDView'));
        this.modeManager.registerMode('reactor', new ReactorMode('reactorView'));
        this.modeManager.registerMode('plasma', new PlasmaMode('plasmaView'));
        this.modeManager.registerMode('acg', new ACGMode('acgView'));
        this.modeManager.registerMode('ember', new EmberMode('emberView'));

        this.dataManager.subscribe((data, isUpdated) => {
            this.modeManager.updateData(data);
            this.updateTheme(data);
            this.updateStatus('normal', '系统正常');
            document.getElementById('lastUpdate').innerText = `最后更新: ${new Date().toLocaleTimeString()}`;
            
            if (isUpdated) {
                const mainLayout = document.getElementById('mainLayout');
                mainLayout.classList.add('data-update-flash');
                setTimeout(() => mainLayout.classList.remove('data-update-flash'), 1000);
            }
        });

        this.refreshData();
        setInterval(() => this.refreshData(), 30000);
        this.startGlobalTimer();
        this.initInteractions();
        this.startPerfMonitor();
        
        await this.modeManager.switchMode('list');
    }

    updateTheme(data) {
        if (!data || data.length === 0) return;
        
        let maxUsage = 0;
        data.forEach(acc => {
            const pct = Number(acc.quotaPercent) || 0;
            if (pct > maxUsage) maxUsage = pct;
        });

        const body = document.body;
        body.classList.remove('theme-normal', 'theme-warning', 'theme-danger');

        if (maxUsage >= 95) {
            body.classList.add('theme-danger');
        } else if (maxUsage >= 80) {
            body.classList.add('theme-warning');
        } else {
            body.classList.add('theme-normal');
        }
    }

    async refreshData() {
        const start = performance.now();
        const result = await this.dataManager.fetchData();
        const end = performance.now();
        
        // 更新延迟显示
        const latency = Math.round(end - start);
        const latencyEl = document.getElementById('latencyDisplay');
        if (latencyEl) latencyEl.innerText = `LAT: ${latency}ms`;

        if (!result || !result.success) {
            this.updateStatus('error', `系统异常: ${(result && result.error) || '未知错误'}`);
            document.body.classList.add('theme-danger');
        }
    }

    updateStatus(type, msg) {
        const light = document.getElementById('statusLight');
        if (light) light.className = `status-light status-${type}`;
        const text = document.getElementById('statusText');
        if (text) text.innerText = msg;
    }

    startPerfMonitor() {
        const update = () => {
            this.frameCount++;
            const now = performance.now();
            if (now - this.lastFpsUpdate >= 1000) {
                this.fps = this.frameCount;
                this.frameCount = 0;
                this.lastFpsUpdate = now;
                const fpsEl = document.getElementById('fpsDisplay');
                if (fpsEl) fpsEl.innerText = `FPS: ${this.fps}`;
            }
            requestAnimationFrame(update);
        };
        requestAnimationFrame(update);
    }

    startGlobalTimer() {
        setInterval(() => {
            const now = new Date();
            const target = new Date();
            target.setHours(8, 0, 0, 0);
            if (now > target) target.setDate(target.getDate() + 1);
            const diff = target - now;
            const h = Math.floor(diff/3600000).toString().padStart(2,'0');
            const m = Math.floor((diff%3600000)/60000).toString().padStart(2,'0');
            const s = Math.floor((diff%60000)/1000).toString().padStart(2,'0');
            const timeStr = `${h}:${m}:${s}`;
            document.getElementById('timerDisplay').innerText = timeStr;
            document.querySelectorAll('.timer-sync').forEach(el => el.innerText = timeStr);
        }, 1000);
    }

    initInteractions() {
        const btn = document.getElementById('dragBtn');
        if (!btn) return;
        let isDragging = false, startX, startY, xOffset = 0, yOffset = 0, hasMoved = false;

        btn.addEventListener('mousedown', e => { isDragging = true; hasMoved = false; startX = e.clientX - xOffset; startY = e.clientY - yOffset; });
        window.addEventListener('mousemove', e => { if (!isDragging) return; hasMoved = true; xOffset = e.clientX - startX; yOffset = e.clientY - startY; btn.style.transform = `translate3d(${xOffset}px, ${yOffset}px, 0)`; });
        window.addEventListener('mouseup', () => { isDragging = false; });

        btn.addEventListener('click', () => {
            if (hasMoved && (Math.abs(xOffset) > 5 || Math.abs(yOffset) > 5)) return;
            const modes = ['list', '3d', 'reactor', 'plasma', 'acg', 'ember'];
            const currentIdx = modes.indexOf(this.modeManager.currentMode);
            const nextIdx = (currentIdx + 1) % modes.length;
            this.modeManager.switchMode(modes[nextIdx]);
        });

        window.addEventListener('resize', () => {
            const bg = this.modeManager.modes['background']; if (bg) bg.init();
            const plasma = this.modeManager.modes['plasma']; if (plasma && plasma.initBubbles) plasma.initBubbles();
        });
    }
}

document.addEventListener('DOMContentLoaded', () => { new App(); });
