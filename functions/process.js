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
    const match = repoUrl.match(/github\.com\/([^/]+)\/([^/.]+)/);
    if (!match) throw new Error('无效的 GitHub 仓库 URL');
    return { owner: match[1], repo: match[2].replace(/\.git$/, '') };
}

function buildApiUrls(owner, repo) {
    return {
        baseApiUrl: `https://api.github.com/repos/${owner}/${repo}/contents`,
        gitApiUrl: `https://api.github.com/repos/${owner}/${repo}/git`,
        repoApiUrl: `https://api.github.com/repos/${owner}/${repo}`
    };
}

function encodeRepoPath(filePath) {
    const raw = String(filePath || '').trim();
    const parts = raw.split('/').filter(Boolean);
    if (parts.some(p => p === '.' || p === '..')) {
        throw new Error('无效的文件路径');
    }
    return parts.map(encodeURIComponent).join('/');
}

async function fetchGitHubApi(url, options = {}) {
    const response = await fetch(url, options);
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `GitHub API 错误: ${response.statusText}`);
    }
    return response.json();
}

async function handleGetBranches(pat, repoUrl) {
    const { owner, repo } = parseRepoUrl(repoUrl);
    const { repoApiUrl } = buildApiUrls(owner, repo);
    const headers = createHeaders(pat);
    const data = await fetchGitHubApi(`${repoApiUrl}/branches`, { headers });
    return { status: 'success', data };
}

async function handleCreateBlob(pat, repoUrl, content, encoding = 'base64') {
    const { owner, repo } = parseRepoUrl(repoUrl);
    const { gitApiUrl } = buildApiUrls(owner, repo);
    const headers = createHeaders(pat);
    const res = await fetch(`${gitApiUrl}/blobs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ content, encoding })
    });
    if (!res.ok) throw new Error('创建 Blob 失败');
    const data = await res.json();
    return { status: 'success', sha: data.sha };
}

async function handleUploadTree(pat, repoUrl, branch, commitMessage, fileList) {
    const { owner, repo } = parseRepoUrl(repoUrl);
    const { gitApiUrl } = buildApiUrls(owner, repo);
    const headers = createHeaders(pat);
    const refRes = await fetch(`${gitApiUrl}/refs/heads/${branch}`, { headers });
    if (!refRes.ok) throw new Error('无法获取分支信息');
    const refData = await refRes.json();
    const lastCommitSha = refData.object.sha;
    const treeItems = fileList.map(file => ({
        path: file.path,
        mode: '100644',
        type: 'blob',
        sha: file.sha
    }));
    const treeRes = await fetch(`${gitApiUrl}/trees`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ base_tree: lastCommitSha, tree: treeItems })
    });
    if (!treeRes.ok) throw new Error('创建 Tree 失败');
    const treeData = await treeRes.json();
    const commitData = await fetchGitHubApi(`${gitApiUrl}/commits`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ message: commitMessage, tree: treeData.sha, parents: [lastCommitSha] })
    });
    const updateRefRes = await fetch(`${gitApiUrl}/refs/heads/${branch}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ sha: commitData.sha, force: true })
    });
    if (!updateRefRes.ok) throw new Error('更新分支指针失败');
    return { status: 'success', message: `成功提交 ${fileList.length} 个文件`, commitSha: commitData.sha };
}

async function handleViewFile(pat, repoUrl, branch, path) {
    const { owner, repo } = parseRepoUrl(repoUrl);
    const { baseApiUrl } = buildApiUrls(owner, repo);
    const headers = createHeaders(pat);
    const encodedPath = encodeRepoPath(path);
    const url = encodedPath
        ? `${baseApiUrl}/${encodedPath}?ref=${encodeURIComponent(branch)}`
        : `${baseApiUrl}?ref=${encodeURIComponent(branch)}`;
    const response = await fetch(url, { headers });
    if (!response.ok) throw new Error('无法读取文件内容或列表');
    const data = await response.json();
    if (Array.isArray(data)) return { status: 'success', data, type: 'directory' };

    const textPattern = /\.(txt|js|html|css|md|json|xml|yml|yaml|sql|php|py|c|cpp|h|sh|ts|tsx|jsx|vue|env|gitignore|prettierrc|eslintrc|config\.js|prettierignore|editorconfig|npmrc|bat|gradle|properties|conf|ini|log|toml|hpp|java|kt|go|rs|swift|rb|pl|lua|r|dart|m|mm|h|hpp|dockerfile|license|procfile|keep)$/i;
    const hasExtension = path.includes('.');
    const isText = textPattern.test(path) || !hasExtension;
    const isImage = /\.(png|jpe?g|gif|webp|ico|bmp|svg)$/i.test(path);
    const isPdf = /\.pdf$/i.test(path);
    const isBinaryBlacklist = /\.(jar|zip|rar|7z|tar|gz|exe|dll|so|dylib|bin|iso|img|pyc|class|db|sqlite)$/i.test(path);
    
    const finalIsText = isText && !isBinaryBlacklist && !isImage && !isPdf;
    let content = '', base64Data = '', fileType = finalIsText ? 'text' : (isImage ? 'image' : (isPdf ? 'pdf' : 'binary'));
    
    if (!finalIsText && data.download_url) {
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
    const { owner, repo } = parseRepoUrl(repoUrl);
    const { baseApiUrl } = buildApiUrls(owner, repo);
    const headers = createHeaders(pat);
    const encodedPath = encodeRepoPath(path);
    if (!encodedPath) throw new Error('文件路径不能为空');
    if (!newContent && newContent !== "") throw new Error('无法更新文件: 内容缺失');
    const body = { message: commitMessage, branch: branch, content: newContent };
    if (sha) body.sha = sha;
    const resData = await fetchGitHubApi(`${baseApiUrl}/${encodedPath}`, { method: 'PUT', headers, body: JSON.stringify(body) });
    return { status: 'success', sha: resData?.content?.sha || '', message: '文件已成功更新并推送到 GitHub' };
}

async function handleDelete(pat, repoUrl, branch, commitMessage, fileToDelete) {
    const { owner, repo } = parseRepoUrl(repoUrl);
    const { baseApiUrl } = buildApiUrls(owner, repo);
    const headers = createHeaders(pat);
    const encodedPath = encodeRepoPath(fileToDelete);
    if (!encodedPath) throw new Error('要删除的文件路径不能为空');
    const getRes = await fetch(`${baseApiUrl}/${encodedPath}?ref=${encodeURIComponent(branch)}`, { headers });
    if (!getRes.ok) throw new Error('文件不存在或分支错误');
    const { sha } = await getRes.json();
    await fetchGitHubApi(`${baseApiUrl}/${encodedPath}`, {
        method: 'DELETE',
        headers,
        body: JSON.stringify({ message: commitMessage, sha: sha, branch: branch })
    });
    return { status: 'success', message: `已从 ${branch} 分支删除: ${fileToDelete}` };
}

async function handleClear(pat, repoUrl, branch, commitMessage) {
    const { owner, repo } = parseRepoUrl(repoUrl);
    const { gitApiUrl } = buildApiUrls(owner, repo);
    const headers = createHeaders(pat);
    const refData = await fetchGitHubApi(`${gitApiUrl}/refs/heads/${encodeURIComponent(branch)}`, { headers });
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
        body: JSON.stringify({ message: commitMessage, tree: newTreeData.sha, parents: [lastCommitSha] })
    });
    await fetchGitHubApi(`${gitApiUrl}/refs/heads/${encodeURIComponent(branch)}`, {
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
    const { owner, repo } = parseRepoUrl(repoUrl);
    const { gitApiUrl } = buildApiUrls(owner, repo);
    const headers = createHeaders(pat);
    encodeRepoPath(oldPath);
    encodeRepoPath(newPath);
    const refData = await fetchGitHubApi(`${gitApiUrl}/refs/heads/${encodeURIComponent(branch)}`, { headers });
    const lastCommitSha = refData.object.sha;
    const blobData = await fetchGitHubApi(`${gitApiUrl}/blobs`, { method: 'POST', headers, body: JSON.stringify({ content, encoding }) });
    const treeData = await fetchGitHubApi(`${gitApiUrl}/trees`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
            base_tree: lastCommitSha,
            tree: [{ path: newPath, mode: '100644', type: 'blob', sha: blobData.sha }, { path: oldPath, mode: '100644', type: 'blob', sha: null }]
        })
    });
    const commitData = await fetchGitHubApi(`${gitApiUrl}/commits`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ message: commitMessage, tree: treeData.sha, parents: [lastCommitSha] })
    });
    await fetchGitHubApi(`${gitApiUrl}/refs/heads/${encodeURIComponent(branch)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ sha: commitData.sha, force: true })
    });
    return { status: 'success', sha: blobData.sha, message: `文件已原子重命名`, commitSha: commitData.sha };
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
            case 'upload_tree': result = await handleUploadTree(pat, repoUrl, branch, formData.get('commit_message'), JSON.parse(formData.get('file_list'))); break;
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
