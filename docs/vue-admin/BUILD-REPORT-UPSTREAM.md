# home2026 新后台（上游原版版）构建报告

> 时间：2026-11-24（本地构建阶段，未推送 GitHub、未部署，未改 home2026 仓库任何文件）
> 工程位置：`~/workspace/home2026-admin/admin-vue-upstream/`（推送时替换仓库 `admin-vue/`，映射见第 7 节）
> 授权依据：Ted 已在主会话明确确认“继续，就用上游原版代码”（含选项再次确认），本轮复制/安装/构建/测试均在此授权下进行。

---

## 0. 一句话结论

上一版“按版式仿写”的 `admin-vue/` 已被替代：本版**直接以 Sub2API 上游 `frontend/` 真实代码为基底**（布局、通用组件、app store、样式、图标均为上游原文件或仅作业务解耦适配），删净上游业务后移植 home2026 的 13 个页面与整表接口逻辑。`npm install` + `npm run build` 成功，契约验证 **17/17 PASS**，产物资源路径 `/admin/assets/*`。

---

## 1. 上游基底

| 项 | 值 |
|---|---|
| 上游仓库 | Wei-Shaw/sub2api |
| 锁定 commit | `0f6671457132425d1b84f3d80536b53e02942424` |
| 许可 | LGPL-3.0，上游 `LICENSE` 原文件已放入工程根目录，来源与修改说明见工程 `NOTICE.md` |
| 技术栈（沿用上游） | Vue 3.5 + TypeScript + Vite 5 + TailwindCSS 3.4 + Pinia + Vue Router 4 + vue-i18n 11 |
| 包管理器 | 上游原用 pnpm；本工程依赖大幅裁剪后改用 **npm**（已生成 package-lock.json，上游 pnpm-lock.yaml 删除）。对构建脚本的影响见第 6 节 |

## 2. 直接复用的上游真实文件/组件（原代码）

### 2.1 工程与样式
- `vite.config.ts`（适配，见 2.3）、`tailwind.config.js`、`postcss.config.js`、`tsconfig.json`、`tsconfig.node.json`、`.eslintrc.cjs`、`.npmrc`、`public/logo.svg`
- `src/style.css`（上游原文件，仅删除支付业务按钮样式 `.btn-stripe/.btn-airwallex/.btn-alipay/.btn-wxpay`，见第 3 节）
- `src/vite-env.d.ts`、`src/types/global.d.ts`

### 2.2 布局（components/layout）
- `AppLayout.vue` — 上游原模板/结构（内容区 `lg:ml-64 / lg:ml-[72px]` 随折叠切换、`p-4 md:p-6 lg:p-8`）；适配：删 onboarding 导览，挂载 KvDiagModal 并在 onMounted 加载 navStore。
- `AppSidebar.vue` — 上游的 aside 结构、全部 `sidebar-*` 样式类、折叠（w-64 ↔ w-[72px]）、**移动端抽屉（-translate-x-full + lg:translate-x-0）与遮罩（fixed inset-0 lg:hidden）**、滚动位置保存、底部主题/折叠按钮均保留上游实现方式；适配：菜单换为 home2026 的 12 项（带书签数徽标）、品牌换站点名、删上游分组菜单/功能开关/计费/版本徽标，图标沿用上游 h() 渲染组件写法。
- `AppHeader.vue` — 上游 sticky glass 顶栏结构、**移动端汉堡按钮（lg:hidden）**、标题区（hidden lg:block）、用户下拉（dropdown-item 样式与点击外部关闭）保留；适配：删公告铃铛/语言切换/订阅进度/余额等业务部件，右侧改为 KV 状态徽标 + KV 诊断入口。
- `AuthLayout.vue` — 上游原模板全保留（渐变背景、光晕、网格、glass 卡片）；适配：站点名固定、副标题改“无名导航站 · 管理后台”，不再拉上游公开设置。

### 2.3 通用组件（components/common，均为上游原文件，未改动逻辑）
`DataTable.vue`（1152 行，含虚拟滚动、排序、**matchMedia 桌面/移动双呈现**）、`Pagination.vue`、`BaseDialog.vue`、`ConfirmDialog.vue`、`StatCard.vue`、`Toast.vue`、`EmptyState.vue`、`LoadingSpinner.vue`、`Input.vue`、`Select.vue`、`TextArea.vue`、`Toggle.vue`、`SearchInput.vue`、`Skeleton.vue`、`NavigationProgress.vue`、`StatusBadge.vue`、`HelpTooltip.vue`、`types.ts`；`index.ts` 按保留清单重写导出。

### 2.4 状态/工具/图标
- `src/stores/app.ts` — 上游原文件主体（侧边栏/移动端开关、loading 计数、Toast 全套、withLoading、reset 的函数体均为上游原文）；适配：删除上游版本检查与公开设置业务调用，siteName 固定，新增 theme（`admin_theme`）状态。
- `src/components/icons/Icon.vue` + `index.ts`（上游原文件，96 个图标名）
- `src/utils/`：`sanitize.ts`、`url.ts`、`tablePreferences.ts`、`device.ts`、`format.ts`、`formatters.ts`、`floatingPanel.ts`、`stableObjectKey.ts`（上游原文件）
- `src/composables/`：`usePersistedPageSize.ts`、`useClipboard.ts`、`useNavigationLoading.ts`（上游原文件）
- `src/types/index.ts` — 上游文件中与通用组件/App 状态相关的类型（SelectOption、分页、Toast、AppState、表格类）原文保留，业务类型随业务删除。
- `src/i18n/` — 框架沿用上游（vue-i18n）；语言包裁剪为通用组件实际用到的键（common/pagination 等，中英各一份），上游业务文案删除。

### 2.5 配置适配明细（vite.config.ts）
保留：`@` 别名、vue-i18n runtime 别名、manualChunks 分包（vendor-vue/vendor-i18n/vendor-misc）。
删除：`injectPublicSettings` 插件（它在 dev 时拉上游业务接口 `/api/v1/settings/public`）、vite-plugin-checker。
修改：`base: '/admin/'`、`outDir: 'dist'`、dev server 5173 且 `/api` 代理到本地 mock（8788）。

## 3. 删除清单（上游业务）

- 页面：`src/views/` 全部（admin/*、user/*、public/*、setup/*、auth/*、HomeView、KeyUsageView、ModelPlazaView 等）
- 接口层：`src/api/` 全部（含 admin 子目录、payment、keys、channels、subscriptions、setup、passkey、totp 等）
- 业务组件目录：`components/{Guide,account,admin,auth,channels,charts,keys,modelPlaza,payment,user}`；根级验证码组件（Aliyun/Tencent/Turnstile/CaptchaChallenge）；common 中的业务件（Announcement*、Group*、Platform*、Proxy*、SubscriptionProgressMini、ModelIcon、IpGeo*、ExportProgressDialog、DateRangePicker、LocaleSwitcher、VersionBadge 等）
- 业务 store：adminSettings、adminCompliance、announcements、onboarding、payment、subscriptions
- 业务 composables/utils：全部 OAuth 类、useOnboardingTour、useBatchImageAccess、计费/定价/用量类 utils 等（仅保留 2.4 所列）
- `src/features/`（channel-monitor-v2、prompt-audit）、全部 `__tests__`、vitest 配置、支付图标 assets（stripe/alipay/wxpay 等 svg）、style.css 中支付按钮样式类
- 依赖裁剪：删除 stripe、airwallex、chart.js、vue-chartjs、xlsx、qrcode、marked、driver.js、file-saver、@lobehub/icons 等业务依赖（dependencies 从 19 项减到 7 项）

静态检查（verify 第 17 项 + 人工 grep 复核）：`src/` 内无 `/api/v1`、`/api/admin`、channelMonitor、stripe、airwallex 等上游业务接口/字样残留。

## 4. 移植清单（home2026 自有逻辑，来自上一版 admin-vue/，逻辑未改）

- `src/lib/api.ts` — 只封装 /api/auth、/api/nav、/api/music 三个现有接口（token 键 `wuming_admin_token`）
- `src/stores/auth.ts` — 单密码登录（只验 password）、静默验活、记住我 local/session 双存
- `src/stores/nav.ts` — 整表模式：GET 加载、`saveAll()` 整表 POST + `baseUpdatedAt`、409 冲突提示、保存后写 `wuming_cached_*` 缓存 + 快照（最近 5 份）
- `src/stores/ui.ts` — 新增的薄适配层：保持旧 `useUiStore().toast()` 调用习惯，底层委托上游 app store 的 Toast；管 KvDiagModal 开关与主题代理
- `src/constants/presets.ts` — 旧代码提取的常量（DEFAULT_DATA、图标/社交/寄语预设、壁纸类型、音乐源等）
- 13 个页面（`src/views/`）：Login（套上游 AuthLayout + 上游登录表单版式）、Overview（上游 StatCard）、Announcement、Links、Categories、Sites、Socials、Motto、Player、Wallpaper、Settings、Inject、Backup
  - 弹窗统一改用上游 `BaseDialog`（:show/@close），确认框改用上游 `ConfirmDialog`（:show/title/message/danger/@confirm/@cancel）
  - 表格统一改用上游 `DataTable`（:columns/:data，`#cell-*` 槽位同名兼容；旧 `#actions` 槽改为上游 `#cell-actions`，行内 index 由 `rows.indexOf(row)` 还原）
- `src/components/KvDiagModal.vue` — 旧组件移植，底层换上游 BaseDialog
- `mock/mock-api.mjs`、`mock/verify.mjs` — 移植并适配（presets 路径改 .ts；静态检查改为查上游业务路径残留）

## 5. 手机端/响应式适配保留情况（逐项）

Ted 特别强调的原版手机端 UI，本版逐项核对如下（均为上游原实现，未简化）：

| 适配点 | 上游实现 | 本版状态 |
|---|---|---|
| 侧边栏移动端抽屉 | `AppSidebar`：aside 默认 `-translate-x-full`，`mobileOpen` 时滑出；遮罩 `fixed inset-0 z-30 bg-black/50 lg:hidden` 点击关闭 | ✅ 原样保留（适配版沿用同一模板结构与类名） |
| 顶栏移动端入口 | `AppHeader`：汉堡按钮 `lg:hidden` 调 `toggleMobileSidebar`；标题 `hidden lg:block` | ✅ 原样保留 |
| 内容区边距/偏移 | `AppLayout`：`p-4 md:p-6 lg:p-8`；桌面 `lg:ml-64`、折叠 `lg:ml-[72px]`，移动端无偏移 | ✅ 原样保留 |
| 表格双呈现 | 上游 `DataTable` 以 `matchMedia(desktopViewportQuery)` 切换桌面表格 / 移动卡片列表（含移动端全选 `data-test="select-all-mobile"` 等） | ✅ 原组件未改动；书签/社交/分类/站点四页全部走该组件，小屏自动卡片化——等价于旧后台“桌面表格+移动列表”双视图，且为上游原生实现 |
| 弹窗小屏宽度 | 上游 `BaseDialog` 宽度档位含 `w-full sm:max-w-*` 系列 | ✅ 原样保留，全部表单弹窗已切换到该组件 |
| 登录页小屏 | 上游 `AuthLayout`：`p-4` + `max-w-md` 居中 glass 卡片 | ✅ 原样保留 |
| 分页/表单控件 | 上游 `Pagination`、`Select`、`Input` 等含小屏布局类 | ✅ 原文件未改动 |
| 侧边栏折叠与滚动记忆 | 折叠态仅图标（w-[72px]、label 隐藏）、scrollTop 存 app store | ✅ 保留 |

## 6. 构建与验证结果

| 项 | 结果 |
|---|---|
| `npm install` | 成功（141 包，npm 10 / node 24） |
| `npm run build` | ✅ 成功（vite 5.4），产物 `dist/` 共 476K；主包 index 58.3K（gzip 24.4K）、vendor-vue 115.5K、vendor-i18n 61.4K、vendor-misc 35.8K；13 页各自懒加载 chunk |
| 产物路径 | `dist/index.html` 资源为 `/admin/assets/*`、图标 `/admin/logo.svg`，base 正确 |
| `npm run verify` | ✅ **17/17 PASS**：错误密码 401、只验 password 发 token、验活、GET 整表、POST 体字段 = GET data 字段 + baseUpdatedAt（不增不减）、过期锁 409+conflict、music 数组、源码静态检查（登录/nav 路径、token 键、baseUpdatedAt、409、缓存键、快照键、主题键、无上游业务路径残留） |
| 冒烟实测 | mock(8788)+vite dev(5173)：`/admin/` 可达，dev proxy 下 GET /api/nav 返回整表、POST /api/auth 返回 token |
| `npm run typecheck` | ⚠️ 89 个隐式 any 报错，全部位于移植的业务文件（views/lib/stores 的 JS 移植件），上游文件无报错；`build` 未串 vue-tsc（上游原 build 串了 check:i18n + vue-tsc，因 i18n 业务已删而移除），不影响构建与运行，列为已知事项 |

### build-admin.sh 修改建议（详见工程 BUILD-SCRIPT-NOTE.md）
**CF 侧构建命令仍填 `bash scripts/build-admin.sh`、输出目录 `dist`，不变；脚本内部实际无需改动**——脚本现有的 admin 段就是 `cd admin-vue && npm install && npm run build`，与本工程（npm 管理、build 输出 dist/）完全对齐。注意不要按上游习惯改成 pnpm：本工程已删 pnpm-lock.yaml 并生成 package-lock.json。

## 7. 推送清单（替换仓库 admin-vue/ 的文件映射）

推送由主会话统一走审批执行，本阶段未推送。映射规则：`admin-vue-upstream/<路径>` → 仓库 `admin-vue/<路径>`，整目录替换（旧 admin-vue/ 的自写组件 AppLayout/Modal/DataTable/StatCard/ToastHost/ConfirmDialog 及 src/router.js、src/main.js 等 JS 版文件应被删除，不与新工程混存）。

- 推：`admin-vue/` 全部工程文件（package.json、package-lock.json、vite.config.ts、tailwind.config.js、postcss.config.js、tsconfig*.json、index.html、.gitignore、.eslintrc.cjs、.eslintignore、.npmrc、LICENSE、NOTICE.md、README.md、BUILD-SCRIPT-NOTE.md、public/logo.svg、src/**、mock/**）
- 不推：`admin-vue/node_modules/`、`admin-vue/dist/`（构建产物，部署时由 build-admin.sh 生成并拷入根 dist/admin/）
- 仓库其他路径不动：`scripts/build-admin.sh` 无需修改（见第 6 节）；前台、functions、旧 admin 源文件均不碰（旧 admin 仍靠构建脚本在 dist 阶段替换，删除与 vite.config 的 admin 入口处理留待预览验证后另定）
- 文档：本报告与 PLAN.md 建议续推 `docs/vue-admin/`（BUILD-REPORT-UPSTREAM.md 覆盖/追加）

## 8. 与上一版（仿写版）的差异

1. 骨架与通用组件：仿写等价件 → **上游原代码**（DataTable 1152 行原文件、布局、Toast、app store 函数体等）。
2. 手机端：仿写版单视图表格 → 上游 DataTable 桌面/移动双呈现 + 侧边栏抽屉等全套响应式（第 5 节）。
3. 技术形态：JS 工程 → 沿用上游 TS 工程形态（业务移植件为 TS 文件，类型严格度见 typecheck 已知事项）。
4. 许可：工程内保留上游 LICENSE + NOTICE（LGPL-3.0），不再是“无上游代码”口径。
5. 功能与接口契约：与上一版完全一致（13 页、整表模式、409、缓存/快照、主题键），verify 17 项同口径全过。
6. 真实 KV/ADMIN_PASSWORD 端到端仍未验证，留待 Ted 在 CF 预览/生产部署时实测（与上一版相同）。
