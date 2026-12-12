export class ModeManager {
    constructor() {
        this.modes = {};
        this.currentMode = null;
        this.data = [];
        this.isPageVisible = true;
        
        this.modeConfig = {
            'list': { name: '列表模式', title: 'CLOUDFLARE 监控', subtitle: '多账号 列表模式' },
            '3d': { name: '3D 轮播模式', title: 'CLOUDFLARE 监控', subtitle: '多账号 3D 轮播模式' },
            'reactor': { name: '核心反应堆模式', title: 'CLOUDFLARE 监控', subtitle: '多账号 反应堆模式' },
            'plasma': { name: '等离子流模式', title: 'CLOUDFLARE 监控', subtitle: '多账号 等离子流模式' },
            'acg': { name: '梦幻模式', title: 'CLOUDFLARE 监控', subtitle: '溢彩卡牌 梦幻模式' },
            'ember': { name: 'Circuit Ember', title: 'CLOUDFLARE 监控', subtitle: '电路模式 Circuit Ember' }
        };

        this.initVisibilityListener();
        this.startMainLoop();
    }

    registerMode(name, instance) {
        this.modes[name] = instance;
    }

    switchMode(modeName) {
        if (this.currentMode === modeName) return;

        // 隐藏旧模式
        if (this.currentMode && this.modes[this.currentMode]) {
            this.modes[this.currentMode].hide();
        }

        this.currentMode = modeName;
        
        // 更新标题和子标题
        const config = this.modeConfig[modeName];
        if (config) {
            const titleEl = document.querySelector('.header h1');
            const subtitleEl = document.getElementById('modeText');
            const countdownBar = document.querySelector('.countdown-bar');
            
            if (titleEl) titleEl.innerText = config.title;
            if (subtitleEl) subtitleEl.innerText = config.subtitle;
            
            // 倒计时显示逻辑：仅列表模式显示，其余隐藏
            if (countdownBar) {
                if (modeName === 'list') {
                    countdownBar.classList.remove('hidden');
                } else {
                    countdownBar.classList.add('hidden');
                }
            }
            
            // 特殊处理 ACG 模式的标题显示
            const header = document.querySelector('.header');
            if (modeName === 'acg') {
                if (header) header.classList.add('hidden');
            } else {
                if (header) header.classList.remove('hidden');
            }
        }

        // 显示新模式并同步数据
        const modeInstance = this.modes[modeName];
        if (modeInstance) {
            modeInstance.setData(this.data);
            modeInstance.show();
        }
    }

    updateData(data) {
        this.data = data;
        if (this.currentMode && this.modes[this.currentMode]) {
            this.modes[this.currentMode].setData(data);
        }
    }

    initVisibilityListener() {
        document.addEventListener('visibilitychange', () => {
            this.isPageVisible = !document.hidden;
        });
    }

    startMainLoop() {
        const loop = () => {
            if (this.isPageVisible) {
                // 背景粒子始终运行
                if (this.modes['background']) this.modes['background'].update();
                
                // 仅当前激活模式运行动画，节省性能
                const currentModeInstance = this.modes[this.currentMode];
                if (currentModeInstance && currentModeInstance.update) {
                    currentModeInstance.update();
                }
            }
            requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
    }
}
