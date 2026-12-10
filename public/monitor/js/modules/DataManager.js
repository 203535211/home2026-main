/**
 * DataManager 模块 (v12.49 进阶版)
 * 负责数据获取、本地缓存、智能重试以及变动检测
 */
export class DataManager {
    constructor() {
        this.cacheKey = 'cf_monitor_cache';
        this.data = this.loadCache();
        this.subscribers = [];
        this.failCount = 0;
        this.retryDelay = 2000; // 初始重试延迟 2s
        this.isFetching = false;
    }

    loadCache() {
        try {
            const cached = localStorage.getItem(this.cacheKey);
            return cached ? JSON.parse(cached) : [];
        } catch (e) {
            return [];
        }
    }

    saveCache(data) {
        try {
            localStorage.setItem(this.cacheKey, JSON.stringify(data));
        } catch (e) {}
    }

    subscribe(callback) {
        this.subscribers.push(callback);
        if (this.data.length > 0) {
            callback(this.data, false); // 初始加载不触发闪烁
        }
    }

    notify(isUpdated = false) {
        this.subscribers.forEach(callback => callback(this.data, isUpdated));
    }

    async fetchData() {
        if (this.isFetching) return;
        this.isFetching = true;

        try {
            const response = await fetch('/api/stats');
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            
            const result = await response.json();
            if (result.success) {
                const newData = result.data.map(acc => ({
                    ...acc,
                    quotaPercent: acc.quotaPercent || 0,
                    totalRequests: acc.totalRequests || 0,
                    dailyQuota: acc.dailyQuota || 100000,
                    remainingQuota: acc.remainingQuota || 0,
                    workersRequests: acc.workersRequests || 0,
                    pagesRequests: acc.pagesRequests || 0
                }));
                
                // 检测数据是否有变动
                const hasChanged = JSON.stringify(newData) !== JSON.stringify(this.data);
                
                this.data = newData;
                this.saveCache(newData);
                this.failCount = 0;
                this.retryDelay = 2000; // 重置重试延迟
                this.notify(hasChanged);
                this.isFetching = false;
                return { success: true };
            } else {
                throw new Error(result.message);
            }
        } catch (error) {
            console.error('DataManager Fetch Error:', error);
            this.failCount++;
            this.isFetching = false;
            
            // 智能重试逻辑：指数退避
            const nextRetry = Math.min(this.retryDelay * Math.pow(2, this.failCount - 1), 30000);
            console.log(`Retrying in ${nextRetry/1000}s...`);
            setTimeout(() => this.fetchData(), nextRetry);
            
            return { success: false, error: error.message };
        }
    }
}
