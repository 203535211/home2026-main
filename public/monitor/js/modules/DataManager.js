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
        this._inflightPromise = null;
        this._retryTimer = null;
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
        if (this.isFetching && this._inflightPromise) return this._inflightPromise;
        if (this._retryTimer) {
            clearTimeout(this._retryTimer);
            this._retryTimer = null;
        }
        this.isFetching = true;

        this._inflightPromise = (async () => {
            try {
                const response = await fetch('/api/stats');
                if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
                
                const result = await response.json();
                if (result.success) {
                    const newData = (Array.isArray(result.data) ? result.data : []).map(acc => {
                        const pct = Number(acc.quotaPercent);
                        return {
                            ...acc,
                            error: acc.error || null,
                            quotaPercent: Number.isFinite(pct) ? pct : 0,
                            totalRequests: Number(acc.totalRequests) || 0,
                            dailyQuota: Number(acc.dailyQuota) || 100000,
                            remainingQuota: Number.isFinite(Number(acc.remainingQuota)) ? Number(acc.remainingQuota) : 0,
                            workersRequests: Number(acc.workersRequests) || 0,
                            pagesRequests: Number(acc.pagesRequests) || 0
                        };
                    });
                    
                    // 检测数据是否有变动
                    const hasChanged = JSON.stringify(newData) !== JSON.stringify(this.data);
                    
                    this.data = newData;
                    this.saveCache(newData);
                    this.failCount = 0;
                    this.retryDelay = 2000; // 重置重试延迟
                    this.notify(hasChanged);
                    return { success: true };
                } else {
                    throw new Error(result.message || '获取统计失败');
                }
            } catch (error) {
                console.error('DataManager Fetch Error:', error);
                this.failCount++;
                
                // 智能重试逻辑：指数退避
                const nextRetry = Math.min(this.retryDelay * Math.pow(2, this.failCount - 1), 30000);
                console.log(`Retrying in ${nextRetry/1000}s...`);
                this._retryTimer = setTimeout(() => {
                    this._retryTimer = null;
                    this.fetchData();
                }, nextRetry);
                
                return { success: false, error: error.message };
            } finally {
                this.isFetching = false;
                this._inflightPromise = null;
            }
        })();

        return this._inflightPromise;
    }
}
