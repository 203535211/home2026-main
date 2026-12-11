/**
 * Cloudflare Pages Function - GitHub Uploader V8.8-Security-Patch
 */

function decodeBase64ToUtf8(base64String) {
    try {
        const cleanBase64 = base64String.replace(/\s/g, '');
        const binaryString = atob(cleanBase64);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
        return new TextDecoder('utf-8').decode(bytes);
    } catch (err) { throw new Error(`Base64 解码失败: ${err.message}`); }
}

function encodeUtf8ToBase64(str) {
    try {
        const encoder = new TextEncoder();
        const bytes = encoder.encode(str);
        let binaryString = '';
        const CHUNK_SIZE = 0x8000;
        for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
            binaryString += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK_SIZE));
        }
        return btoa(binaryString);
    } catch (err) { throw new Error(`UTF-8 编码失败: ${err.message}`); }
}

function createHeaders(pat) {
    return {
        'Authorization': `token ${pat}`,
        'User-Agent': 'Cloudflare-Pages-Uploader-V8-Final',
        'Accept': 'application/vnd.github.v3+json',
        'Cache-Control': 'no-store'
    };
}

function parseRepoUrl(repoUrl) {
    if (typeof repoUrl !== 'string' || !repoUrl.trim()) {
        throw new Error('无效的 GitHub 仓库 URL');
    }
    let parsed;
    try {
        const raw = repoUrl.trim();
        parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch (_) {
        throw new Error('无效的 GitHub 仓库 URL');
    }
    if (parsed.hostname !== 'github.com' && parsed.hostname !== 'www.github.com') {
        throw new Error('仅支持 github.com 仓库 URL');
    }
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length < 2) throw new Error('无效的 GitHub 仓库 URL');
    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/i, '');
    const segmentRe = /^[A-Za-z0-9_.-]+$/;
    if (!segmentRe.test(owner) || !segmentRe.test(repo) || owner === '.' || owner === '..' || repo === '.' || repo === '..') {
        throw new Error('无效的 GitHub 仓库名称');
    }
    return { owner, repo };
}

function encodePathSegments(path) {
    return String(path || '')
        .split('/')
        .filter(Boolean)
        .map(seg => {
            if (seg === '.' || seg === '..') throw new Error('非法路径片段');
            return encodeURIComponent(seg);
        })
        .join('/');
}

function isAllowedGitHubDownloadUrl(rawUrl) {
    try {
        const u = new URL(rawUrl);
        if (u.protocol !== 'https:') return false;
        const h = u.hostname.toLowerCase();
        return h === 'raw.githubusercontent.com' || h.endsWith('.githubusercontent.com') || h === 'github.com' || h === 'api.github.com';
    } catch (_) {
        return false;
    }
}

function buildApiUrls(owner, repo) {
    const o = encodeURIComponent(owner);
    const r = encodeURIComponent(repo);
    return {
        baseApiUrl: `https://api.github.com/repos/${o}/${r}/contents`,
        gitApiUrl: `https://api.github.com/repos/${o}/${r}/git`,
        repoApiUrl: `https://api.github.com/repos/${o}/${r}`
    };
}

async function fetchGitHubApi(url, options = {}) {
    const response = await fetch(url, options);
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `GitHub API 错误: ${response.status} ${response.statusText}`);
    }
    if (response.status === 204) return {};
    const text = await response.text();
    return text ? JSON.parse(text) : {};
}

async function handleGetBranches(pat, repoUrl) {
    const { owner, repo } = parseRepoUrl(repoUrl);
    const { repoApiUrl } = buildApiUrls(owner, repo);
    const headers = createHeaders(pat);
    const data = await fetchGitHubApi(`${repoApiUrl}/branches`, { headers });
    return { status: 'success', data };
}

async function handleCreateBlob(pat, repoUrl, content, encoding = 'base64') {
    if (typeof content !== 'string') throw new Error('缺少必要参数: content');
    const { owner, repo } = parseRepoUrl(repoUrl);
    const { gitApiUrl } = buildApiUrls(owner, repo);
    const headers = createHeaders(pat);
    const data = await fetchGitHubApi(`${gitApiUrl}/blobs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ content, encoding: encoding || 'base64' })
    });
    return { status: 'success', sha: data.sha };
}

function sanitizeRepoPath(rawPath) {
    if (typeof rawPath !== 'string') throw new Error('非法文件路径');
    const clean = rawPath.trim().replace(/\\/g, '/');
    if (!clean || clean.startsWith('/') || /[\0\r\n]/.test(clean)) {
        throw new Error('非法文件路径');
    }
    const segs = clean.split('/').filter(Boolean);
    if (segs.length === 0 || segs.some(s => s === '.' || s === '..')) {
        throw new Error('非法文件路径片段');
    }
    return segs.join('/');
}

async function handleUploadTree(pat, repoUrl, branch, commitMessage, fileList) {
    if (!Array.isArray(fileList) || fileList.length === 0) throw new Error('无效的 file_list 参数');
    const treeItems = fileList.map(file => ({
        path: sanitizeRepoPath(file && file.path),
        mode: '100644',
        type: 'blob',
        sha: file.sha
    }));
    const { owner, repo } = parseRepoUrl(repoUrl);
    const { gitApiUrl } = buildApiUrls(owner, repo);
    const headers = createHeaders(pat);
    const branchPath = encodePathSegments(branch);
    const refData = await fetchGitHubApi(`${gitApiUrl}/refs/heads/${branchPath}`, { headers });
    const lastCommitSha = refData.object.sha;
    const treeData = await fetchGitHubApi(`${gitApiUrl}/trees`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ base_tree: lastCommitSha, tree: treeItems })
    });
    const commitData = await fetchGitHubApi(`${gitApiUrl}/commits`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ message: commitMessage || 'Upload files', tree: treeData.sha, parents: [lastCommitSha] })
    });
    await fetchGitHubApi(`${gitApiUrl}/refs/heads/${branchPath}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ sha: commitData.sha, force: true })
    });
    return { status: 'success', message: `成功提交 ${fileList.length} 个文件`, commitSha: commitData.sha };
}

async function handleViewFile(pat, repoUrl, branch, path) {
    const { owner, repo } = parseRepoUrl(repoUrl);
    const { baseApiUrl } = buildApiUrls(owner, repo);
    const headers = createHeaders(pat);
    const safePath = encodePathSegments(path);
    const url = safePath
        ? `${baseApiUrl}/${safePath}?ref=${encodeURIComponent(branch)}`
        : `${baseApiUrl}?ref=${encodeURIComponent(branch)}`;
    const data = await fetchGitHubApi(url, { headers });
    if (Array.isArray(data)) return { status: 'success', data, type: 'directory' };

    const rawPath = String(path || '');
    const fileName = rawPath.split('/').pop() || '';
    const textPattern = /\.(txt|js|html|css|md|json|xml|yml|yaml|sql|php|py|c|cpp|h|sh|ts|tsx|jsx|vue|env|gitignore|prettierrc|eslintrc|config\.js|prettierignore|editorconfig|npmrc|bat|gradle|properties|conf|ini|log|toml|hpp|java|kt|go|rs|swift|rb|pl|lua|r|dart|m|mm|dockerfile|license|procfile|keep)$/i;
    const hasExtension = fileName.includes('.');
    const isText = textPattern.test(fileName) || !hasExtension;
    const isImage = /\.(png|jpe?g|gif|webp|ico|bmp|svg)$/i.test(fileName);
    const isPdf = /\.pdf$/i.test(fileName);
    const isBinaryBlacklist = /\.(jar|zip|rar|7z|tar|gz|exe|dll|so|dylib|bin|iso|img|pyc|class|db|sqlite)$/i.test(fileName);
    
    const finalIsText = isText && !isBinaryBlacklist && !isImage && !isPdf;
    let content = '', base64Data = '', fileType = finalIsText ? 'text' : (isImage ? 'image' : (isPdf ? 'pdf' : 'binary'));
    
    if (!finalIsText && data.download_url && isAllowedGitHubDownloadUrl(data.download_url)) {
        const fileRes = await fetch(data.download_url, { headers: { 'Authorization': `token ${pat}` } });
        if (fileRes.ok) {
            const arrayBuffer = await fileRes.arrayBuffer();
            const uint8Array = new Uint8Array(arrayBuffer);
            let binary = '';
            const CHUNK_SIZE = 0x8000;
            for (let i = 0; i < uint8Array.length; i += CHUNK_SIZE) {
                binary += String.fromCharCode.apply(null, uint8Array.subarray(i, i + CHUNK_SIZE));
            }
            base64Data = btoa(binary);
        }
    } else if (data.content) { 
        content = decodeBase64ToUtf8(data.content); 
    }
    
    return { 
        status: 'success', 
        content: content || '', 
        base64Data: base64Data || '', 
        sha: data.sha || '', 
        fileType, 
        downloadUrl: data.download_url || '', 
        type: 'file' 
    };
}

async function handleEditFile(pat, repoUrl, branch, commitMessage, path, sha, newContent) {
    if (typeof path !== 'string' || !path.trim()) throw new Error('缺少必要参数: path');
    const { owner, repo } = parseRepoUrl(repoUrl);
    const { baseApiUrl } = buildApiUrls(owner, repo);
    const headers = createHeaders(pat);
    if (!newContent && newContent !== "") throw new Error('无法更新文件: 内容缺失');
    const body = { message: commitMessage || `Update ${path}`, branch: branch, content: newContent };
    if (sha) body.sha = sha;
    const safePath = encodePathSegments(path);
    await fetchGitHubApi(`${baseApiUrl}/${safePath}`, { method: 'PUT', headers, body: JSON.stringify(body) });
    return { status: 'success', message: '文件已成功更新并推送到 GitHub' };
}

async function handleDelete(pat, repoUrl, branch, commitMessage, fileToDelete) {
    if (typeof fileToDelete !== 'string' || !fileToDelete.trim()) throw new Error('缺少必要参数: file_to_delete');
    const { owner, repo } = parseRepoUrl(repoUrl);
    const { baseApiUrl } = buildApiUrls(owner, repo);
    const headers = createHeaders(pat);
    const safePath = encodePathSegments(fileToDelete);
    const getData = await fetchGitHubApi(`${baseApiUrl}/${safePath}?ref=${encodeURIComponent(branch)}`, { headers });
    if (!getData || !getData.sha) throw new Error('文件不存在或分支错误');
    await fetchGitHubApi(`${baseApiUrl}/${safePath}`, {
        method: 'DELETE',
        headers,
        body: JSON.stringify({ message: commitMessage || `Delete ${fileToDelete}`, sha: getData.sha, branch: branch })
    });
    return { status: 'success', message: `已从 ${branch} 分支删除: ${fileToDelete}` };
}

async function handleClear(pat, repoUrl, branch, commitMessage) {
    const { owner, repo } = parseRepoUrl(repoUrl);
    const { gitApiUrl } = buildApiUrls(owner, repo);
    const headers = createHeaders(pat);
    const branchPath = encodePathSegments(branch);
    const refData = await fetchGitHubApi(`${gitApiUrl}/refs/heads/${branchPath}`, { headers });
    const lastCommitSha = refData.object.sha;
    const placeholderBlob = await fetchGitHubApi(`${gitApiUrl}/blobs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ content: '', encoding: 'utf-8' })
    });
    const newTreeData = await fetchGitHubApi(`${gitApiUrl}/trees`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ tree: [{ path: '.keep', mode: '100644', type: 'blob', sha: placeholderBlob.sha }] })
    });
    const commitData = await fetchGitHubApi(`${gitApiUrl}/commits`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ message: commitMessage || 'Clear repository', tree: newTreeData.sha, parents: [lastCommitSha] })
    });
    await fetchGitHubApi(`${gitApiUrl}/refs/heads/${branchPath}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ sha: commitData.sha, force: true })
    });
    return { 
        status: 'success', 
        message: `✅ ${branch} 仓库已完全清空 (单次 Commit 完成)\n\n📄 清空的 Commit SHA: ${commitData.sha.substring(0, 7)}\n🔗 分支: ${branch}\n⏱️ Cloudflare Pages 将仅触发 1 次构建\n\n💡 占位符文件 .keep 已创建，下次清空时会被替换`,
        commitSha: commitData.sha 
    };
}

async function handleRenameFile(pat, repoUrl, branch, commitMessage, oldPath, newPath, content, encoding = 'base64') {
    if (typeof oldPath !== 'string' || !oldPath.trim() || typeof newPath !== 'string' || !newPath.trim()) {
        throw new Error('缺少必要参数: old_path 或 new_path');
    }
    if (typeof content !== 'string') throw new Error('缺少必要参数: content');
    const safeOldPath = sanitizeRepoPath(oldPath);
    const safeNewPath = sanitizeRepoPath(newPath);
    const { owner, repo } = parseRepoUrl(repoUrl);
    const { gitApiUrl } = buildApiUrls(owner, repo);
    const headers = createHeaders(pat);
    const branchPath = encodePathSegments(branch);
    const refData = await fetchGitHubApi(`${gitApiUrl}/refs/heads/${branchPath}`, { headers });
    const lastCommitSha = refData.object.sha;
    const blobData = await fetchGitHubApi(`${gitApiUrl}/blobs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ content, encoding: encoding || 'base64' })
    });
    const treeData = await fetchGitHubApi(`${gitApiUrl}/trees`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
            base_tree: lastCommitSha,
            tree: [{ path: safeNewPath, mode: '100644', type: 'blob', sha: blobData.sha }, { path: safeOldPath, mode: '100644', type: 'blob', sha: null }]
        })
    });
    const commitData = await fetchGitHubApi(`${gitApiUrl}/commits`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ message: commitMessage || `Rename ${oldPath} -> ${newPath}`, tree: treeData.sha, parents: [lastCommitSha] })
    });
    await fetchGitHubApi(`${gitApiUrl}/refs/heads/${branchPath}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ sha: commitData.sha, force: true })
    });
    return { status: 'success', message: `文件已原子重命名`, commitSha: commitData.sha };
}

export async function onRequest(context) {
    const { request } = context;
    if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
    try {
        const formData = await request.formData();
        const action = formData.get('action');
        const pat = formData.get('pat');
        const repoUrl = formData.get('repo_url');
        const branch = formData.get('branch') || 'main';
        
        if (!pat || !repoUrl) {
            return new Response(JSON.stringify({ error: '缺少必要参数: pat 或 repo_url' }), { 
                status: 400, 
                headers: { 'Content-Type': 'application/json' } 
            });
        }

        let result;
        switch (action) {
            case 'get_branches': result = await handleGetBranches(pat, repoUrl); break;
            case 'create_blob': result = await handleCreateBlob(pat, repoUrl, formData.get('content'), formData.get('encoding')); break;
            case 'upload_tree': {
                const rawList = formData.get('file_list');
                if (typeof rawList !== 'string') throw new Error('缺少必要参数: file_list');
                let parsedList;
                try {
                    parsedList = JSON.parse(rawList);
                } catch (_) {
                    throw new Error('file_list JSON 解析失败');
                }
                result = await handleUploadTree(pat, repoUrl, branch, formData.get('commit_message'), parsedList);
                break;
            }
            case 'get_files':
            case 'view_file': result = await handleViewFile(pat, repoUrl, branch, formData.get('path')); break;
            case 'edit_file': result = await handleEditFile(pat, repoUrl, branch, formData.get('commit_message'), formData.get('path'), formData.get('sha'), formData.get('new_content')); break;
            case 'delete': result = await handleDelete(pat, repoUrl, branch, formData.get('commit_message'), formData.get('file_to_delete')); break;
            case 'clear': result = await handleClear(pat, repoUrl, branch, formData.get('commit_message')); break;
            case 'rename_file': result = await handleRenameFile(pat, repoUrl, branch, formData.get('commit_message'), formData.get('old_path'), formData.get('new_path'), formData.get('content')); break;
            default: throw new Error('未知操作');
        }
        return new Response(JSON.stringify(result), { headers: { 'Content-Type': 'application/json' } });
    } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    }
}
