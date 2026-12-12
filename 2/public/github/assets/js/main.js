/**
 * GitHub Uploader V8.8-Security-Patch - Enhanced Security & XSS Protection
 */

// ==========================================
// [SECTION 1: CONFIG & CONSTANTS]
// ==========================================
const APP_CONFIG = {
    API_ENDPOINT: '/process',
    LOG_COLORS: {
        INFO: '#00f2fe',    // 蓝色：普通信息
        SUCCESS: '#2ecc71', // 绿色：成功
        WARNING: '#f1c40f', // 黄色：警告
        ERROR: '#ff6b6b',   // 红色：错误
        ZIP: '#a974ff',     // 紫色：ZIP处理
        TIME: '#888'        // 灰色：耗时统计
    },
    MAX_LOG_ENTRIES: 100,   // 最多保留100条日志
    DEFAULT_BRANCH: 'main'
};

// 缓存常用 DOM 元素
// 缓存常用 DOM 元素 (优化后：使用 Getter 实现按需查询和缓存)
const DOM = {
    _cache: {},
    _get: function(id, isSelector = false, isAll = false) {
        if (!this._cache[id]) {
            if (isAll) {
                this._cache[id] = document.querySelectorAll(id);
            } else if (isSelector) {
                this._cache[id] = document.querySelector(id);
            } else {
                this._cache[id] = document.getElementById(id);
            }
        }
        return this._cache[id];
    },

    get patInput() { return this._get('pat'); },
    get repoUrlInput() { return this._get('repo_url'); },
    get branchInput() { return this._get('branch'); },
    get fileToUploadInput() { return this._get('file_to_upload'); },
    get uploadBtn() { return this._get('uploadBtn'); },
    get logOutput() { return this._get('log-output'); },
    get uploadProgressBg() { return this._get('uploadProgressBg'); },
    get uploadBtnText() { return this._get('uploadBtnText'); },
    get fileListContainer() { return this._get('file-list'); },
    get fileBrowserPath() { return this._get('file-browser-path'); },
    get settingsTemplate() { return this._get('settingsTemplate'); },
    get panelInline() { return this._get('panelInline'); },
    get panelPopover() { return this._get('panelPopover'); },
    get settingsContentInline() { return this._get('settingsContentInline'); },
    get settingsContentPopover() { return this._get('settingsContentPopover'); },
    get urlHistoryList() { return this._get('url-history-list'); },
    get fastModeCheckbox() { return this._get('fast_mode'); },
    get settingsTrigger() { return this._get('.settings-trigger', true); },
    get fileModal() { return this._get('fileModal'); },
    get fileNameInput() { return this._get('fileNameInput'); },
    get filePreview() { return this._get('filePreview'); },
    get editArea() { return this._get('editArea'); },
    get fileEditor() { return this._get('fileEditor'); },
    get fileToDeleteInput() { return this._get('file_to_delete'); },
    get deleteTabBtn() { return this._get('[data-tab="delete"]', true); },
    get editFileBtn() { return this._get('editFileBtn'); },
    get cancelEditBtn() { return this._get('cancelEditBtn'); },
    get saveEditBtn() { return this._get('saveFileBtn'); },
    get tabButtons() { return this._get('.tab-button', true, true); },
    get tabContents() { return this._get('.tab-content', true, true); },
    get refreshFilesBtn() { return this._get('refresh-files-btn'); },
    get deleteBtn() { return this._get('deleteBtn'); },
    get clearBtn() { return this._get('clearBtn'); },
    get lineNumbers() { return this._get('lineNumbers'); },
    get findInput() { return this._get('findInput'); },
    get replaceInput() { return this._get('replaceInput'); },
    get findStatus() { return this._get('findStatus'); },
};

// ==========================================
// [SECTION 2: CORE UTILITIES]
// ==========================================

// 防抖工具函数
function debounce(func, delay) {
    let timeout;
    return function(...args) {
        const context = this;
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(context, args), delay);
    };
}

function decodeBase64ToUtf8(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
}

function encodeUtf8ToBase64(str) {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(str);
    let binaryString = '';
    const CHUNK_SIZE = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
        binaryString += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK_SIZE));
    }
    return btoa(binaryString);
}

function escapeHtml(text) {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
    return text.replace(/[&<>"']/g, m => map[m]);
}

function addLog(msg, color = APP_CONFIG.LOG_COLORS.INFO, options = {}) {
    if (!DOM.logOutput) return;
    const logEntry = document.createElement('div');
    const timestamp = options.timestamp ? ` [${new Date().toLocaleTimeString()}]` : '';
    const sanitizedMsg = escapeHtml(msg);
    logEntry.innerHTML = `<span style="color:${color}">${sanitizedMsg}${timestamp}</span>`;
    logEntry.style.marginBottom = '2px';
    logEntry.style.wordBreak = 'break-word';
    DOM.logOutput.appendChild(logEntry);
    while (DOM.logOutput.children.length > APP_CONFIG.MAX_LOG_ENTRIES) {
        DOM.logOutput.removeChild(DOM.logOutput.firstChild);
    }
    DOM.logOutput.scrollTop = DOM.logOutput.scrollHeight;
}

// 日志分类辅助函数（解耦日志颜色逻辑）
function logInfo(msg) { addLog(msg, APP_CONFIG.LOG_COLORS.INFO); }
function logSuccess(msg) { addLog(msg, APP_CONFIG.LOG_COLORS.SUCCESS); }
function logWarning(msg) { addLog(msg, APP_CONFIG.LOG_COLORS.WARNING); }
function logError(msg) { addLog(msg, APP_CONFIG.LOG_COLORS.ERROR); }
function logZip(msg) { addLog(msg, APP_CONFIG.LOG_COLORS.ZIP); }
function logTime(msg) { addLog(msg, APP_CONFIG.LOG_COLORS.TIME); }

function updateProgress(percent, text = "") {
    if (DOM.uploadProgressBg) DOM.uploadProgressBg.style.width = `${percent}%`;
    if (text && DOM.uploadBtnText) DOM.uploadBtnText.innerText = text;
}

function isTextFile(filename) {
    const textExtensions = [
        '.txt', '.js', '.html', '.css', '.md', '.json', '.xml', '.yml', '.yaml', 
        '.sql', '.php', '.py', '.c', '.cpp', '.h', '.sh', '.ts', '.tsx', '.jsx', 
        '.vue', '.env', '.gitignore', '.prettierrc', '.eslintrc', '.config.js',
        '.bat', '.gradle', '.properties', '.conf', '.ini', '.log', '.toml', 
        '.hpp', '.java', '.kt', '.go', '.rs', '.swift', '.rb', '.pl', '.lua', 
        '.r', '.dart', '.m', '.mm', '.dockerfile', '.license', '.procfile', '.keep'
    ];
    const binaryExtensions = [
        '.jar', '.zip', '.rar', '.7z', '.tar', '.gz', '.exe', '.dll', '.so', 
        '.dylib', '.bin', '.iso', '.img', '.pyc', '.class', '.db', '.sqlite',
        '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp', '.svg', '.pdf'
    ];
    const ext = filename.includes('.') ? filename.substring(filename.lastIndexOf('.')).toLowerCase() : '';
    
    // 如果没有后缀名，默认作为文本处理（除非它是已知的二进制黑名单）
    if (!ext) return true;
    
    // 如果在文本白名单中，或者是未知后缀且不在二进制黑名单中，判定为文本
    return textExtensions.includes(ext) || (!binaryExtensions.includes(ext));
}

function isImageFile(filename) {
    return /\.(png|jpe?g|gif|webp|ico|bmp|svg)$/i.test(filename);
}

function isPdfFile(filename) {
    return /\.pdf$/i.test(filename);
}

function isBinaryFile(filename) {
    return !isTextFile(filename);
}

// ==========================================
// [SECTION 3: STATE MANAGEMENT]
// ==========================================
const config = {
    get pat() { return localStorage.getItem('github_pat') || ''; },
    get repoUrl() { return localStorage.getItem('github_repo_url') || ''; },
    get branch() { return localStorage.getItem('github_branch') || APP_CONFIG.DEFAULT_BRANCH; },
    get uploadMode() { return localStorage.getItem('upload_mode') || 'tree'; },
    get uiMode() { return localStorage.getItem('ui_mode') || 'inline'; },
    get visualEffectsEnabled() { return localStorage.getItem('visual_effects') !== 'off'; }
};

let currentPath = '', currentViewingFile = {};
let isWordWrapEnabled = true; // 跟踪自动换行状态

function saveRepoUrlToHistory(url) {
    if (!url) return;
    let history = JSON.parse(localStorage.getItem('repo_url_history') || '[]');
    history = [url, ...history.filter(u => u !== url)].slice(0, 10);
    localStorage.setItem('repo_url_history', JSON.stringify(history));
    renderRepoUrlHistory();
}

function renderRepoUrlHistory() {
    if (!DOM.urlHistoryList) return;
    const history = JSON.parse(localStorage.getItem("repo_url_history") || "[]");
    DOM.urlHistoryList.innerHTML = "";
    history.forEach(url => {
        const opt = document.createElement("option");
        opt.value = url;
        DOM.urlHistoryList.appendChild(opt);
    });
}

const historyManager = {
    get logs() { return JSON.parse(localStorage.getItem('operation_history') || '[]'); },
    add(type, status, details) {
        const logs = this.logs;
        logs.unshift({ 
            time: new Date().toLocaleString(), 
            action: type || '未知操作', 
            status: status || '未知状态', 
            details: details || '' 
        });
        localStorage.setItem('operation_history', JSON.stringify(logs.slice(0, 20)));
    }
};

// ==========================================
// [SECTION 4: API SERVICE]
// ==========================================
async function callApi(formData) {
    const res = await fetch(APP_CONFIG.API_ENDPOINT, { method: 'POST', body: formData });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    return data;
}

// ==========================================
// [SECTION 5: UI COMPONENTS]
// ==========================================

// ==========================================
// [SECTION 6: LARGE FILE OPTIMIZATION]
// ==========================================
const FILE_SIZE_THRESHOLD = 5 * 1024 * 1024; // 5MB 阈值

function estimateBase64Size(binaryData) {
    // Base64 编码后大小约为原始大小的 1.33 倍
    return Math.ceil((binaryData.length || 0) * 1.33);
}

function optimizeBinaryFileHandling(fileType, base64Data) {
    const estimatedSize = estimateBase64Size(base64Data);
    if (estimatedSize > FILE_SIZE_THRESHOLD) {
        logWarning(`⚠️ 文件较大 (${(estimatedSize / 1024 / 1024).toFixed(2)}MB)，建议通过 GitHub 网页界面直接上传以获得更好的性能。`);
    }
    return base64Data;
}

window.togglePassword = function() {
    if (DOM.patInput) DOM.patInput.type = DOM.patInput.type === "password" ? "text" : "password";
};

window.togglePanel = function(e) {
    if (e) e.stopPropagation();
    const panel = config.uiMode === "inline" ? DOM.panelInline : DOM.panelPopover;
    [DOM.panelInline, DOM.panelPopover].forEach(p => { if (p && p !== panel) p.classList.remove("open"); });
    if (panel) panel.classList.toggle("open");
};

function applyUiMode() {
    if (DOM.panelInline) DOM.panelInline.classList.remove("active-mode");
    if (DOM.panelPopover) DOM.panelPopover.classList.remove("active-mode");
    const activePanel = config.uiMode === "inline" ? DOM.panelInline : DOM.panelPopover;
    if (activePanel) activePanel.classList.add("active-mode");
}

function applyVisualEffects() {
    const enabled = config.visualEffectsEnabled;
    const containerEl = document.querySelector(".container");
    if (document.body) document.body.classList.toggle("effects-active", enabled);
    if (containerEl) containerEl.classList.toggle("effects-active", enabled);
    [DOM.panelInline, DOM.panelPopover].forEach(p => { if (p) p.classList.toggle("effects-active", enabled); });
}

function renderSettings() {
    [DOM.settingsContentInline, DOM.settingsContentPopover].forEach(container => {
        if (!container || !DOM.settingsTemplate) return;
        if (container.children.length === 0) container.appendChild(DOM.settingsTemplate.content.cloneNode(true));
        
        // 分支切换按钮
        container.querySelectorAll(".branch-tab-btn").forEach(btn => {
            btn.classList.toggle("active", btn.dataset.branch === config.branch);
            btn.onclick = (e) => {
                e.stopPropagation();
                const newBranch = btn.dataset.branch;
                localStorage.setItem("github_branch", newBranch);
                if (DOM.branchInput) DOM.branchInput.value = newBranch;
                renderSettings();
                addLog(`分支切换: 已切换至 ${newBranch}`, APP_CONFIG.LOG_COLORS.ZIP);
            };
        });

        // 上传模式切换
        container.querySelectorAll("[data-mode]").forEach(btn => {
            btn.classList.toggle("active", btn.dataset.mode === config.uploadMode);
            btn.onclick = (e) => {
                e.stopPropagation();
                const newMode = btn.dataset.mode;
                localStorage.setItem("upload_mode", newMode);
                if (DOM.fastModeCheckbox) DOM.fastModeCheckbox.checked = (newMode === "tree");
                renderSettings();
                addLog(`模式切换: 已切换至 ${newMode === "tree" ? "🚀 极速模式" : "🛠️ 兼容模式"}`, APP_CONFIG.LOG_COLORS.ZIP);
            };
        });

        // UI 模式切换
        container.querySelectorAll("[data-ui-mode]").forEach(btn => {
            btn.classList.toggle("active", btn.dataset.uiMode === config.uiMode);
            btn.onclick = (e) => {
                e.stopPropagation();
                const newUiMode = btn.dataset.uiMode;
                localStorage.setItem("ui_mode", newUiMode);
                [DOM.panelInline, DOM.panelPopover].forEach(p => p.classList.remove("open"));
                applyUiMode();
                renderSettings();
                addLog(`UI 模式切换: 已切换至 ${newUiMode}`, APP_CONFIG.LOG_COLORS.ZIP);
            };
        });

        // 视觉特效切换
        container.querySelectorAll("[data-effects]").forEach(btn => {
            btn.classList.toggle("active", btn.dataset.effects === (config.visualEffectsEnabled ? "on" : "off"));
            btn.onclick = (e) => {
                e.stopPropagation();
                const newEffects = btn.dataset.effects;
                localStorage.setItem("visual_effects", newEffects);
                applyVisualEffects();
                renderSettings();
                addLog(`视觉特效: 已${newEffects === "on" ? "开启" : "关闭"}`, APP_CONFIG.LOG_COLORS.ZIP);
            };
        });
    });
}

// ==========================================
// [SECTION 6: BUSINESS LOGIC]
// ==========================================

/**
 * 获取分支列表并渲染按钮组 (通过后端代理)
 */
window.fetchBranches = async function() {
    const pat = DOM.patInput.value;
    const repoUrl = DOM.repoUrlInput.value;
    if (!pat || !repoUrl) { addLog('❌ 请先填写 PAT 和仓库 URL', APP_CONFIG.LOG_COLORS.ERROR); return; }
    
    addLog("🔍 正在获取分支列表...", APP_CONFIG.LOG_COLORS.ZIP);
    try {
        const fd = new FormData();
        fd.append('action', 'get_branches');
        fd.append('pat', pat);
        fd.append('repo_url', repoUrl);
        const res = await callApi(fd);
        
        if (res.status === 'success' && Array.isArray(res.data)) {
            addLog(`✅ 成功获取 ${res.data.length} 个分支:`, APP_CONFIG.LOG_COLORS.SUCCESS);
            res.data.forEach(b => {
                addLog(`✅ ${b.name}`, APP_CONFIG.LOG_COLORS.INFO);
            });
        } else {
            throw new Error(res.error || '获取失败');
        }
    } catch (err) { addLog(`❌ 获取分支失败: ${err.message}`, APP_CONFIG.LOG_COLORS.ERROR); }
};

async function fetchFiles(path = '') {
    const pat = DOM.patInput.value;
    const repoUrl = DOM.repoUrlInput.value;
    const branch = DOM.branchInput.value || APP_CONFIG.DEFAULT_BRANCH;
    if (!pat || !repoUrl) { addLog('❌ 请先填写 PAT 和仓库 URL', APP_CONFIG.LOG_COLORS.ERROR); return; }
    addLog(`🔍 正在获取 ${path === '' ? '根目录' : path} 文件列表...`, APP_CONFIG.LOG_COLORS.ZIP);
    if (DOM.fileListContainer) DOM.fileListContainer.innerHTML = '<div style="display: flex; justify-content: center; align-items: center; min-height: 150px; width: 100%; color: #888;">⌛ 正在加载...</div>';
    try {
        const formData = new FormData();
        formData.append('action', 'get_files');
        formData.append('pat', pat);
        formData.append('repo_url', repoUrl);
        formData.append('branch', branch);
        formData.append('path', path);
        const res = await callApi(formData);

        if (res.status === 'success' && Array.isArray(res.data)) {
            currentPath = path;
            if (DOM.fileBrowserPath) DOM.fileBrowserPath.innerText = `当前路径: /${path}`;
            renderFileList(res.data);
            addLog(`✅ 成功获取 ${res.data.length} 个文件/文件夹`, APP_CONFIG.LOG_COLORS.SUCCESS);
        } else {
            throw new Error(res.message || res.error || '获取失败');
        }
    } catch (err) { 
        if (DOM.fileListContainer) DOM.fileListContainer.innerHTML = `<div style="text-align: center; padding: 20px; color: #ff6b6b;">❌ 获取失败: ${escapeHtml(err.message)}</div>`;
        addLog(`❌ 获取文件列表失败: ${err.message}`, APP_CONFIG.LOG_COLORS.ERROR); 
    }
}

function renderFileList(files) {
    if (!DOM.fileListContainer) return;
    DOM.fileListContainer.innerHTML = "";
    if (currentPath) {
        const up = document.createElement("div");
        up.style = "padding: 8px; cursor: pointer; color: #a974ff;";
        up.innerHTML = "📁 .. (返回上级)";
        up.onclick = () => fetchFiles(currentPath.split("/").slice(0, -1).join("/"));
        DOM.fileListContainer.appendChild(up);
    }
    files.sort((a,b) => (b.type==="dir")-(a.type==="dir")).forEach(file => {
        const item = document.createElement("div");
        item.style = "padding: 8px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.05);";
        
        const name = document.createElement("span");
        name.style = "cursor: pointer; flex: 1;";
        
        // 修复 XSS: 使用 textContent 替代 innerHTML
        const icon = document.createElement("span");
        icon.textContent = file.type === "dir" ? "📁 " : "📄 ";
        const label = document.createElement("span");
        label.textContent = file.name;
        name.appendChild(icon);
        name.appendChild(label);
        
        name.onclick = () => file.type === "dir" ? fetchFiles(file.path) : viewFile(file.path);
        if (file.type !== "dir") name.style.color = "#4facfe";
        
        const del = document.createElement("button");
        del.textContent = "🗑️";
        del.style = "background:none; border:none; cursor:pointer;";
        del.onclick = () => { if (DOM.fileToDeleteInput) DOM.fileToDeleteInput.value = file.path; if (DOM.deleteTabBtn) DOM.deleteTabBtn.click(); };
        
        item.appendChild(name);
        if (file.type !== "dir") item.appendChild(del);
        DOM.fileListContainer.appendChild(item);
    });
}

window.viewFile = viewFile;
async function viewFile(path) {
    const pat = DOM.patInput.value;
    const repoUrl = DOM.repoUrlInput.value;
    const branch = DOM.branchInput.value || APP_CONFIG.DEFAULT_BRANCH;
    if (DOM.fileModal) DOM.fileModal.classList.add('active');
    if (DOM.fileNameInput) {
        DOM.fileNameInput.value = path.split('/').pop();
        DOM.fileNameInput.disabled = true;
    }
    if (DOM.filePreview) DOM.filePreview.innerHTML = '<div style="display: flex; justify-content: center; align-items: center; min-height: 200px; width: 100%; color: #888;">⌛ 正在加载...</div>';
    try {
        const fd = new FormData();
        fd.append('action', 'view_file');
        fd.append('pat', pat); fd.append('repo_url', repoUrl); fd.append('branch', branch); fd.append('path', path);
        const res = await callApi(fd);
        currentViewingFile = { 
            path, 
            sha: res.sha, 
            content: res.content,
            fileType: res.fileType,
            base64Data: res.base64Data,
            originalName: path.split('/').pop()
        };
        
        if (res.fileType === 'image') {
            const imgSrc = res.base64Data ? `data:image/png;base64,${res.base64Data}` : res.downloadUrl;
            if (DOM.filePreview) {
                const img = document.createElement('img');
                img.src = imgSrc;
                img.style.cssText = 'max-width:100%; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.3);';
                const wrapper = document.createElement('div');
                wrapper.style.textAlign = 'center';
                wrapper.appendChild(img);
                DOM.filePreview.innerHTML = '';
                DOM.filePreview.appendChild(wrapper);
            }
        } else if (res.fileType === 'pdf') {
            const pdfSrc = res.base64Data ? `data:application/pdf;base64,${res.base64Data}` : res.downloadUrl;
            if (DOM.filePreview) {
                const iframe = document.createElement('iframe');
                iframe.src = pdfSrc;
                iframe.style.cssText = 'width:100%; height:500px; border:none; border-radius: 8px;';
                DOM.filePreview.innerHTML = '';
                DOM.filePreview.appendChild(iframe);
            }
        } else if (res.fileType === 'binary') {
            if (DOM.filePreview) DOM.filePreview.innerHTML = `
                <div style="text-align: center; padding: 40px; color: #888;">
                    <div style="font-size: 48px; margin-bottom: 15px;">📦</div>
                    <div style="font-size: 18px; color: #a974ff;">二进制文件</div>
                    <div style="font-size: 14px; margin-top: 10px;">不支持在线预览内容，但您可以安全地进行<b>重命名</b>。</div>
                </div>`;
        } else {
            const safeContent = res.content || "";
            if (DOM.filePreview) {
                // 移除内嵌 pre 标签，直接使用预览框容器渲染以保持一致性
                DOM.filePreview.textContent = safeContent;
                DOM.filePreview.style.display = 'block';
            }
        }
        addLog(`✅ 已加载文件: ${path}`, APP_CONFIG.LOG_COLORS.SUCCESS);
    } catch (err) { if (DOM.filePreview) DOM.filePreview.innerHTML = '❌ 加载失败'; }
}

window.closeModal = closeModal;
function closeModal() { 
    if (DOM.fileModal) DOM.fileModal.classList.remove('active'); 
    cancelEdit(); 
}

window.startEdit = startEdit;
let lastLineCount = 0; // 缓存上次的行数

function updateLineNumbersInternal() {
    if (!DOM.fileEditor || !DOM.lineNumbers) return;
    const editor = DOM.fileEditor;
    const currentLineCount = editor.value.split("\n").length;

    // 只有当行数发生变化时才更新行号，减少 DOM 操作
    if (currentLineCount !== lastLineCount) {
        let lineNumbersHtml = '';
        for (let i = 1; i <= currentLineCount; i++) {
            lineNumbersHtml += i + "\n";
        }
        DOM.lineNumbers.innerText = lineNumbersHtml;
        lastLineCount = currentLineCount;
    }
    
    // 动态调整编辑器高度，实现随内容撑开
    editor.style.height = 'auto';
    editor.style.height = editor.scrollHeight + 'px';
    // 同步调整行号列高度
    DOM.lineNumbers.style.height = editor.style.height;
}

// 对 updateLineNumbers 进行防抖处理，减少高频调用
const debouncedUpdateLineNumbers = debounce(updateLineNumbersInternal, 100); // 100ms 防抖


// --- 查找与替换功能逻辑 (修正版: 实时统计与顶部固定滚动) ---
let lastFindPos = 0;
let currentMatchIndex = 0;

window.findNext = function() {
    const editor = DOM.fileEditor;
    const searchText = DOM.findInput.value;
    if (!searchText) {
        DOM.findStatus.innerText = "请输入内容";
        return;
    }

    const content = editor.value;
    
    // 获取所有匹配项的位置
    const matches = [];
    let tempPos = content.indexOf(searchText, 0);
    while (tempPos !== -1) {
        matches.push(tempPos);
        tempPos = content.indexOf(searchText, tempPos + 1);
    }

    if (matches.length === 0) {
        DOM.findStatus.innerText = "未找到";
        lastFindPos = 0;
        currentMatchIndex = 0;
        return;
    }

    // 确定下一个查找位置
    let nextMatchIndex = -1;
    for (let i = 0; i < matches.length; i++) {
        if (matches[i] >= lastFindPos) {
            nextMatchIndex = i;
            break;
        }
    }

    // 如果到底了，回到第一个
    if (nextMatchIndex === -1) {
        nextMatchIndex = 0;
    }

    const pos = matches[nextMatchIndex];
    currentMatchIndex = nextMatchIndex + 1;
    
    editor.focus();
    editor.setSelectionRange(pos, pos + searchText.length);
    
    // 自动滚动到选中位置 (考虑顶部固定的工具栏高度)
    const toolbarHeight = document.querySelector('.search-toolbar').offsetHeight;
    const lineHeight = parseFloat(getComputedStyle(editor).lineHeight);
    const linesBefore = content.substring(0, pos).split('\n').length;
    
    // 确保选中的行在工具栏下方
    window.scrollTo({
        top: editor.offsetTop + (linesBefore - 1) * lineHeight - toolbarHeight - 20,
        behavior: 'smooth'
    });
    
    lastFindPos = pos + 1; // 记录位置，下次从当前位置之后开始找
    DOM.findStatus.innerText = `${currentMatchIndex} / ${matches.length}`;
};

window.replaceCurrent = function() {
    const editor = DOM.fileEditor;
    const searchText = DOM.findInput.value;
    const replaceText = DOM.replaceInput.value;
    
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const selectedText = editor.value.substring(start, end);

    if (selectedText === searchText && searchText !== "") {
        editor.setRangeText(replaceText, start, end, 'select');
        debouncedUpdateLineNumbers();
        DOM.findStatus.innerText = "已替换";
        // 替换后自动找下一个
        findNext();
    } else {
        findNext();
    }
};

window.replaceAll = function() {
    const editor = DOM.fileEditor;
    const searchText = DOM.findInput.value;
    const replaceText = DOM.replaceInput.value;

    if (!searchText) return;

    const content = editor.value;
    const newContent = content.split(searchText).join(replaceText);
    const count = content.split(searchText).length - 1;

    if (count > 0) {
        editor.value = newContent;
        debouncedUpdateLineNumbers();
        DOM.findStatus.innerText = `替换了 ${count} 处`;
    } else {
        DOM.findStatus.innerText = "未找到匹配项";
    }
};

function syncScroll() {
    if (!DOM.fileEditor || !DOM.lineNumbers) return;
    DOM.lineNumbers.scrollTop = DOM.fileEditor.scrollTop;
}

// 自动换行切换函数
window.toggleWordWrap = function() {
    const editor = DOM.fileEditor;
    const btn = document.getElementById('wrapToggleBtn');
    if (!editor || !btn) return;
    
    isWordWrapEnabled = !isWordWrapEnabled;
    
    if (isWordWrapEnabled) {
        editor.classList.remove('wrap-off');
        editor.classList.add('wrap-on');
        btn.textContent = '↵ 换行:开';
        btn.classList.remove('wrap-btn-off');
        btn.classList.add('wrap-btn-on');
        logSuccess('✅ 已开启自动换行模式');
    } else {
        editor.classList.remove('wrap-on');
        editor.classList.add('wrap-off');
        btn.textContent = '↵ 换行:关';
        btn.classList.remove('wrap-btn-on');
        btn.classList.add('wrap-btn-off');
        logSuccess('✅ 已禁用自动换行，恢复原始排版');
    }
};

// 增加 Tab 键拦截与 Ctrl+S 保存支持
if (DOM.fileEditor) {
    DOM.fileEditor.addEventListener('keydown', function(e) {
        if (e.key === 'Tab') {
            e.preventDefault();
            const start = this.selectionStart;
            const end = this.selectionEnd;
            this.value = this.value.substring(0, start) + "    " + this.value.substring(end);
            this.selectionStart = this.selectionEnd = start + 4;
            debouncedUpdateLineNumbers();
        }
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
            e.preventDefault();
            saveEdit();
        }
    });
}

function startEdit() {
    if (DOM.filePreview) DOM.filePreview.style.display = 'none';
    if (DOM.editArea) {
        DOM.editArea.style.display = 'flex';
        DOM.editArea.style.flexDirection = 'column';
    }
    if (DOM.fileNameInput) DOM.fileNameInput.disabled = false;
    const editor = DOM.fileEditor;
    const fileType = currentViewingFile.fileType;
    const isText = fileType === 'text';
    const modalContent = document.querySelector('.modal-content');
    
    if (!isText) {
        if (editor) {
            let icon = '📦', typeText = '二进制文件', color = APP_CONFIG.LOG_COLORS.WARNING;
            if (fileType === 'image') { icon = '🖼️'; typeText = '图片文件'; color = APP_CONFIG.LOG_COLORS.ZIP; }
            if (fileType === 'pdf') { icon = '📄'; typeText = 'PDF 文件'; color = '#ff4b2b'; }
            
            editor.value = `${icon} ${typeText}仅支持修改文件名，不支持在线编辑内容。`;
            editor.readOnly = true;
            editor.style.textAlign = 'center';
            editor.style.paddingTop = '100px';
            editor.style.color = color;
            editor.style.fontSize = '18px';
            editor.style.lineHeight = '1.5';
            editor.style.overflow = 'hidden';
            editor.style.background = 'rgba(0,0,0,0.6)';
            if (DOM.lineNumbers) DOM.lineNumbers.style.display = 'none';
            const searchToolbar = document.getElementById('searchToolbar');
            if (searchToolbar) searchToolbar.style.display = 'none';
        }
    } else {
        if (editor) {
            editor.value = currentViewingFile.content;
            editor.readOnly = false;
            // 清除内联样式，使用 CSS 类控制
            editor.className = isWordWrapEnabled ? 'wrap-on' : 'wrap-off';
            editor.style.textAlign = '';
            editor.style.paddingTop = '';
            editor.style.color = '';
            editor.style.fontSize = '';
            editor.style.lineHeight = '';
            editor.style.overflow = '';
            editor.style.background = '';
            if (DOM.lineNumbers) DOM.lineNumbers.style.display = 'block';
            const searchToolbar = document.getElementById('searchToolbar');
            if (searchToolbar) searchToolbar.style.display = 'flex';
            // 更新换行按钮状态
            const btn = document.getElementById('wrapToggleBtn');
            if (btn) {
                if (isWordWrapEnabled) {
                    btn.textContent = '↵ 换行:开';
                    btn.classList.remove('wrap-btn-off');
                    btn.classList.add('wrap-btn-on');
                } else {
                    btn.textContent = '↵ 换行:关';
                    btn.classList.remove('wrap-btn-on');
                    btn.classList.add('wrap-btn-off');
                }
            }
            debouncedUpdateLineNumbers();
        }
    }
    if (modalContent) modalContent.classList.add('editing-mode');
    if (DOM.saveEditBtn) DOM.saveEditBtn.style.display = 'inline-block';
    if (DOM.editFileBtn) DOM.editFileBtn.style.display = 'none';
    if (DOM.cancelEditBtn) DOM.cancelEditBtn.style.display = 'inline-block';
}

window.cancelEdit = cancelEdit;
function cancelEdit() {
    if (DOM.filePreview) DOM.filePreview.style.display = 'block';
    if (DOM.editArea) DOM.editArea.style.display = 'none';
    if (DOM.fileNameInput) DOM.fileNameInput.disabled = true;
    if (DOM.editFileBtn) DOM.editFileBtn.style.display = 'inline-block';
    if (DOM.cancelEditBtn) DOM.cancelEditBtn.style.display = 'none';
    if (DOM.saveEditBtn) DOM.saveEditBtn.style.display = 'none';
    const modalContent = document.querySelector('.modal-content');
    if (modalContent) modalContent.classList.remove('editing-mode');
}

window.saveEdit = saveEdit;
async function saveEdit() {
    const pat = DOM.patInput.value;
    const repoUrl = DOM.repoUrlInput.value;
    const branch = DOM.branchInput.value || APP_CONFIG.DEFAULT_BRANCH;
    const newContent = DOM.fileEditor ? DOM.fileEditor.value : '';
    const newFileName = DOM.fileNameInput ? DOM.fileNameInput.value : '';
    const originalFileName = currentViewingFile.originalName;
    const fileType = currentViewingFile.fileType;
    const isText = fileType === 'text';
    
    if (!pat || !repoUrl) { addLog('❌ 请先填写 PAT 和仓库 URL', APP_CONFIG.LOG_COLORS.ERROR); return; }
    if (!newFileName) { addLog('❌ 文件名不能为空', APP_CONFIG.LOG_COLORS.ERROR); return; }
    
    const nameChanged = newFileName !== originalFileName;
    const contentChanged = isText && newContent !== currentViewingFile.content;
    
    if (!nameChanged && !contentChanged) {
        addLog('ℹ️ 内容未发生变化，无需保存。', APP_CONFIG.LOG_COLORS.ZIP);
        return;
    }

    addLog(`🔄 正在保存文件: ${currentViewingFile.path}...`, APP_CONFIG.LOG_COLORS.ZIP);
    if (DOM.saveEditBtn) DOM.saveEditBtn.disabled = true;
    
    try {
        const newPath = currentViewingFile.path.substring(0, currentViewingFile.path.lastIndexOf('/') + 1) + newFileName;
        const finalContent = !isText ? optimizeBinaryFileHandling(fileType, currentViewingFile.base64Data) : encodeUtf8ToBase64(newContent);
        
        if (nameChanged) {
            // 原子重命名：单次 Commit 完成“新建+删除”
            addLog(`🔄 正在原子重命名: ${originalFileName} -> ${newFileName}...`, APP_CONFIG.LOG_COLORS.ZIP);
            const fd = new FormData();
            fd.append('action', 'rename_file');
            fd.append('pat', pat);
            fd.append('repo_url', repoUrl);
            fd.append('branch', branch);
            fd.append('old_path', currentViewingFile.path);
            fd.append('new_path', newPath);
            fd.append('content', finalContent);
            fd.append('encoding', 'base64');
            fd.append('commit_message', `原子重命名: ${originalFileName} -> ${newFileName}`);
            
            const res = await callApi(fd);
            addLog(`✅ ${res.message}`, APP_CONFIG.LOG_COLORS.SUCCESS);
        } else {
            // 普通编辑逻辑
            const fd = new FormData();
            fd.append('action', 'edit_file');
            fd.append('pat', pat);
            fd.append('repo_url', repoUrl);
            fd.append('branch', branch);
            fd.append('path', newPath);
            fd.append('new_content', finalContent);
            fd.append('sha', currentViewingFile.sha);
            fd.append('commit_message', `编辑文件: ${newFileName}`);
            
            const res = await callApi(fd);
            addLog(`✅ ${res.message}`, APP_CONFIG.LOG_COLORS.SUCCESS);
        }

        historyManager.add('编辑文件', '成功', `编辑/重命名了 ${currentViewingFile.path}`);
        
        // 更新本地状态，以便返回预览时显示最新内容
        if (isText) {
            currentViewingFile.content = newContent;
            if (DOM.filePreview) DOM.filePreview.textContent = newContent;
        }
        
        // 保存成功后自动返回预览界面
        cancelEdit();
        fetchFiles(currentPath);
    } catch (err) { 
        addLog(`❌ 保存失败: ${err.message}`, APP_CONFIG.LOG_COLORS.ERROR); 
    } finally {
        if (DOM.saveEditBtn) DOM.saveEditBtn.disabled = false;
    }
}

if (DOM.uploadBtn) DOM.uploadBtn.onclick = async () => {
    if (DOM.uploadBtn.disabled) return; // 二次保护
    
    const startTime = Date.now();
    if (DOM.logOutput) DOM.logOutput.innerHTML = "";
    addLog("🚀 开始全并发极速上传任务...");
    
    // 锁定按钮，防止重复点击
    DOM.uploadBtn.disabled = true;
    
    try {
        const pat = DOM.patInput.value;
        const repoUrl = DOM.repoUrlInput.value;
        const branch = DOM.branchInput.value || APP_CONFIG.DEFAULT_BRANCH;
        const files = DOM.fileToUploadInput.files;
        if (!pat || !repoUrl || files.length === 0) throw new Error('请完整填写配置并选择文件');

        localStorage.setItem('github_pat', pat);
        localStorage.setItem('github_repo_url', repoUrl);
        saveRepoUrlToHistory(repoUrl);

        let rawFiles = [];
        let totalFilesCount = 0;
        let textCount = 0;
        let binaryCount = 0;

        addLog("📊 正在扫描文件结构...", APP_CONFIG.LOG_COLORS.ZIP);
        for (const file of files) {
            if (file.name.endsWith('.zip')) {
                const zip = await JSZip.loadAsync(file);
                const fileEntries = Object.entries(zip.files).filter(([_, entry]) => !entry.dir);
                totalFilesCount += fileEntries.length;
                
                const paths = fileEntries.map(([path, _]) => path);
                let commonPrefix = "";
                if (paths.length > 0) {
                    const splitPaths = paths.map(p => p.split('/'));
                    const firstPath = splitPaths[0];
                    for (let i = 0; i < firstPath.length - 1; i++) {
                        const currentPrefix = firstPath.slice(0, i + 1).join('/');
                        if (splitPaths.every(p => p.slice(0, i + 1).join('/') === currentPrefix)) commonPrefix = currentPrefix + '/';
                        else break;
                    }
                }
                
                for (const [path, entry] of fileEntries) {
                    const content = await entry.async('base64');
                    const relativePath = path.startsWith(commonPrefix) ? path.substring(commonPrefix.length) : path;
                    rawFiles.push({ path: relativePath, content });
                if (isTextFile(relativePath)) textCount++; else binaryCount++;
            }
        } else {
            totalFilesCount++;
            // 高性能读取方案：使用 readAsDataURL 并提取 Base64 部分
            const content = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result.split(',')[1]);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
            const path = file.webkitRelativePath || file.name;
            rawFiles.push({ path, content });
            if (isTextFile(path)) textCount++; else binaryCount++;
        }
        }
        addLog(`📊 扫描完成，共计 ${totalFilesCount} 个文件待处理...`, APP_CONFIG.LOG_COLORS.ZIP);

        addLog(`📤 正在全并发生成文件指纹 (150+ 并发请求)...`, APP_CONFIG.LOG_COLORS.ZIP);
        let processedCount = 0;
        
        const blobPromises = rawFiles.map(async (file) => {
            const fd = new FormData();
            fd.append('action', 'create_blob');
            fd.append('pat', pat);
            fd.append('repo_url', repoUrl);
            fd.append('content', file.content);
            fd.append('encoding', 'base64');
            
            try {
                const res = await callApi(fd);
                processedCount++;
                const percent = Math.floor((processedCount / totalFilesCount) * 90);
                requestAnimationFrame(() => {
                    updateProgress(percent, `生成指纹: ${processedCount}/${totalFilesCount}`);
                });
                return { path: file.path, sha: res.sha };
            } catch (e) {
                addLog(`❌ 文件 ${file.path} 生成指纹失败: ${e.message}`, APP_CONFIG.LOG_COLORS.ERROR);
                throw e;
            }
        });

        const fileListWithSha = await Promise.all(blobPromises);

        addLog(`✨ 指纹生成完毕，正在发起最终提交...`, APP_CONFIG.LOG_COLORS.SUCCESS);
        updateProgress(95, '正在最终提交...');
        
        const finalFd = new FormData();
        finalFd.append('action', 'upload_tree');
        finalFd.append('pat', pat);
        finalFd.append('repo_url', repoUrl);
        finalFd.append('branch', branch);
        finalFd.append('commit_message', `通过Web工具极速上传 ${totalFilesCount} 个文件 (单次提交)`);
        finalFd.append('file_list', JSON.stringify(fileListWithSha));
        
        const finalRes = await callApi(finalFd);
        addLog(`✅ 成功提交：${textCount} 个文本 + ${binaryCount} 个二进制文件`, APP_CONFIG.LOG_COLORS.SUCCESS);
        addLog(`📄 Commit SHA: ${finalRes.commitSha.substring(0, 7)}`, APP_CONFIG.LOG_COLORS.TIME);
        historyManager.add('上传文件', '成功', `上传了 ${totalFilesCount} 个文件`);
        updateProgress(100, '上传完成');
        fetchFiles(currentPath);
    } catch (err) {
        addLog(`❌ 上传失败: ${err.message}`, APP_CONFIG.LOG_COLORS.ERROR);
        updateProgress(0, '上传失败');
    } finally {
        // 恢复按钮状态
        if (DOM.uploadBtn) DOM.uploadBtn.disabled = false;
        addLog(`⏱️ 任务耗时: ${(Date.now() - startTime) / 1000} 秒`, APP_CONFIG.LOG_COLORS.TIME);
    }
};

if (DOM.deleteBtn) DOM.deleteBtn.onclick = async () => {
    const pat = DOM.patInput.value;
    const repoUrl = DOM.repoUrlInput.value;
    const branch = DOM.branchInput.value || APP_CONFIG.DEFAULT_BRANCH;
    const fileToDelete = DOM.fileToDeleteInput ? DOM.fileToDeleteInput.value : '';
    if (!pat || !repoUrl || !fileToDelete) { addLog('❌ 请完整填写配置并指定要删除的文件', APP_CONFIG.LOG_COLORS.ERROR); return; }
    addLog(`🗑️ 正在删除文件: ${fileToDelete}...`, APP_CONFIG.LOG_COLORS.ZIP);
    try {
        const fd = new FormData();
        fd.append('action', 'delete');
        fd.append('pat', pat);
        fd.append('repo_url', repoUrl);
        fd.append('branch', branch);
        fd.append('file_to_delete', fileToDelete);
        fd.append('commit_message', `通过Web工具删除 ${fileToDelete}`);
        const res = await callApi(fd);
        addLog(`✅ ${res.message}`, APP_CONFIG.LOG_COLORS.SUCCESS);
        historyManager.add('删除文件', '成功', `删除了 ${fileToDelete}`);
        fetchFiles(currentPath);
    } catch (err) { addLog(`❌ 删除失败: ${err.message}`, APP_CONFIG.LOG_COLORS.ERROR); }
};

let clearConfirmTimer = null;
if (DOM.clearBtn) DOM.clearBtn.onclick = async () => {
    const pat = DOM.patInput.value;
    const repoUrl = DOM.repoUrlInput.value;
    const branch = DOM.branchInput.value || APP_CONFIG.DEFAULT_BRANCH;
    if (!pat || !repoUrl) { addLog('❌ 请先填写 PAT 和仓库 URL', APP_CONFIG.LOG_COLORS.ERROR); return; }

    // 二次确认逻辑
    if (!DOM.clearBtn.dataset.confirming) {
        DOM.clearBtn.dataset.confirming = "true";
        const originalText = DOM.clearBtn.innerText;
        const originalBg = DOM.clearBtn.style.background;
        
        DOM.clearBtn.innerText = "⚠️ 确认清空仓库 (再次点击执行)";
        DOM.clearBtn.style.background = "linear-gradient(135deg, #d32f2f, #b71c1c)"; // 加深背景色
        
        clearConfirmTimer = setTimeout(() => {
            DOM.clearBtn.innerText = originalText;
            DOM.clearBtn.style.background = originalBg;
            delete DOM.clearBtn.dataset.confirming;
        }, 5000);
        return;
    }

    // 5秒内再次点击，执行清空
    clearTimeout(clearConfirmTimer);
    delete DOM.clearBtn.dataset.confirming;
    // 恢复原始样式（防止执行中样式奇怪）
    DOM.clearBtn.innerText = "一键清空整个仓库 (慎用)";
    DOM.clearBtn.style.background = "linear-gradient(135deg, #ff416c, #ff4b2b)";

    addLog('💥 正在清空仓库，此操作将删除所有文件...', APP_CONFIG.LOG_COLORS.ERROR);
    try {
        const fd = new FormData();
        fd.append('action', 'clear');
        fd.append('pat', pat);
        fd.append('repo_url', repoUrl);
        fd.append('branch', branch);
        fd.append('commit_message', '通过Web工具清空仓库');
        const res = await callApi(fd);
        
        // 恢复 V3 版详细日志输出
        if (res.message && res.message.includes('\n')) {
            const messageLines = res.message.split('\n');
            addLog(messageLines[0], APP_CONFIG.LOG_COLORS.SUCCESS);
            if (messageLines[2]) addLog(messageLines[2], APP_CONFIG.LOG_COLORS.TIME);
            if (messageLines[3]) addLog(messageLines[3], APP_CONFIG.LOG_COLORS.TIME);
            if (messageLines[4]) addLog(messageLines[4], '#1E90FF'); // 亮蓝色
            if (messageLines[6]) addLog(messageLines[6], '#FFFF00'); // 黄色
        } else {
            addLog(`✅ ${res.message}`, APP_CONFIG.LOG_COLORS.SUCCESS);
        }

        historyManager.add('清空仓库', '成功', '清空了整个仓库');
        fetchFiles('');
    } catch (err) { addLog(`❌ 清空失败: ${err.message}`, APP_CONFIG.LOG_COLORS.ERROR); }
};

// ==========================================
// [SECTION 7: INITIALIZATION]
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    if (DOM.patInput) DOM.patInput.value = config.pat;
    if (DOM.repoUrlInput) DOM.repoUrlInput.value = config.repoUrl;
    if (DOM.branchInput) DOM.branchInput.value = config.branch;
    if (DOM.fastModeCheckbox) DOM.fastModeCheckbox.checked = (config.uploadMode === 'tree');

    renderRepoUrlHistory();
    renderSettings();
    applyUiMode();
    applyVisualEffects();
    
    if (DOM.patInput) DOM.patInput.addEventListener('change', () => localStorage.setItem('github_pat', DOM.patInput.value));
    if (DOM.repoUrlInput) DOM.repoUrlInput.addEventListener('change', () => {
        localStorage.setItem('github_repo_url', DOM.repoUrlInput.value);
        saveRepoUrlToHistory(DOM.repoUrlInput.value);
    });
    if (DOM.branchInput) DOM.branchInput.addEventListener('change', () => {
        localStorage.setItem('github_branch', DOM.branchInput.value);
    });
    
    if (DOM.refreshFilesBtn) DOM.refreshFilesBtn.onclick = () => fetchFiles(currentPath);

    if (DOM.fileEditor) {
        DOM.fileEditor.addEventListener('input', debouncedUpdateLineNumbers);
        DOM.fileEditor.addEventListener('scroll', syncScroll);
        // 阻止 Tab 键切换焦点，改为输入空格
        DOM.fileEditor.addEventListener('keydown', (e) => {
            if (e.key === 'Tab') {
                e.preventDefault();
                const start = DOM.fileEditor.selectionStart;
                const end = DOM.fileEditor.selectionEnd;
                DOM.fileEditor.value = DOM.fileEditor.value.substring(0, start) + "    " + DOM.fileEditor.value.substring(end);
                DOM.fileEditor.selectionStart = DOM.fileEditor.selectionEnd = start + 4;
                debouncedUpdateLineNumbers(); // Tab 键后也触发防抖更新
            }
        });
    }

    if (DOM.tabButtons && DOM.tabContents) {
        DOM.tabButtons.forEach(button => {
            button.addEventListener('click', () => {
                DOM.tabButtons.forEach(btn => btn.classList.remove('active'));
                DOM.tabContents.forEach(content => content.classList.remove('active'));
                button.classList.add('active');
                const targetTab = button.dataset.tab;
                const targetContent = document.getElementById(targetTab);
                if (targetContent) {
                    targetContent.classList.add('active');
                    if (targetTab === 'files') fetchFiles(currentPath || '');
                }
            });
        });
    }
});
