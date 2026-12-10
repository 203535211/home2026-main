# home2026 后台重做（方案 B）只读盘点与映射报告

> 盘点时间：2026-11-24（只读，未改动任何远程文件）
> 对象仓库：`203535211/home2026`（私有，无名导航站，默认分支 main）
> 方案：用 Sub2API（Wei-Shaw/sub2api）Vue 3 前端骨架重做 `/admin/`
> **硬约束：前台网站代码、Functions 接口格式、KV 数据格式一律不变**
> 证据来源：GitHub 只读接口逐文件读取 `admin/index.html`、`public/js/admin-main.js`、`functions/api/*.js`、`functions/_shared/auth.js`、`vite.config.ts`、`public/_redirects`、`package.json`、`README.md`；Sub2API 部分来自其公开仓库 main 分支目录结构。

---

## 0. 先纠正三个与早期简报不符的事实

1. **后台不是"单个 index.html 自包含"**：`admin/index.html`（约 134 KB）只是页面结构与样式，全部业务逻辑在 **`public/js/admin-main.js`（约 108 KB）**，另有 `public/js/network-ping.js`（约 15 KB，边缘延迟小部件）。新后台要 1:1 复刻的是这两个文件的行为。
2. **仓库里有两份内容完全相同的 admin 页**：根目录 `admin/index.html` 与 `public/admin/index.html` 经逐字比对**完全一致**（同一 git tree）。根目录那份是 Vite 构建入口（见第 4 节），`public/` 那份会被 Vite 当静态资源原样拷进 `dist/`。重做时两处都要处理，否则旧页面会从其中一处"复活"覆盖新页面。
3. **现后台没有分类/站点编辑界面**：README 声称有"分类目录管理、书签置顶排序"，但 `admin-main.js` 中对 `categories`、`sites` 仅在加载时做存在性检查，全程无编辑代码。它们只是随整份数据透传保存（见 1.2）。另外 README 提到的 **ACCOUNTS 环境变量可视化生成器在现代码中不存在**（`admin/index.html`、`admin-main.js` 全文检索 `ACCOUNTS` 为 0 处），疑似已下线或从未落地。

---

## 1. home2026 现有后台功能清单（逐项核实）

### 1.1 整体工作模式（最重要，直接决定新后台写法）

现后台是 **"整表加载 → 本地编辑 → 整表保存"** 模式，没有任何按条 CRUD 接口：

- 进后台 → `GET /api/nav` 一次拿到整份配置对象 `currentData`；
- 任何一处编辑（改公告、加书签、拖排序……）都在内存里改 `currentData`，随后立即调用统一的 `saveAllToKv()` → `POST /api/nav` 把**整份对象**发回写入 KV；
- 服务端 `nav.js` 对整份对象做字段清洗后，以固定 key **`navigation_data`** 整表写入 KV。

新 Vue 后台必须沿用这一模式（Pinia 里维护一份 `currentData`，所有页面共用、每次修改整表 POST），接口和数据格式即可零改动。

### 1.2 KV 数据模型（`navigation_data`，POST /api/nav 的请求体 = GET 的 `data` 字段）

| 字段 | 类型 | 说明 / 服务端处理 |
|---|---|---|
| `links` | 数组 | 首页快捷卡片：`{name, link, icon}`（icon 为图标名字符串，如 `LaptopCode`）。与 `sites` 互为兜底（只传其一时服务端互相补齐） |
| `sites` | 数组 | 子工具站点：`{id, title, url, category, description, isPinned}`。**现后台无编辑界面，仅透传** |
| `categories` | 数组 | 分类：`{id, title, englishTitle}`。**现后台无编辑界面，仅透传** |
| `socials` | 数组 | 社交图标：`{name, icon, tip, url}` |
| `announcement` | 对象 | 公告：`{enabled, text, link}`（link/url 做协议清洗） |
| `settings` | 对象 | 站点设置：含 `siteTitle`、`favicon`、`enableLoadingScreen` 等 |
| `webTitle` / `favicon` | 字符串 | 缺省时服务端从 `settings` 推导，再缺省用内置默认值 |
| `enableLoadingScreen` | 布尔 | 加载屏开关 |
| `wallpaper` | 对象 | `{type, customUrl}`，缺省 `{type:'default', customUrl:''}` |
| `motto` | 对象 | `{hello, text, siteTitle}`，有内置缺省值 |
| `footer` | 对象 | `{startYear, author, url}`，可放在顶层或 `settings.footer` |
| `player` | 对象 | `{enabled, api, server, type, id, volume, autoplay}`（现数据另有 `dock` 字段，服务端不处理、原样随整表？——注意：服务端组装 `dataToStore` 时 player 取请求原对象，`dock` 会被保留） |
| `customCss` / `customJs` | 字符串 | 全局代码注入，服务端**原文保存**，不清洗不转义；非字符串存空串 |
| `updatedAt` | 字符串 | 服务端写入时自动生成 ISO 时间，前端不用传 |
| `baseUpdatedAt` | 字符串（可选） | 乐观锁：客户端带上次读到的 `updatedAt`，与云端不一致时服务端返回 **409 + `conflict:true`**。**现后台客户端并未发送此字段**（全文检索 0 处），等于没用上 |

服务端保存校验：请求体上限 **512 KB**（超限 413）；`url/link/href` 类字段只允许 http/https 或站内相对路径，`javascript:`/`data:` 等一律置空；数组字段非数组兜底空数组。

### 1.3 接口清单（functions/api/）

| 接口 | 方法 | 鉴权 | 请求 | 响应关键字段 | 谁在用 |
|---|---|---|---|---|---|
| `/api/auth` | POST | 密码 | `{username, password}`（服务端**只校验 password**，username 仅前端展示/记忆） | 成功 200：`{success:true, token, kvBound, bindingName, envKeys, isDefaultPassword:false, tip:null}`；密码错 401；失败≥8 次/10 分钟 429；未配 `ADMIN_PASSWORD` 503（无默认密码） | 后台登录 |
| `/api/auth` | GET | Bearer token | Header `Authorization: Bearer <token>` | `{authenticated:bool, kvBound, bindingName?, envKeys?}` | 后台静默验活 |
| `/api/nav` | GET | 公开（带 token 多回诊断信息） | — | `{success, source:'cloudflare_kv'\|'cloudflare_kv_empty'\|'default', kvBound, data?, message}`；管理员请求额外含 `bindingName, envKeys`（已过滤 password/secret 类名） | 后台加载 + **前台首页读同一接口**（这就是前台不能受影响的原因） |
| `/api/nav` | POST | Bearer token（必填） | 整份数据对象（见 1.2），上限 512 KB | `{success, source, kvBound, bindingName, updatedAt, message}`；冲突 409 `{success:false, conflict:true, currentUpdatedAt}`；未绑 KV 时 HTTP 200 但 `success:false, kvBound:false` | 后台保存（发布同步） |
| `/api/music` | GET | 公开 | Query `server/type/id/api`，缺省回退 KV 中 player 配置；`api` 只允许白名单域名（api.injahow.cn、meting.0000300.xyz、api.uomg.com） | 歌单数组（Meting 格式），永不报错、带本地兜底歌单 | 后台"播放器测试"，及前台播放器 |
| `/api/stats` | GET | 公开 | — | `{success, timestamp, data:[{name, workersRequests, pagesRequests, totalRequests, dailyQuota:100000, quotaPercent, remainingQuota}]}`，数据源为 `ACCOUNTS` 环境变量 + Cloudflare GraphQL，KV 缓存 300 秒 | **后台不用**，是前台 `/monitor/` 探针工具的接口 |
| `/api/accounts` | POST | `authCode`（环境变量 `AUTH_CODE`） | `{authCode}` | `{status, accounts[], timestamp}` | **后台不用**，前台 Apple ID 共享工具专用 |
| `/api/weather` | GET | 公开 | — | 天气数据 | **后台不用**，前台专用 |

Token 机制（`functions/_shared/auth.js`）：格式 `base64url(payload).base64url(HMAC-SHA256 签名)`，payload `{sub:'admin', iat, exp}`，**有效期 12 小时**，签名密钥就是 `ADMIN_PASSWORD`（改密码即全员掉线）。KV 绑定解析为自动扫描（`NAV_DATA` 等常见名优先，任意具备 get/put 的绑定也可），新后台无需关心绑定名。

### 1.4 后台页面功能清单（10 个页签，`admin/index.html` + `admin-main.js` 逐项核实）

| # | 页签（tab id） | 功能 | 数据字段 | 保存方式 |
|---|---|---|---|---|
| 1 | 概览 `tab-overview` | 统计卡片（书签数、社交数、KV 连接状态、播放器/寄语状态）、**仿首页实时预览**（时钟、公告、卡片分页、社交行、页脚，可切换设备样式、滑动翻页）、边缘延迟 ping 小部件 | 只读汇总 `currentData` | — |
| 2 | 顶部动态广播 `tab-announcement` | 公告开关、文本、跳转链接 | `announcement{enabled,text,link}` | 表单提交 → 整表保存 |
| 3 | 网站列表管理 `tab-links` | 书签卡片增/改/删（弹窗表单：名称、URL、图标，含图标选择器网格与预设）、上移/下移排序；桌面表格 + 移动列表双视图；侧边栏数量徽标 | `links[{name,link,icon}]` | 每次操作即整表保存 |
| 4 | 标语社交图标 `tab-socials` | 社交项增/改/删、上移/下移排序、常用预设一键填入、图标预览 | `socials[{name,icon,tip,url}]` | 同上 |
| 5 | 时钟个性寄语 `tab-motto` | 问候语、正文、站点标题，含预设模板一键套用，实时预览 | `motto{hello,text,siteTitle}` | 表单提交 → 整表保存 |
| 6 | 背景音乐播放 `tab-player` | 播放器开关、API 源（预设：本站代理 `/api/music`、injahow、镜像源、自定义）、server/type/id、音量滑杆、自动播放；**在线测试**（调 `/api/music` 拉歌单并试听列表） | `player{enabled,api,server,type,id,volume,autoplay,dock}` | 表单提交 → 整表保存；测试只读 |
| 7 | 全站壁纸外观 `tab-wallpaper` | 壁纸来源选择（预置类型网格）、自定义 URL 输入与实时预览 | `wallpaper{type,customUrl}` | 表单提交 → 整表保存 |
| 8 | 全站基础设置 `tab-settings` | 网站标题、副标题、favicon（上传 URL + 预览 + 恢复默认）、页脚（起始年份、作者、链接）、加载屏开关 | `settings`、`webTitle`、`favicon`、`footer` | 表单提交 → 整表保存 |
| 9 | 全局代码注入 `tab-inject` | 自定义 CSS、自定义 JS 两个大文本框 | `customCss`、`customJs` | 按钮 → 整表保存 |
| 10 | 数据备份迁移 `tab-backup` | ① 导出备份：整份 `currentData` 下载为 `wuming_backup_YYYY-MM-DD.json`；② 导入备份：读 JSON（须含 links 或 sites），补齐缺省段后整表保存；③ 恢复出厂：确认后以内置 `DEFAULT_DATA` 整表保存；④ **本地快照**：每次保存自动归档一份到浏览器 localStorage（`wuming_config_snapshots`，保留最近 5 份），可手动建快照、一键回滚（回滚=整表保存） | 全部走整表保存；快照纯本地、不经接口 | 见左 |

其他全局功能：

- **登录页**：账号（任意填、默认 admin）+ 密码 + "记住我"。token 存储键 `wuming_admin_token`：勾记住→`localStorage`，不勾→`sessionStorage`；用户名存 `wuming_admin_username`。已有 token 时首屏直显后台、后台静默 `GET /api/auth` 验活，失效则清 token 回登录页。退出登录清两处 token 并刷新。
- **KV 诊断弹窗**（`kv-diag-modal`）：显示 KV 是否绑定、绑定变量名、环境变量名清单（服务端已过滤敏感名）和三步绑定指引，可"重新探测"（再调一次带 token 的 `/api/nav` / `/api/auth`）。概览和顶栏都有 KV 状态徽标（已连接/本地模式/未绑定）。
- **深/浅主题切换**：存 `admin_theme`（兼容旧键 `wuming_admin_theme`），默认深色。
- **本地缓存副作用**：每次保存成功后，把各段数据写入 `wuming_cached_*` 等 localStorage 键，供前台同浏览器下即时生效——这是同设备预览优化，**不是数据通道**（前台线上仍读 `/api/nav`）。
- **保存后写本地缓存 + 记快照** 都发生在 `saveAllToKv()` 成功分支内，新后台如要等价体验需复刻（见风险 5.4）。

---

## 2. Sub2API 前端骨架可复用清单（Wei-Shaw/sub2api，`frontend/`，Vue 3 + TS + Vite + TailwindCSS + Pinia，pnpm）

### 2.1 可直接复用（骨架与通用件）

| 类别 | 具体路径 | 用途 |
|---|---|---|
| 工程骨架 | `frontend/package.json`、`vite.config.ts`、`tailwind.config.js`、`postcss.config.js`、`tsconfig*.json`、`index.html`、`src/main.ts`、`src/App.vue`、`src/style.css`、`src/styles/` | 构建与样式体系（需改 base、outDir、包名，见第 4 节） |
| 布局 | `src/components/layout/AppLayout.vue`（侧边栏+顶栏+内容区、可折叠） | 后台主框架 |
| 布局 | `src/components/layout/AppSidebar.vue` | 侧边导航（菜单项需换成 home2026 的 10 个页签） |
| 布局 | `src/components/layout/AppHeader.vue` | 顶栏（标题取路由 meta、用户菜单/退出；余额显示部分要删） |
| 布局 | `src/components/layout/AuthLayout.vue` | 登录页居中卡片布局 |
| 通用组件 | `src/components/common/DataTable.vue`（排序、加载骨架、自定义单元格） | 书签/社交列表 |
| 通用组件 | `src/components/common/Pagination.vue` | 列表分页（现后台书签量不大，可选） |
| 通用组件 | `src/components/common/Modal.vue`、`ConfirmDialog.vue` | 书签/社交编辑弹窗、删除/恢复出厂确认 |
| 通用组件 | `src/components/common/StatCard.vue` | 概览统计卡片 |
| 通用组件 | `src/components/common/Toast.vue`、`LoadingSpinner.vue`、`EmptyState.vue` | 全局提示与状态 |
| 状态/路由 | `src/stores/`（app：侧边栏+Toast；auth 的结构可参考但登录逻辑要按 1.3 重写）、`src/router/`（守卫模式）、`src/composables/`、`src/utils/`、`src/types/`、`src/constants/` | 状态与基础设施 |
| 登录页样式 | `src/views/auth/LoginView.vue`（仅借布局与校验交互；它的用户名+密码+注册体系与 home2026 的"单密码"模型不符，逻辑重写） | 登录页 |
| 图标 | `src/components/icons/`、`src/assets/icons/` | 统一图标（注意与现后台书签的 FontAwesome 风格图标名是两套体系，书签 icon 字段存的是名字字符串，属数据，不能动） |

### 2.2 必须删除（Sub2API 业务，带进来只会污染）

- 业务页：`src/views/admin/` 全部（Accounts/Users/Groups/Channels/Proxies/Redeem/PromoCodes/Subscriptions/Usage/Orders/AuditLog/RiskControl/ChannelMonitor/Plugins/affiliates/ops/orders/settings 等）、`src/views/user/`、`src/views/public/`、`src/views/setup/`、`HomeView.vue`、`KeyUsageView.vue`、`ModelPlazaView.vue`；
- 注意：其中 `AnnouncementsView.vue`、`BackupView.vue`、`DashboardView.vue`、`SettingsView.vue` 名字与 home2026 功能撞名，但**数据模型完全不同，只能当版式参考，逻辑不可复用**。
- 业务组件：`src/components/account/`、`admin/`、`channels/`、`keys/`、`payment/`、`modelPlaza/`、`user/`（大部分）、`Guide/`，及验证码组件 `AliyunCaptchaWidget.vue`、`CaptchaChallenge.vue`、`TencentCaptchaGate.vue`、`TurnstileWidget.vue`；
- 业务接口层：`src/api/` 下全部业务模块（只保留 http 客户端封装思路，按 1.3 重写为 auth/nav/music 三个文件）；
- `src/i18n/` 中的业务文案、`src/features/` 中的业务功能包。

---

## 3. 新旧页面映射表

路由方案：Vue 应用挂在 `/admin/` 下（base=`/admin/`），仓库已有 `public/_redirects` 规则 `/admin/* → /admin/index.html 200`，**history 模式可直接工作**，无需改任何路由配置。

| 现有功能（页签） | 新 Vue 页面 / 路由 | 对接现有接口 | 备注 |
|---|---|---|---|
| 登录页 | `views/LoginView.vue` → `/admin/login` | `POST /api/auth` 登录；`GET /api/auth` 验活 | 单密码模型；token 存取键名与记住我行为与现后台保持一致（`wuming_admin_token`，local/session 二选一） |
| 概览 | `views/OverviewView.vue` → `/admin/`（默认页） | `GET /api/nav`（整表已在 store 中，概览只做汇总） | 含 StatCard 汇总、KV 状态徽标、实时预览组件（见 5.5 是否保留）、ping 小部件（见 5.6） |
| 顶部动态广播 | `views/AnnouncementView.vue` → `/admin/announcement` | 整表 `POST /api/nav` | 字段 `announcement` |
| 网站列表管理 | `views/LinksView.vue` → `/admin/links` | 整表 `POST /api/nav` | DataTable + Modal 编辑（name/link/icon + 图标选择器需自研）、上下移排序 |
| 标语社交图标 | `views/SocialsView.vue` → `/admin/socials` | 整表 `POST /api/nav` | 含预设库（从现 `admin-main.js` 的 SOCIAL_PRESETS 搬运为常量） |
| 时钟个性寄语 | `views/MottoView.vue` → `/admin/motto` | 整表 `POST /api/nav` | 含预设模板常量 |
| 背景音乐播放 | `views/PlayerView.vue` → `/admin/player` | 整表 `POST /api/nav`；测试用 `GET /api/music?server&type&id&api` | API 预设按钮含"本站安全代理源 /api/music" |
| 全站壁纸外观 | `views/WallpaperView.vue` → `/admin/wallpaper` | 整表 `POST /api/nav` | 壁纸类型选项从现页面搬运为常量 |
| 全站基础设置 | `views/SettingsView.vue` → `/admin/settings` | 整表 `POST /api/nav` | 含 favicon 预览/恢复默认、页脚、加载屏开关 |
| 全局代码注入 | `views/InjectView.vue` → `/admin/inject` | 整表 `POST /api/nav` | CSS/JS 大文本框，保存时**不得**做任何转义/清洗 |
| 数据备份迁移 | `views/BackupView.vue` → `/admin/backup` | 导出/导入/恢复出厂均在前端完成，最终整表 `POST /api/nav`；快照存 localStorage `wuming_config_snapshots`（最近 5 份） | 与现行为逐项对齐，含导入校验（须含 links 或 sites） |
| KV 诊断弹窗 | `components/KvDiagModal.vue`（全局，顶栏/概览触发） | `GET /api/nav`、`GET /api/auth`（带 token） | 显示 bindingName/envKeys 与绑定指引文案（搬运现文案） |
| 分类 / 站点（categories/sites） | **无现成页面** → 默认在 store 中原样透传，不建页面 | 整表 `POST /api/nav` 时原样带回 | 是否新增管理页需 Ted 确认（见 5.1），新增也不需要改接口 |
| （非后台）统计/账号/天气 | 不映射 | `/api/stats`、`/api/accounts`、`/api/weather` 后台从未调用 | 保持原样，不动 |

状态层设计（一句话）：一个 Pinia `navStore` 持有整份 `currentData` + `updatedAt`，所有页面读写它；`saveAll()` 统一整表 POST，成功后更新 `updatedAt`、写本地缓存、记快照。

---

## 4. 构建与部署方案

### 4.1 现状（必须先理解，否则必踩坑）

- 前台构建：根目录 `npm run build`（Vite 8），`vite.config.ts` 的 `rollupOptions.input` 有**两个入口**：`main: index.html`（前台）和 `admin: admin/index.html`（现后台），产物同出 `dist/`；`public/` 下所有文件被原样拷入 `dist/`（包括那份重复的 `public/admin/index.html` 和 `public/js/admin-main.js`）。
- `vite.config.ts` 内还含一个仅开发用的本地 `/api` 模拟插件（devCloudflareApiPlugin，含与线上一致的 token 逻辑），与生产无关，但说明该文件是前台工程的一部分，**默认不动它**。
- Cloudflare Pages 侧配置（README）：构建命令 `npm run build`，输出目录 `dist`。

### 4.2 推荐方案：独立 Vue 子工程 + 构建后替换 `dist/admin`（前台构建零改动）

1. 新建目录 **`admin-vue/`**（仓库根目录下，与前台工程平级）：放裁剪后的 Sub2API 骨架（独立 `package.json` / `vite.config.ts` / `pnpm-lock.yaml` 或 npm，独立 `node_modules`，互不干扰）。
2. `admin-vue/vite.config.ts` 关键项：`base: '/admin/'`，构建产物先出到 `admin-vue/dist/`（独立目录，绝不直出到仓库根 `admin/` 或 `public/`）。
3. 部署脚本新增一步（新增文件 `scripts/build-admin.sh` 或在 Pages 构建命令里串联）：
`npm run build`（前台，产出 dist，含旧 admin）→ 构建 admin-vue → **先清空 `dist/admin/` 再把 `admin-vue/dist/` 全量拷入 `dist/admin/`** → 部署 dist。
清空这一步同时解决了根入口旧页和 `public/admin` 副本两个来源的旧文件残留问题。
4. 仓库内旧文件处理：根 `admin/index.html`、`public/admin/index.html`、`public/js/admin-main.js` 在切换上线并验证后删除（删除动作只影响后台：根 admin 入口删后 `vite.config.ts` 的 `admin` input 会构建报错——**所以删根 admin 页与改 vite.config 必须同批进行**，或保留一个占位页只靠部署脚本覆盖，见 5.2 需 Ted 拍板）。
`public/js/network-ping.js` 若新后台保留 ping 小部件则继续留用（它是独立文件，前台也在引用它，不能误删）。
5. 本地开发：admin-vue 独立 dev server（如 5173），`server.proxy` 把 `/api` 转发到前台 dev server（`npm run dev`，端口 3000，其内置模拟插件可提供与线上同格式的 auth/nav 响应），或转发到 `wrangler pages dev`。二选一在实施时定。
6. 回滚：部署脚本保留开关（跳过替换步骤即恢复旧后台），且旧后台文件在验证期先不删。

### 4.3 不推荐的方案（仅列明备选）

把 Vue 塞进根 Vite 工程共用一次构建：需要给根工程加 Vue 插件并改 `vite.config.ts`、React/Vue 依赖同仓混装，直接违反"前台构建不变"的稳妥边界，不建议。

---

## 5. 风险点与需要 Ted 确认的问题

### 风险

- **5.1分类/站点无管理界面**：现后台管不了 `categories`/`sites`（只透传）。重做默认按"透传不建页"处理；若 Ted 以为后台能管分类，这是预期差，需提前对齐。好消息：整表模型下新增这两个管理页**不需要改任何接口**，只是多两个 Vue 页面，随时可加。
- **5.2Pages 构建命令要变**：推荐方案需要在 Cloudflare Pages 控制台把构建命令改为串联命令（或提供一个根脚本供控制台调用），这一步在 Cloudflare 后台操作、不在仓库里，**需 Ted 本人配合改一次**；同时根 `admin` 入口页的删除与 `vite.config.ts` 中 `admin` input 的处理必须同批（见 4.2 第 4 点），这是全方案唯一可能触碰前台构建配置的点，动手前要单独确认。
- **5.3Sub2API 骨架版本漂移**：其前端迭代快且体量大（光 views/admin 就有 20+ 业务页）。必须**锁定一个 commit 只取骨架**，不要跟随更新；本报告的目录清单基于 2026-11-24 的 main 分支。
- **5.4本地缓存副作用**：现后台保存后会写一堆 `wuming_cached_*` localStorage 供同浏览器前台即时预览。若新后台不复刻，线上功能不受影响，但 Ted 本人"改完切前台立刻看"的体验会变（需等 KV/缓存刷新，前台读 nav 有 `max-age=60, s-maxage=300` 的缓存头，最长约 5 分钟才见效）——容易被误判为"保存没生效"，建议复刻。
- **5.5概览页的仿首页实时预览**：现概览内置了一个高仿首页预览（时钟、分页卡片、设备切换、滑动翻页），是现后台里最重的纯前端件。与功能无关但体验占比较高，保留与否影响工作量约一个页面量级，需 Ted 定。
- **5.6边缘延迟 ping**：概览/侧栏的 ping 小部件来自 `public/js/network-ping.js`（前台也在用）。Vue 里可原样挂载该脚本或简化为状态点，需定。
- **5.7整表保存的先天风险**：两个浏览器同时开后台，后保存者会覆盖先者。服务端已支持 `baseUpdatedAt` 乐观锁（409 冲突提示），现客户端没用。新后台建议顺手带上（**不改接口、不改数据格式**，纯客户端多传一个已有字段），能根治 Ted 双开页面互相覆盖的问题——建议做，但按"零改动"原则先报备。
- **5.8Sub2API 开源许可证未核查**：本次只看了目录结构，未核查其 LICENSE 条款对"取骨架商用/自用改作"的限制，正式取代码前需先确认（自用也应留存许可声明）。

### 需要 Ted 确认的问题（汇总）

1. 分类（categories）/站点（sites）这次**要不要顺带新增管理页**？（不加=与现状一致；加=多两个页面，不改接口）
2. 概览页的**仿首页实时预览**保留还是先砍掉（后续可补）？
3. Cloudflare Pages **构建命令变更**由谁操作、何时操作？根 `vite.config.ts` 里 `admin` 入口按"删页+删 input 同批"处理是否可以？
4. 新后台保存时是否带上 `baseUpdatedAt` 乐观锁（防双开覆盖）？
5. ping 小部件保留原样还是简化？

---

## 附：盘点方法与边界

- home2026 侧：经 GitHub 只读工具逐文件读取并比对（根 `admin/index.html` 与 `public/admin/index.html` 全文 diff 为同一文件；`admin-main.js` 全文检索 fetch/localStorage/表单绑定逐项核对）。
- Sub2API 侧：仅通过公开 GitHub 页面浏览 `frontend/`、`frontend/src/`、`components/layout`、`components/common`、`views/admin`、`views/auth` 目录清单与组件 README，未克隆、未取业务代码。
- 本报告未包含任何密钥/口令原文；文中 `ADMIN_PASSWORD`、`AUTH_CODE`、`ACCOUNTS` 仅为环境变量名。
