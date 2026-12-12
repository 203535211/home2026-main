import { API_ENDPOINT, CACHE_DURATION } from './config.js';
import { getStoredAuthCode, initializeAuth } from './auth.js';

const copyPopup = document.getElementById('copyPopup');

// ==================== 工具函数 ====================
// XSS 防护：后端返回的账号字段拼入 innerHTML 前必须转义（含 data-* 属性）
function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
}
function updateProgress(statusTextElement, text) {
    if (statusTextElement) {
        statusTextElement.innerHTML = `${escapeHtml(text)}<div class="processing-animation"><div class="processing-dot"></div><div class="processing-dot"></div><div class="processing-dot"></div></div>`;
    }
}

/**
 * 格式化剩余时间
 * @param {number} ms 剩余毫秒数
 * @returns {string} 格式化后的时间字符串
 */
function formatRemainingTime(ms) {
    if (ms <= 0) return '0秒';
    
    const seconds = Math.floor((ms / 1000) % 60);
    const minutes = Math.floor((ms / (1000 * 60)) % 60);
    const hours = Math.floor(ms / (1000 * 60 * 60));
    
    let result = '';
    if (hours > 0) {
        result += `${hours}小时`;
        if (minutes > 0) result += `${minutes}分钟`;
    } else if (minutes > 0) {
        result += `${minutes}分钟`;
        if (seconds > 0) result += `${seconds}秒`;
    } else {
        result += `${seconds}秒`;
    }
    
    return result;
}

// ==================== 数据获取和渲染 ====================

function renderAccountsList(allAccounts, cacheTimestamp = null) {
    const statusMessageElement = document.getElementById('internetStatusMessage');
    const statusTextElement = document.getElementById('statusText');
    const resultsTableContainerElement = document.getElementById('internetResultsTableContainer');
    const accountsTableBodyElement = document.getElementById('internetAccountsTableBody');
    const cardContainerElement = document.getElementById('internetAccountsCardContainer');

    if (allAccounts && allAccounts.length > 0) {
        statusMessageElement.className = 'text-sm sm:text-base font-bold text-green-600 mb-4 flex items-center justify-center bg-gradient-to-r from-green-100 to-blue-100 p-3 sm:p-4 rounded-xl shadow-lg';
        
        let cacheTip = '';
        if (cacheTimestamp) {
            const remainingMs = CACHE_DURATION - (Date.now() - cacheTimestamp);
            cacheTip = ` (缓存将在 ${formatRemainingTime(remainingMs)} 后过期)`;
        }

        if (statusTextElement) {
            statusTextElement.textContent = `✅ 查询成功！已获取 ${allAccounts.length} 个账号${cacheTip}`;
        }
        const spinner = statusMessageElement.querySelector('.animate-spin');
        if (spinner) spinner.remove();
        
        resultsTableContainerElement.classList.remove('hidden');
        updateTableBatch(accountsTableBodyElement, cardContainerElement, allAccounts);
        
        setTimeout(() => {
            statusMessageElement.style.display = 'none';
        }, 15000);
    } else {
        statusMessageElement.className = 'text-sm sm:text-base font-bold text-red-600 mb-4 flex items-center justify-center bg-gradient-to-r from-red-100 to-orange-100 p-3 sm:p-4 rounded-xl shadow-lg';
        if (statusTextElement) {
            statusTextElement.textContent = `❌ 未能获取到账号数据，请检查授权码或稍后再试。`;
        }
        resultsTableContainerElement.classList.add('hidden');
    }
}

export async function fetchAndRenderInternetAccounts(forceRefresh = false) {
    const statusMessageElement = document.getElementById('internetStatusMessage');
    const statusTextElement = document.getElementById('statusText');
    const accountsTableBodyElement = document.getElementById('internetAccountsTableBody');
    const cardContainerElement = document.getElementById('internetAccountsCardContainer');

    // 1. 检查本地缓存
    const cachedData = localStorage.getItem('apple_id_cache');
    if (!forceRefresh && cachedData) {
        try {
            const { accounts, timestamp } = JSON.parse(cachedData);
            if (Date.now() - timestamp < CACHE_DURATION) {
                renderAccountsList(accounts, timestamp);
                return;
            }
        } catch (e) {
            localStorage.removeItem('apple_id_cache');
        }
    }

    // 2. 确认获取
    const confirmResult = await Swal.fire({
        title: '获取账号确认',
        text: forceRefresh ? '是否立即刷新并获取最新账号？' : '是否获取最新账号？',
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: '确定获取',
        cancelButtonText: '暂不获取',
        confirmButtonColor: '#1677ff'
    });

    if (!confirmResult.isConfirmed) {
        if (cachedData) {
            try {
                renderAccountsList(JSON.parse(cachedData).accounts);
            } catch (_) {
                localStorage.removeItem('apple_id_cache');
                statusMessageElement.style.display = 'none';
            }
        } else {
            statusMessageElement.style.display = 'none';
        }
        return;
    }

    // 3. 发起后端请求
    statusMessageElement.style.display = 'flex';
    updateProgress(statusTextElement, '正在通过云端安全获取账号...');
    showSkeletons();

    try {
        const authCode = getStoredAuthCode();
        const response = await fetch(API_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ authCode, refresh: forceRefresh })
        });

        if (response.status === 403) {
            localStorage.removeItem('authData');
            localStorage.removeItem('apple_id_cache');
            renderAccountsList([]);
            initializeAuth(startApp);
            return;
        }

        const data = await response.json();

        if (data.status && data.accounts) {
            localStorage.setItem('apple_id_cache', JSON.stringify({
                accounts: data.accounts,
                timestamp: Date.now()
            }));
            renderAccountsList(data.accounts);
        } else {
            throw new Error(data.message || '获取失败');
        }
    } catch (error) {
        console.error('Fetch error:', error);
        renderAccountsList([]);
    }
}

function showSkeletons() {
    const cardContainer = document.getElementById('internetAccountsCardContainer');
    const tableBody = document.getElementById('internetAccountsTableBody');
    let cardSkeletons = '';
    for (let i = 0; i < 2; i++) {
        cardSkeletons += `<div class="skeleton-card"><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-line"></div><div class="grid grid-cols-2 gap-2 mt-4"><div class="skeleton skeleton-btn"></div><div class="skeleton skeleton-btn"></div></div></div>`;
    }
    cardContainer.innerHTML = cardSkeletons;
    let tableSkeletons = '';
    for (let i = 0; i < 5; i++) {
        tableSkeletons += `<tr><td colspan="7" class="px-4 py-4"><div class="skeleton skeleton-line"></div></td></tr>`;
    }
    tableBody.innerHTML = tableSkeletons;
    document.getElementById('internetResultsTableContainer').classList.remove('hidden');
}

function updateTableBatch(tableBody, cardContainer, newAccounts, batchSize = 15) {
    tableBody.innerHTML = '';
    cardContainer.innerHTML = '';
    let index = 0;
    function renderNextBatch() {
        const endIndex = Math.min(index + batchSize, newAccounts.length);
        for (let i = index; i < endIndex; i++) {
            const account = newAccounts[i];
            let row = document.createElement('tr');
            row.className = 'hover:bg-gradient-to-r hover:from-blue-50 hover:to-purple-50 transition-all duration-300 border-b border-gray-100';
            const statusText = account.status ? '正常' : '异常';
            const statusClass = account.status ? 'text-green-600' : 'text-red-600';
            row.innerHTML = `
                <td class="px-4 py-4 whitespace-nowrap text-sm font-semibold text-gray-800">${escapeHtml(account.username)}</td>
                <td class="px-4 py-4 whitespace-nowrap text-sm text-gray-600 font-mono">${escapeHtml(account.password)}</td>
                <td class="px-4 py-4 whitespace-nowrap text-sm text-gray-600">${escapeHtml(account.region_display || '未知')}</td>
                <td class="px-4 py-4 whitespace-nowrap text-sm ${statusClass} font-semibold">${statusText}</td>
                <td class="px-4 py-4 whitespace-nowrap text-sm text-gray-500">${escapeHtml(account.last_check)}</td>
                <td class="px-4 py-4 whitespace-nowrap text-sm text-gray-500">${escapeHtml(account.frontend_remark)}</td>
                <td class="px-4 py-4 whitespace-nowrap text-sm text-gray-500 space-x-2">
                    <button class="copy-username-btn text-white font-bold py-2 px-3 rounded-lg transition-all duration-300 text-xs" data-username="${escapeHtml(account.username)}">复制账号</button>
                    <button class="copy-password-btn text-white font-bold py-2 px-3 rounded-lg transition-all duration-300 text-xs" data-password="${escapeHtml(account.password)}">复制密码</button>
                </td>`;
            tableBody.appendChild(row);

            const card = document.createElement('div');
            card.className = 'account-card';
            card.innerHTML = `
                <div class="account-card-header"><div class="account-card-title">${escapeHtml(account.username)}</div><span class="account-card-status ${account.status ? 'status-available' : 'status-unavailable'}">${statusText}</span></div>
                <div class="account-card-details">
                    <div class="detail-row"><span class="detail-label">密码：</span><span class="detail-value font-mono">${escapeHtml(account.password)}</span></div>
                    <div class="detail-row"><span class="detail-label">国区：</span><span class="detail-value">${escapeHtml(account.region_display || '未知')}</span></div>
                    <div class="detail-row"><span class="detail-label">检查时间：</span><span class="detail-value">${escapeHtml(account.last_check || '-')}</span></div>
                    <div class="detail-row"><span class="detail-label">备注：</span><span class="detail-value">${escapeHtml(account.frontend_remark || '-')}</span></div>
                </div>
                <div class="account-card-buttons mt-4">
                    <button class="copy-username-btn" data-username="${escapeHtml(account.username)}">复制账号</button>
                    <button class="copy-password-btn" data-password="${escapeHtml(account.password)}">复制密码</button>
                </div>`;
            cardContainer.appendChild(card);
        }
        index = endIndex;
        if (index < newAccounts.length) requestAnimationFrame(renderNextBatch);
        else addCopyButtonListeners();
    }
    renderNextBatch();
}

let copyListenersBound = false;

function addCopyButtonListeners() {
    if (copyListenersBound) return;
    copyListenersBound = true;
    const root = document;
    root.addEventListener('click', async (ev) => {
        const btn = ev.target.closest('.copy-username-btn, .copy-password-btn, .btn-copy');
        if (!btn || btn.closest('.swal2-container')) return;
        ev.preventDefault();
        ev.stopPropagation();
        const ok = await ensureCopyStepsDone();
        if (!ok) return;
        const text = btn.dataset.username || btn.dataset.password || btn.dataset.text || '';
        if (!text) return;
        await copyAndToast(text);
    }, { passive: false });
}

async function copyAndToast(text) {
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
        } else {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
        }
        await Swal.fire({ 
            icon: 'success', 
            title: '正确', 
            text: '已复制成功', 
            confirmButtonText: 'OK',
            timer: 3000,
            timerProgressBar: true
        });
    } catch (e) {
        await Swal.fire({ icon: 'error', title: '复制失败', text: '请手动复制', confirmButtonText: '好的' });
    }
}

async function ensureCopyStepsDone() {
    const copyStepsDone = localStorage.getItem('copy_steps_done');
    if (copyStepsDone === '1') {
        return true;
    }

    // Step 1：选择正确的登录入口
    while (true) {
        const step1Passed = await new Promise((resolve) => {
            Swal.fire({
                title: '<span style="color:#d33;font-weight:700">新手登录教程第一步</span>',
                html: `
                    <div style="font-size:14px;margin-bottom:16px;">共享账号在哪里登录是安全的？</div>
                    <div style="display:flex;gap:40px;justify-content:center;align-items:center;flex-wrap:wrap;">
                        <div id="opt-app" style="cursor:pointer;text-align:center">
                            <img src="images/01a.png" width="80" height="80" alt="App Store"><div>App Store</div>
                        </div>
                        <div id="opt-settings" style="cursor:pointer;text-align:center">
                            <img src="images/01b.png" width="80" height="80" alt="设置"><div>设置</div>
                        </div>
                    </div>
                `,
                showConfirmButton: false,
                allowOutsideClick: false,
                width: '90%',
                maxWidth: '520px',
                didOpen: () => {
                    const $ = (s) => Swal.getPopup().querySelector(s);
                    $('#opt-app').addEventListener('click', () => { Swal.close(); resolve(true); });
                    $('#opt-settings').addEventListener('click', async () => {
                        await Swal.fire({
                            icon: 'error',
                            title: '<span style="color:#d33;font-weight:700">危险警告！</span>',
                            html: '共享账号不要在 <b>设置</b> 中登录！<br>会被其他用户远程锁机！',
                            confirmButtonText: '好的',
                            width: '90%',
                            maxWidth: '520px'
                        });
                        resolve(false);
                    });
                }
            });
        });
        if (step1Passed) break;
    }

    // Step 2：必须点"其他选项"
    await new Promise((resolve) => {
        Swal.fire({
            title: '<span style="color:#d33;font-weight:700">新手登录教程第二步</span>',
            html: `
                <div style="font-size:14px;margin-bottom:12px;">登录账号时弹出 <b>Apple ID 安全</b> 提示，点哪里？</div>
                <img src="images/02.png" alt="Apple ID 安全" style="width:100%;border-radius:8px;margin-bottom:12px;">
                <button id="btn-continue" class="swal2-styled" style="width:100%;padding:10px 0;">继 续</button>
                <a id="link-other" href="javascript:;" style="display:block;text-align:center;margin-top:6px;font-size:14px;color:var(--brand);text-decoration:underline;">其他选项</a>
            `,
            showConfirmButton: false,
            allowOutsideClick: false,
            width: '90%',
            maxWidth: '520px',
            didOpen: () => {
                const $ = (s) => Swal.getPopup().querySelector(s);
                $('#btn-continue').classList.add('copy-username-btn');
                $('#btn-continue').addEventListener('click', async () => {
                    await Swal.fire({
                        icon: 'warning',
                        title: '提示',
                        text: '请先点击"其他选项"再继续。',
                        confirmButtonText: '我知道了',
                        width: '90%',
                        maxWidth: '520px'
                    });
                });
                $('#link-other').addEventListener('click', () => { Swal.close(); resolve(true); });
            }
        });
    });

    // Step 3：必须点"不升级"
    await new Promise((resolve) => {
        Swal.fire({
            title: '<span style="color:#d33;font-weight:700">新手登录教程第三步</span>',
            html: `
                <div style="font-size:14px;margin-bottom:12px;">点击"其他选项"后，然后点<b>不升级</b>。</div>
                <img src="images/03.jpg" alt="不升级" style="width:100%;border-radius:8px;margin-bottom:14px;">
                <div style="display:flex;gap:12px;justify-content:center;margin-bottom:8px;flex-wrap:wrap;">
                    <button id="btn-upgrade" class="swal2-styled" style="flex:1;min-width:120px;padding:10px 0;">升级账户安全</button>
                    <button id="btn-no" class="swal2-styled btn-dark" style="flex:1;min-width:120px;padding:10px 0;">不升级</button>
                </div>
            `,
            showConfirmButton: false,
            allowOutsideClick: false,
            width: '90%',
            maxWidth: '520px',
            didOpen: () => {
                const $ = (s) => Swal.getPopup().querySelector(s);
                $('#btn-upgrade').classList.add('copy-username-btn');
                $('#btn-no').classList.add('btn-dark');
                $('#btn-upgrade').addEventListener('click', async () => {
                    await Swal.fire({
                        icon: 'info',
                        title: '请点击"不升级"',
                        text: '为避免额外验证，请选择"不升级"。',
                        confirmButtonText: '好的',
                        width: '90%',
                        maxWidth: '520px'
                    });
                });
                $('#btn-no').addEventListener('click', () => { Swal.close(); resolve(true); });
            }
        });
    });

    localStorage.setItem('copy_steps_done', '1');
    await Swal.fire({
        title: '准备就绪',
        text: '已完成三步，可复制账号/密码',
        icon: 'success',
        confirmButtonText: 'OK',
        width: '90%',
        maxWidth: '520px'
    });
    return true;
}

export function setupRefreshButton() {
    const btn = document.getElementById('refreshButton');
    if (btn) btn.onclick = () => fetchAndRenderInternetAccounts(true);
}

export async function startApp() {
    setupRefreshButton();
    await fetchAndRenderInternetAccounts(false);
}
