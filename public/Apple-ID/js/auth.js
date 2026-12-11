import { VALIDITY_IN_HOURS, API_ENDPOINT } from './config.js';

const authContainer = document.getElementById('authContainer');
const pageWrapper = document.getElementById('pageWrapper');
const authCodeField = document.getElementById('authCodeField');
const authSubmitBtn = document.getElementById('authSubmitBtn');
const authErrorMessage = document.getElementById('authErrorMessage');

// 简单的哈希函数，用于本地存储标识
function simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = (hash << 5) - hash + char;
        hash |= 0;
    }
    return hash;
}

export async function checkAuthCode(onSuccess) {
    const enteredCode = authCodeField.value.trim();
    if (!enteredCode) {
        authErrorMessage.textContent = '请输入授权码';
        return;
    }

    authSubmitBtn.disabled = true;
    authSubmitBtn.textContent = '验证中...';

    try {
        // 向后端发送验证请求
        const response = await fetch(API_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ authCode: enteredCode })
        });

        const data = await response.json();

        if (response.ok && data.status) {
            // 验证成功，显示绿色提示
            authErrorMessage.style.color = '#10b981'; 
            authErrorMessage.textContent = '✅ 验证成功！正在进入...';
            
            // 验证成功，保存状态
            const now = new Date().getTime();
            const authData = { 
                timestamp: now, 
                code: enteredCode, // 保存 code 用于后续请求
                hash: simpleHash(enteredCode) 
            };
            localStorage.setItem('authData', JSON.stringify(authData));
            
            // 如果后端直接返回了数据，可以存入缓存减少一次请求
            if (data.accounts) {
                localStorage.setItem('apple_id_cache', JSON.stringify({
                    accounts: data.accounts,
                    timestamp: Date.now()
                }));
            }

            setTimeout(() => {
                unlockPage(onSuccess);
            }, 800);
        } else {
            authErrorMessage.style.color = '#ef4444';
            authErrorMessage.textContent = data.message || '授权码不正确';
        }
    } catch (e) {
        authErrorMessage.textContent = '服务器连接失败，请稍后再试';
    } finally {
        authSubmitBtn.disabled = false;
        authSubmitBtn.textContent = '授权';
    }
}

export function unlockPage(onSuccess) {
    authContainer.classList.add('hidden');
    pageWrapper.classList.remove('blurred-content');
    if (typeof onSuccess === 'function') {
        onSuccess();
    }
}

export function initializeAuth(onSuccess) {
    const storedAuthDataJSON = localStorage.getItem('authData');
    const validityInMilliseconds = VALIDITY_IN_HOURS * 60 * 60 * 1000;

    if (storedAuthDataJSON) {
        try {
            const storedAuthData = JSON.parse(storedAuthDataJSON);
            const now = new Date().getTime();
            if (now - storedAuthData.timestamp < validityInMilliseconds) {
                unlockPage(onSuccess);
                return;
            }
        } catch (e) {
            localStorage.removeItem('authData');
        }
    }

    authErrorMessage.style.color = '#ef4444';
    authErrorMessage.textContent = '';
    authContainer.classList.remove('hidden');
    pageWrapper.classList.add('blurred-content');
    authSubmitBtn.onclick = () => checkAuthCode(onSuccess);
    authCodeField.onkeypress = (e) => {
        if (e.key === 'Enter') checkAuthCode(onSuccess);
    };
}

export function getStoredAuthCode() {
    try {
        const data = localStorage.getItem('authData');
        return data ? JSON.parse(data).code : null;
    } catch (_) {
        return null;
    }
}
