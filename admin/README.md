# home2026 管理后台（Vue 版，基于 Sub2API 上游前端）

无名导航站 `/admin/` 的新后台。基底为 Sub2API 上游 frontend 原代码（见 NOTICE.md），
业务为 home2026 自有：整表加载 → 本地编辑 → 整表 POST /api/nav 写 KV。

## 本地开发

```bash
npm install
npm run mock   # 终端1：本地 mock API（端口 8788，密码 test123）
npm run dev    # 终端2：vite dev（5173），/api 自动代理到 mock
# 打开 http://localhost:5173/admin/
```

## 验证与构建

```bash
npm run verify  # 契约验证 17 项（对 mock 走登录/加载/整表保存/409 冲突 + 源码静态检查）
npm run build   # 产物 dist/，资源路径 /admin/assets/*
```

注：`npm run build` 只跑 vite build，不含 vue-tsc 类型检查；`npm run typecheck`
目前对移植的业务文件报告隐式 any 报错（见构建报告），不影响构建与运行。
