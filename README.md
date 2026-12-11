# 🧭 无名导航站 · home2026

![Cloudflare Pages](https://img.shields.io/badge/%E9%83%A8%E7%BD%B2-Cloudflare%20Pages-F38020)
![Vue 3](https://img.shields.io/badge/%E5%90%8E%E5%8F%B0-Vue%203-42b883)
![Cloudflare D1](https://img.shields.io/badge/%E5%AD%98%E5%82%A8-Cloudflare%20D1-076ad4)
![Cloudflare KV](https://img.shields.io/badge/%E5%AD%98%E5%82%A8-Cloudflare%20KV-076ad4)

> 个人导航站 —— 线上地址 **[www.52wa.top](https://www.52wa.top)**，部署于 Cloudflare Pages。
> 前台保持原版界面与体验，后台是一套 Vue 3 多页管理应用，全部站点数据集中在一份 JSON 文档中统一管理。

---

## ✨ 功能概览

### 前台（导航站）

首页（`/`）保留原版毛玻璃设计、动态壁纸、音乐播放器、时钟与社交卡片，并内置 9 款专属子工具：

| 工具 | 路径 |
| --- | --- |
| 🍎 Apple ID 共享 | `/Apple-ID/` |
| 🐙 GitHub 在线文件管理 | `/github/` |
| 📈 Cloudflare 额度探针监控 | `/monitor/` |
| ⚡ 全球网络极速测速 | `/net-cs/` |
| 🛸 哪吒探针配置生成器 | `/nzcf/` |
| 📺 央视频高清解析播放 | `/ysp/` |
| ✂️ 浏览器端在线抠图 | `/koutu.html` |
| 🖼️ 高清换壁纸画廊 | `/hb.html` |
| 🃏 单机斗牛卡牌娱乐 | `/douniu/` |

### 后台（`/admin/`，Vue 3 多页应用）

每个菜单是独立页面（多页应用，非 SPA），共 8 个页面：

| 页面 | 说明 |
| --- | --- |
| 全站数据概览 | 数据统计、存储连接状态、网络延迟监测 |
| 网站列表管理 | 书签站点的增删改与排序 |
| 标语社交图标 | 标语与社交链接管理 |
| 时钟个性寄语 | 时钟区寄语文案配置 |
| 背景音乐播放 | 播放器歌单与设置 |
| 全站壁纸外观 | 壁纸来源与外观设置 |
| 全站基础设置 | 站点基础信息，含顶部动态广播、全局代码注入两节 |
| 数据备份迁移 | 整表数据导出 / 导入备份 |

> 旧版原生后台已删除；`public/admin/` 下的旧页面存档也已一并清理，仓库中不再保留旧后台副本。

## 🏗️ 技术结构

| 层 | 实现 |
| --- | --- |
| 前台 | 静态站点（`index.html` + `public/`），渲染样式与行为保持稳定 |
| 接口 | Cloudflare Pages Functions（`functions/api/`：`auth` / `nav` / `music`） |
| 后台 | Vue 3 + Vite + Tailwind CSS 多页应用（`admin/`），基于 Sub2API 上游前端改造 |
| 数据 | 一份整表 JSON 文档：后台整表 GET / POST 保存，带 `baseUpdatedAt` 乐观锁（冲突返回 409） |

## 🗄️ 存储模式

存储按 Pages 的实际绑定**自动识别**，绑定名必须准确：

| 绑定情况 | 变量名 | 行为 |
| --- | --- | --- |
| 只绑 D1 | `DB` | 单库模式，读写 D1 |
| 只绑 KV | `KV` | 单库模式，读写 KV |
| D1 + KV 双绑 | `DB` + `KV` | 双写，顶栏胶囊可切换主存储 |
| 都未绑 | — | 本地模式（不持久化） |

> 当前生产环境**只绑 D1**（KV 未绑）。

## 🔐 登录与安全

- 管理员密码登录，对接 `/api/auth`；密码来自环境变量 `ADMIN_PASSWORD`（**必填**，未配置则后台登录禁用，**没有默认密码**）。
- 登录 token 有效期 24 小时，过期自动退出登录。
- 登录失败锁定：连续输错 8 次后，第 9 次起锁定 10 分钟。
- 登录页为新版式：桌面端左右分栏（深绿品牌栏 + 表单区），手机端波浪分层版式。

## 📁 目录结构

```text
home2026/
├── index.html          # 前台导航站首页
├── public/             # 前台静态资源（含后台构建产物 admin/）
├── functions/          # Cloudflare Pages Functions
│   └── api/            #   auth.js / nav.js / music.js
├── admin/          # Vue 3 后台源码（多页应用）
│   ├── src/            #   页面、组件、状态管理
│   ├── mock/           #   本地 mock API 与契约验证脚本
│   ├── NOTICE.md       #   上游来源与许可说明
│   └── package.json
├── docs/               # 项目文档（vue-admin 构建报告等）
└── scripts/            # 构建脚本（build-admin.sh）
```

## 💻 本地开发与构建

后台（`admin/`）的命令以其 `package.json` 为准：

```bash
cd admin
npm install

npm run mock      # 终端 1：本地 mock API（端口 8788）
npm run dev       # 终端 2：Vite 开发服务（5173），/api 自动代理到 mock
                  # 打开 http://localhost:5173/admin/

npm run verify    # 契约验证（登录 / 整表加载 / 保存 / 409 冲突等，共 17 项）
npm run build     # 构建生产产物到 dist/，资源路径 /admin/assets/*
npm run preview   # 本地预览构建产物
npm run typecheck # 类型检查（vue-tsc）
```

## 🚀 部署说明

- 平台：**Cloudflare Pages**，由站长手动部署。
- 存储绑定：在 Pages 设置中按准确变量名绑定 —— D1 绑为 `DB`、KV 绑为 `KV`，绑哪个用哪个，双绑自动双写，无需改代码。
- 环境变量：

  | 变量名称 | 必填 | 默认值 / 示例 | 说明 |
  | :--- | :---: | :--- | :--- |
  | `ADMIN_PASSWORD` | 是 | 无默认值，必须自行设置 | 站长后台登录密码（未配置则后台登录禁用） |
  | `AUTH_CODE` | 否 | 自定义校验码（不在文档中明文写出） | Apple ID 共享工具的防爬访问校验码 |
  | `ACCOUNTS` | 否 | 格式见后台助手 | Cloudflare 监控探针多账号 |

## 🙏 致谢

后台基于开源项目 **Sub2API** 的前端代码改造（布局与通用组件体系），业务页面与数据逻辑为本项目自有代码。
上游来源、所用提交与 LGPL-3.0 许可说明见 [`admin/NOTICE.md`](admin/NOTICE.md)。
